<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\AvailabilitySlot;
use App\Models\Practitioner;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AvailabilityController extends Controller
{
    public function schedule(Request $request)
    {
        $data = $request->validate(['practitioner_id' => ['required', 'integer']]); $organisationId = $request->user()->organisation_id;
        $practitioner = Practitioner::query()->where('organisation_id', $organisationId)->whereKey($data['practitioner_id'])->firstOrFail();
        $slots = AvailabilitySlot::query()->where('organisation_id', $organisationId)->where('practitioner_id', $practitioner->id)->orderBy('weekday')->orderBy('starts_at')->get(['id', 'weekday', 'starts_at', 'ends_at']);
        return response()->json(['data' => ['configured' => $practitioner->availability_configured, 'slots' => $slots]]);
    }

    public function updateSchedule(Request $request)
    {
        $organisationId = $request->user()->organisation_id;
        $data = $request->validate(['practitioner_id' => ['required', 'integer'], 'slots' => ['present', 'array', 'max:70'], 'slots.*.weekday' => ['required', 'integer', 'between:0,6'], 'slots.*.starts_at' => ['required', 'date_format:H:i'], 'slots.*.ends_at' => ['required', 'date_format:H:i']]);
        $practitioner = Practitioner::query()->where('organisation_id', $organisationId)->whereKey($data['practitioner_id'])->firstOrFail();
        foreach ($data['slots'] as $index => $slot) {
            if (Carbon::createFromFormat('H:i', $slot['starts_at'])->gte(Carbon::createFromFormat('H:i', $slot['ends_at']))) {
                throw ValidationException::withMessages(["slots.{$index}.ends_at" => 'The end time must be later than the start time.']);
            }
        }
        DB::transaction(function () use ($organisationId, $practitioner, $data, $request) {
            AvailabilitySlot::query()->where('organisation_id', $organisationId)->where('practitioner_id', $practitioner->id)->delete();
            foreach ($data['slots'] as $slot) AvailabilitySlot::create(['organisation_id' => $organisationId, 'practitioner_id' => $practitioner->id, ...$slot]);
            $practitioner->update(['availability_configured' => true]);
            \App\Services\AuditService::record($request->user(), 'availability.updated', $practitioner);
        });
        return $this->schedule($request->merge(['practitioner_id' => $practitioner->id]));
    }

    public function index(Request $request)
    {
        $data = $request->validate(['practitioner_id' => ['required', 'integer'], 'date' => ['required', 'date', 'after_or_equal:today'], 'duration_minutes' => ['nullable', 'integer', 'min:10', 'max:240']]);
        $organisation = $request->user()->organisation;
        $practitioner = Practitioner::query()->where('organisation_id', $organisation->id)->whereKey($data['practitioner_id'])->firstOrFail();
        $duration = (int) ($data['duration_minutes'] ?? 30); $timezone = $organisation->timezone ?: 'UTC';
        $date = Carbon::parse($data['date'], $timezone); $weekday = $date->dayOfWeek;
        $slots = AvailabilitySlot::query()->where('organisation_id', $organisation->id)->where('practitioner_id', $practitioner->id)->where('weekday', $weekday)
            ->where(fn ($q) => $q->whereNull('valid_from')->orWhereDate('valid_from', '<=', $date))
            ->where(fn ($q) => $q->whereNull('valid_until')->orWhereDate('valid_until', '>=', $date))->orderBy('starts_at')->get();
        $available = [];
        foreach ($slots as $slot) {
            $rangeStart = Carbon::parse($date->toDateString().' '.$slot->starts_at, $timezone);
            $rangeEnd = Carbon::parse($date->toDateString().' '.$slot->ends_at, $timezone);
            for ($start = $rangeStart->copy(); $start->copy()->addMinutes($duration)->lte($rangeEnd); $start->addMinutes($duration)) {
                if ($start->lte(now())) continue;
                $end = $start->copy()->addMinutes($duration);
                $booked = Appointment::query()->where('organisation_id', $organisation->id)->where('practitioner_id', $practitioner->id)
                    ->whereNotIn('status', ['cancelled'])->where('starts_at', '<', $end->copy()->utc())->where('ends_at', '>', $start->copy()->utc())->exists();
                if (! $booked) $available[] = ['starts_at' => $start->copy()->utc()->toIso8601String(), 'ends_at' => $end->copy()->utc()->toIso8601String()];
            }
        }
        return response()->json(['data' => $available]);
    }
}
