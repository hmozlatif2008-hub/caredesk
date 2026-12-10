<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\Appointment;
use App\Models\CallRecord;
use App\Models\ClinicMessage;
use App\Models\ClinicNotification;
use App\Models\ConsultationType;
use App\Models\Invoice;
use App\Models\Organisation;
use App\Models\Patient;
use App\Models\Practitioner;
use App\Models\Role;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Models\Transcription;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class ClinicDemoSeeder extends Seeder
{
    public function run(): void
    {
        $organisation = Organisation::create(['name' => 'Northstar Medical', 'slug' => 'northstar-medical-demo', 'email' => 'hello@northstar.example', 'phone' => '+1 555 014 2400', 'timezone' => 'America/New_York', 'locale' => 'en', 'settings' => ['address' => '42 Harbor Street, Suite 210']]);
        $owner = Role::create(['organisation_id' => $organisation->id, 'name' => 'Owner', 'slug' => 'owner', 'permissions' => ['*']]);
        $admin = User::create(['organisation_id' => $organisation->id, 'role_id' => $owner->id, 'name' => 'Morgan Ellis', 'email' => 'admin@northstar.example', 'phone' => '+1 555 014 2401', 'password' => Hash::make('ChangeMe123!')]);
        $practitioner = Practitioner::create(['organisation_id' => $organisation->id, 'name' => 'Dr. Avery Brooks', 'email' => 'avery@northstar.example', 'specialty' => 'Primary care']);
        $practitionerTwo = Practitioner::create(['organisation_id' => $organisation->id, 'name' => 'Dr. Jordan Lee', 'email' => 'jordan@northstar.example', 'specialty' => 'Family medicine']);
        $consultation = ConsultationType::create(['organisation_id' => $organisation->id, 'name' => 'Office visit', 'duration_minutes' => 30, 'fee' => 125]);
        $patients = collect([
            ['first_name' => 'Taylor', 'last_name' => 'Reed', 'phone' => '+1 555 010 1081', 'email' => 'taylor.reed@example.test', 'preferred_language' => 'en'],
            ['first_name' => 'Samira', 'last_name' => 'Haddad', 'phone' => '+1 555 010 1082', 'email' => 'samira.haddad@example.test', 'preferred_language' => 'en'],
            ['first_name' => 'Noah', 'last_name' => 'Kim', 'phone' => '+1 555 010 1083', 'email' => 'noah.kim@example.test', 'preferred_language' => 'en'],
            ['first_name' => 'Elena', 'last_name' => 'Garcia', 'phone' => '+1 555 010 1084', 'email' => 'elena.garcia@example.test', 'preferred_language' => 'es'],
            ['first_name' => 'Omar', 'last_name' => 'Bennett', 'phone' => '+1 555 010 1085', 'email' => 'omar.bennett@example.test', 'preferred_language' => 'en'],
        ])->map(fn ($person) => Patient::create(['organisation_id' => $organisation->id, ...$person]));
        foreach ([$practitioner, $practitionerTwo] as $person) {
            for ($weekday = 1; $weekday <= 5; $weekday++) $person->availabilitySlots()->create(['organisation_id' => $organisation->id, 'weekday' => $weekday, 'starts_at' => '09:00', 'ends_at' => '17:00']);
            $person->update(['availability_configured' => true]);
        }
        $agent = Agent::create(['organisation_id' => $organisation->id, 'name' => 'Northstar Reception Preview', 'language' => 'en', 'voice' => 'alloy', 'tone' => 'warm', 'status' => 'active', 'transfer_number' => '+1 555 014 2400', 'working_hours' => ['weekdays' => ['09:00', '17:00']] ]);
        $agent->configuration()->create(['organisation_id' => $organisation->id, 'welcome_message' => 'Thank you for calling Northstar Medical. How may I help with clinic scheduling?', 'closing_message' => 'Thank you for contacting Northstar Medical. Take care.']);
        $agent->knowledgeItems()->create(['organisation_id' => $organisation->id, 'title' => 'Clinic hours', 'category' => 'Hours', 'content' => 'The clinic is open Monday through Friday, 9:00 AM to 5:00 PM. For urgent medical concerns, contact local emergency services.', 'is_approved' => true, 'approved_by' => $admin->id]);
        foreach ([0, 1, 2, 3, 4, 5, 6] as $offset) {
            $started = now()->subDays($offset)->setTime(9 + ($offset % 6), 15, 0);
            $call = CallRecord::create(['organisation_id' => $organisation->id, 'patient_id' => $patients[$offset % $patients->count()]->id, 'agent_id' => $agent->id, 'caller_name' => $patients[$offset % $patients->count()]->name, 'phone_number' => $patients[$offset % $patients->count()]->phone, 'direction' => $offset % 3 === 0 ? 'outgoing' : 'incoming', 'status' => $offset === 4 ? 'missed' : 'completed', 'started_at' => $started, 'duration_seconds' => $offset === 4 ? 0 : 90 + $offset * 23, 'summary' => $offset === 4 ? null : 'Caller asked about clinic hours and appointment scheduling.']);
            if ($offset !== 4) $call->transcription()->create(['organisation_id' => $organisation->id, 'language' => 'en', 'content' => "Receptionist: Thank you for calling Northstar Medical.\nCaller: I would like to ask about scheduling a visit.\nReceptionist: I can help with clinic scheduling. A team member can confirm the available time.", 'source' => 'development_seed']);
        }
        $visitDay = now()->startOfDay(); $slot = 0;
        while ($slot < 4) {
            $visitDay->addDay();
            if (! in_array($visitDay->dayOfWeek, [1, 2, 3, 4, 5], true)) continue;
            $start = $visitDay->copy()->setTime(9 + $slot, 0);
            Appointment::create(['organisation_id' => $organisation->id, 'patient_id' => $patients[$slot % $patients->count()]->id, 'practitioner_id' => $slot % 2 ? $practitioner->id : $practitionerTwo->id, 'consultation_type_id' => $consultation->id, 'starts_at' => $start, 'ends_at' => $start->copy()->addMinutes(30), 'status' => $slot === 1 ? 'confirmed' : 'scheduled']);
            $slot++;
        }
        ClinicMessage::create(['organisation_id' => $organisation->id, 'patient_id' => $patients[0]->id, 'channel' => 'email', 'subject' => 'Appointment confirmation', 'body' => 'Please confirm the preferred visit time with the clinic team.', 'direction' => 'incoming']);
        ClinicNotification::create(['organisation_id' => $organisation->id, 'user_id' => $admin->id, 'title' => 'Welcome to your demo workspace', 'body' => 'Explore sample appointments, patient records, and the receptionist simulator.', 'type' => 'info']);
        $plan = SubscriptionPlan::create(['name' => 'Clinic', 'description' => 'Workspace subscription for growing clinics.', 'price' => 79, 'currency' => 'USD', 'interval' => 'month', 'features' => ['Patient and appointment management', 'Clinic call history', 'Agent configuration and simulator'], 'is_active' => true]);
        $subscription = Subscription::create(['organisation_id' => $organisation->id, 'plan_id' => $plan->id, 'status' => 'trialing', 'seats' => 5, 'starts_at' => now(), 'renews_at' => now()->addDays(14)]);
        Invoice::create(['organisation_id' => $organisation->id, 'subscription_id' => $subscription->id, 'number' => 'DEMO-'.Str::upper(Str::random(6)), 'amount' => 79, 'currency' => 'USD', 'status' => 'open', 'issued_at' => now(), 'due_at' => now()->addDays(14)]);
    }
}
