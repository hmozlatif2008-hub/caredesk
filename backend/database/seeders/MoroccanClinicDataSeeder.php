<?php

namespace Database\Seeders;

use App\Models\Organisation;
use App\Models\Patient;
use App\Models\Practitioner;
use Illuminate\Database\Seeder;
use RuntimeException;

class MoroccanClinicDataSeeder extends Seeder
{
    public function run(): void
    {
        $organisation = Organisation::where('slug', 'northstar-medical-demo')->first();

        if (! $organisation) {
            throw new RuntimeException('Run ClinicDemoSeeder before MoroccanClinicDataSeeder.');
        }

        $patients = [
            ['Yassine', 'El Amrani', '1989-03-16', 'fr', 'taylor.reed@example.test'],
            ['Salma', 'Benjelloun', '1992-07-08', 'ar', 'samira.haddad@example.test'],
            ['Omar', 'Alaoui', '1984-12-21', 'ar', 'noah.kim@example.test'],
            ['Ghita', 'Berrada', '1997-05-14', 'fr', 'elena.garcia@example.test'],
            ['Adam', 'Chraibi', '1990-11-02', 'ar', 'omar.bennett@example.test'],
            ['Lina', 'Amrani', '2001-04-25', 'fr', null],
            ['Mehdi', 'Tazi', '1982-09-13', 'ar', null],
            ['Nour', 'El Idrissi', '1995-01-30', 'ar', null],
            ['Imane', 'Ouhaddou', '1988-06-19', 'fr', null],
            ['Hamza', 'Bennani', '1991-10-07', 'ar', null],
            ['Sara', 'Lahlou', '1999-02-11', 'fr', null],
            ['Anas', 'Belkacem', '1985-07-04', 'ar', null],
            ['Meryem', 'Ait Lahcen', '1993-12-17', 'ar', null],
            ['Rayan', 'Fassi', '2000-08-22', 'fr', null],
            ['Hiba', 'Skalli', '1987-03-09', 'ar', null],
            ['Ayoub', 'Rami', '1996-05-28', 'fr', null],
            ['Kenza', 'Mernissi', '1990-01-15', 'ar', null],
            ['Ismail', 'Ziani', '1983-11-26', 'ar', null],
            ['Ikram', 'Benali', '1998-04-03', 'fr', null],
            ['Younes', 'Boulahya', '1992-02-20', 'ar', null],
        ];

        foreach ($patients as $index => [$firstName, $lastName, $dateOfBirth, $language, $legacyEmail]) {
            $number = str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT);
            $email = "patient{$number}@caredesk-demo.test";
            $patient = Patient::withTrashed()
                ->where('organisation_id', $organisation->id)
                ->where('email', $email)
                ->first();

            if (! $patient && $legacyEmail) {
                $patient = Patient::withTrashed()
                    ->where('organisation_id', $organisation->id)
                    ->where('email', $legacyEmail)
                    ->first();
            }

            $attributes = [
                'organisation_id' => $organisation->id,
                'first_name' => $firstName,
                'last_name' => $lastName,
                'phone' => "+212 6XX XX XX {$number}",
                'email' => $email,
                'date_of_birth' => $dateOfBirth,
                'preferred_language' => $language,
            ];

            if ($patient) {
                if ($patient->trashed()) $patient->restore();
                $patient->update($attributes);
            } else {
                Patient::create($attributes);
            }
        }

        $practitioners = [
            ['Dr. Salma El Fassi', 'Médecine générale', 'salma.elfassi@caredesk-demo.test', 'avery@northstar.example', '+212 6XX XX XX 51'],
            ['Dr. Youssef Benjelloun', 'Cardiologie', 'youssef.benjelloun@caredesk-demo.test', 'jordan@northstar.example', '+212 6XX XX XX 52'],
        ];

        foreach ($practitioners as [$name, $specialty, $email, $legacyEmail, $phone]) {
            $practitioner = Practitioner::where('organisation_id', $organisation->id)
                ->where('email', $email)
                ->first();

            if (! $practitioner) {
                $practitioner = Practitioner::where('organisation_id', $organisation->id)
                    ->where('email', $legacyEmail)
                    ->first();
            }

            if ($practitioner) {
                $practitioner->update(compact('name', 'specialty', 'email', 'phone'));
            } else {
                Practitioner::create([
                    'organisation_id' => $organisation->id,
                    'name' => $name,
                    'specialty' => $specialty,
                    'email' => $email,
                    'phone' => $phone,
                ]);
            }
        }
    }
}
