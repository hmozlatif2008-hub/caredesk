<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\AvailabilitySlot;
use App\Models\ConsultationType;
use App\Models\Organisation;
use App\Models\Patient;
use App\Models\Practitioner;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClinicApiTest extends TestCase
{
    use RefreshDatabase;

    private function clinic(string $name): array
    {
        $organisation = Organisation::create(['name' => $name, 'slug' => strtolower(str_replace(' ', '-', $name))]);
        $role = Role::create(['organisation_id' => $organisation->id, 'name' => 'Owner', 'slug' => 'owner', 'permissions' => ['*']]);
        $user = User::create(['organisation_id' => $organisation->id, 'role_id' => $role->id, 'name' => 'Clinic Owner', 'email' => strtolower(str_replace(' ', '.', $name)).'@example.test', 'password' => Hash::make('long-test-password')]);
        return [$organisation, $user];
    }

    public function test_patient_list_is_limited_to_the_authenticated_organisation(): void
    {
        [$first, $user] = $this->clinic('Harbor Clinic'); [$second] = $this->clinic('Pine Clinic');
        Patient::create(['organisation_id' => $first->id, 'first_name' => 'Riley', 'last_name' => 'Morgan', 'phone' => '+1 555 010 1001']);
        Patient::create(['organisation_id' => $second->id, 'first_name' => 'Casey', 'last_name' => 'Ng', 'phone' => '+1 555 010 1002']);
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/patients');
        $response->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Riley Morgan')->assertJsonMissingPath('data.0.administrative_notes');
        $this->assertFalse(Schema::hasColumn('patients', 'administrative_notes'));
    }

    public function test_patient_create_attaches_authenticated_organisation(): void
    {
        [$organisation, $user] = $this->clinic('Cedar Clinic'); Sanctum::actingAs($user);
        $response = $this->postJson('/api/patients', ['first_name' => 'Robin', 'last_name' => 'Vale', 'phone' => '+1 555 010 1003', 'email' => 'robin@example.test']);
        $response->assertCreated()->assertJsonPath('data.name', 'Robin Vale');
        $this->assertDatabaseHas('patients', ['organisation_id' => $organisation->id, 'first_name' => 'Robin']);
    }

    public function test_appointment_api_rejects_overlapping_practitioner_visits(): void
    {
        [$organisation, $user] = $this->clinic('Maple Clinic'); Sanctum::actingAs($user);
        $patient = Patient::create(['organisation_id' => $organisation->id, 'first_name' => 'Ari', 'last_name' => 'Stone', 'phone' => '+1 555 010 1004']);
        $practitioner = Practitioner::create(['organisation_id' => $organisation->id, 'name' => 'Dr. Alex Park']);
        $type = ConsultationType::create(['organisation_id' => $organisation->id, 'name' => 'Office visit', 'duration_minutes' => 30]);
        $startsAt = Carbon::now()->addDay()->setTime(14, 0)->seconds(0);
        $payload = ['patient_id' => $patient->id, 'practitioner_id' => $practitioner->id, 'consultation_type_id' => $type->id, 'starts_at' => $startsAt->toIso8601String(), 'duration_minutes' => 30, 'status' => 'scheduled'];

        $this->postJson('/api/rendez-vous', $payload)->assertCreated();
        $this->postJson('/api/rendez-vous', [...$payload, 'starts_at' => $startsAt->copy()->addMinutes(15)->toIso8601String()])->assertUnprocessable()->assertJsonValidationErrors('starts_at');
        $this->assertSame(1, Appointment::query()->where('organisation_id', $organisation->id)->count());
    }

    public function test_availability_endpoint_omits_an_already_booked_slot(): void
    {
        [$organisation, $user] = $this->clinic('Willow Clinic'); Sanctum::actingAs($user);
        $patient = Patient::create(['organisation_id' => $organisation->id, 'first_name' => 'Jules', 'last_name' => 'Ray', 'phone' => '+1 555 010 1005']);
        $practitioner = Practitioner::create(['organisation_id' => $organisation->id, 'name' => 'Dr. Casey Wells']);
        $date = Carbon::now()->addWeek()->startOfWeek()->addDay();
        AvailabilitySlot::create(['organisation_id' => $organisation->id, 'practitioner_id' => $practitioner->id, 'weekday' => $date->dayOfWeek, 'starts_at' => '09:00', 'ends_at' => '10:00']);
        $startsAt = $date->copy()->setTime(9, 0);
        Appointment::create(['organisation_id' => $organisation->id, 'patient_id' => $patient->id, 'practitioner_id' => $practitioner->id, 'starts_at' => $startsAt, 'ends_at' => $startsAt->copy()->addMinutes(30), 'status' => 'scheduled']);

        $response = $this->getJson('/api/availability?practitioner_id='.$practitioner->id.'&date='.$date->toDateString().'&duration_minutes=30');
        $response->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.starts_at', $startsAt->copy()->addMinutes(30)->utc()->toIso8601String());
    }

    public function test_member_without_patient_management_permission_cannot_create_patients(): void
    {
        [$organisation, $user] = $this->clinic('Birch Clinic');
        $role = Role::create(['organisation_id' => $organisation->id, 'name' => 'Read only', 'slug' => 'read-only', 'permissions' => ['patients.view']]);
        $user->update(['role_id' => $role->id]); Sanctum::actingAs($user);

        $this->postJson('/api/patients', ['first_name' => 'Alex', 'last_name' => 'Doe', 'phone' => '+1 555 010 1006'])->assertForbidden();
    }

    public function test_patient_management_permission_also_allows_reading_patients(): void
    {
        [$organisation, $user] = $this->clinic('Cedar Clinic');
        $role = Role::create(['organisation_id' => $organisation->id, 'name' => 'Patient manager', 'slug' => 'patient-manager', 'permissions' => ['patients.manage']]);
        $user->update(['role_id' => $role->id]); Sanctum::actingAs($user);

        $this->getJson('/api/patients')->assertOk();
    }

    public function test_availability_schedule_is_tenant_scoped_and_controls_booking_hours(): void
    {
        [$organisation, $user] = $this->clinic('Aspen Clinic'); [$otherOrganisation] = $this->clinic('Elm Clinic'); Sanctum::actingAs($user);
        $practitioner = Practitioner::create(['organisation_id' => $organisation->id, 'name' => 'Dr. Jamie Hale']);
        $otherPractitioner = Practitioner::create(['organisation_id' => $otherOrganisation->id, 'name' => 'Dr. Taylor Finn']);
        $patient = Patient::create(['organisation_id' => $organisation->id, 'first_name' => 'Kai', 'last_name' => 'West', 'phone' => '+1 555 010 1007']);

        $this->getJson('/api/availability/schedule?practitioner_id='.$otherPractitioner->id)->assertNotFound();
        $this->putJson('/api/availability', ['practitioner_id' => $practitioner->id, 'slots' => [['weekday' => 1, 'starts_at' => '09:00', 'ends_at' => '12:00']]])->assertOk()->assertJsonPath('data.configured', true);
        $nextMonday = Carbon::now()->startOfWeek()->addWeek()->setTime(13, 0);
        $this->postJson('/api/rendez-vous', ['patient_id' => $patient->id, 'practitioner_id' => $practitioner->id, 'starts_at' => $nextMonday->toIso8601String(), 'duration_minutes' => 30, 'status' => 'scheduled'])->assertUnprocessable()->assertJsonValidationErrors('starts_at');
    }

    public function test_registration_creates_a_clinic_owner_account(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);
        $response = $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173'])
            ->postJson('/api/register', ['name' => 'Avery Admin', 'organisation_name' => 'Bluebird Clinic', 'email' => 'avery@bluebird.example', 'password' => 'LongSafePassword123!', 'password_confirmation' => 'LongSafePassword123!']);

        $response->assertCreated()->assertJsonPath('data.name', 'Avery Admin')->assertJsonPath('data.organisation.name', 'Bluebird Clinic');
        $this->assertDatabaseHas('organisations', ['name' => 'Bluebird Clinic']);
        $this->assertDatabaseHas('users', ['email' => 'avery@bluebird.example']);
    }

    public function test_active_member_can_log_in_with_valid_credentials(): void
    {
        [, $user] = $this->clinic('Willow Clinic');

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'long-test-password',
        ])->assertOk()->assertJsonPath('data.email', $user->email);
    }

    public function test_message_draft_is_saved_without_sending_it(): void
    {
        [$organisation, $user] = $this->clinic('Juniper Clinic'); Sanctum::actingAs($user);
        $patient = Patient::create(['organisation_id' => $organisation->id, 'first_name' => 'Mina', 'last_name' => 'Park', 'phone' => '+1 555 010 2001']);

        $this->postJson('/api/messages', [
            'patient_id' => $patient->id,
            'channel' => 'email',
            'subject' => 'Appointment follow-up',
            'body' => 'Please contact the clinic to confirm a visit time.',
        ])->assertCreated()
            ->assertJsonPath('data.delivery_status', 'draft')
            ->assertJsonPath('data.direction', 'outgoing')
            ->assertJsonPath('data.body', 'Please contact the clinic to confirm a visit time.');

        $this->assertDatabaseHas('messages', ['organisation_id' => $organisation->id, 'patient_id' => $patient->id, 'delivery_status' => 'draft']);
    }

    public function test_message_draft_cannot_reference_another_clinics_patient(): void
    {
        [$organisation, $user] = $this->clinic('Magnolia Clinic'); [$otherOrganisation] = $this->clinic('Poppy Clinic'); Sanctum::actingAs($user);
        $otherPatient = Patient::create(['organisation_id' => $otherOrganisation->id, 'first_name' => 'Eden', 'last_name' => 'Fox', 'phone' => '+1 555 010 2002']);

        $this->postJson('/api/messages', ['patient_id' => $otherPatient->id, 'channel' => 'sms', 'body' => 'A cross-clinic draft.'])->assertNotFound();
        $this->assertDatabaseMissing('messages', ['organisation_id' => $organisation->id]);
    }

    public function test_member_can_change_password_after_current_password_check(): void
    {
        [, $user] = $this->clinic('Camellia Clinic'); Sanctum::actingAs($user);

        $this->putJson('/api/profile/password', [
            'current_password' => 'long-test-password',
            'password' => 'AnotherLongPassword123!',
            'password_confirmation' => 'AnotherLongPassword123!',
        ])->assertOk()->assertJsonPath('data.saved', true);

        $this->assertTrue(Hash::check('AnotherLongPassword123!', $user->fresh()->password));
    }

    public function test_team_member_access_can_be_updated_but_not_across_clinics(): void
    {
        [$organisation, $user] = $this->clinic('Gardenia Clinic'); [$otherOrganisation] = $this->clinic('Dahlia Clinic'); Sanctum::actingAs($user);
        $role = Role::create(['organisation_id' => $organisation->id, 'name' => 'Reception', 'slug' => 'reception', 'permissions' => ['patients.view']]);
        $member = User::create(['organisation_id' => $organisation->id, 'name' => 'Jamie Staff', 'email' => 'jamie@gardenia.example', 'password' => Hash::make('long-test-password'), 'is_active' => true]);
        $otherMember = User::create(['organisation_id' => $otherOrganisation->id, 'name' => 'Taylor Staff', 'email' => 'taylor@dahlia.example', 'password' => Hash::make('long-test-password'), 'is_active' => true]);

        $this->putJson('/api/users/'.$member->id, ['role_id' => $role->id, 'is_active' => false])->assertOk()->assertJsonPath('data.role_id', $role->id)->assertJsonPath('data.is_active', false);
        $this->putJson('/api/users/'.$otherMember->id, ['is_active' => false])->assertNotFound();
        $this->putJson('/api/users/'.$user->id, ['is_active' => false])->assertUnprocessable();
    }

    public function test_regular_member_can_view_and_update_their_own_profile(): void
    {
        [$organisation, $user] = $this->clinic('Pansy Clinic');
        $role = Role::create(['organisation_id' => $organisation->id, 'name' => 'Staff', 'slug' => 'staff', 'permissions' => ['patients.view']]);
        $user->update(['role_id' => $role->id]); Sanctum::actingAs($user);

        $this->getJson('/api/profile')->assertOk()->assertJsonPath('data.email', $user->email);
        $this->putJson('/api/profile', ['name' => 'Jamie Updated', 'email' => $user->email, 'phone' => '+1 555 010 3001'])->assertOk();
        $this->assertDatabaseHas('users', ['id' => $user->id, 'name' => 'Jamie Updated']);
    }
}
