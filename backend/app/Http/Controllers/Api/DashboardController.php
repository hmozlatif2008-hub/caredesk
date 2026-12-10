<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AppointmentResource;
use App\Http\Resources\CallResource;
use App\Models\Agent;
use App\Models\Appointment;
use App\Models\CallRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    public function stats(Request $request)
    {
        $organisationId = $request->user()->organisation_id;
        $today = now()->startOfDay(); $weekStart = now()->startOfWeek(); $lastWeekStart = $weekStart->copy()->subWeek();
        $calls = CallRecord::query()->where('organisation_id', $organisationId);
        $callActivity = collect(range(6, 0))->map(function (int $daysAgo) use ($organisationId) {
            $date = now()->startOfDay()->subDays($daysAgo);
            $query = CallRecord::query()->where('organisation_id', $organisationId)->whereBetween('started_at', [$date, $date->copy()->endOfDay()]);
            return ['label' => $date->format('D'), 'incoming' => (clone $query)->where('direction', 'incoming')->count(), 'outgoing' => (clone $query)->where('direction', 'outgoing')->count()];
        });
        $currentCalls = (clone $calls)->where('started_at', '>=', $weekStart)->count();
        $previousCalls = (clone $calls)->whereBetween('started_at', [$lastWeekStart, $weekStart])->count();
        $activeAgent = Agent::query()->where('organisation_id', $organisationId)->where('status', 'active')->oldest()->first();
        return response()->json(['data' => [
            'total_calls' => (clone $calls)->count(),
            'incoming_calls' => (clone $calls)->where('direction', 'incoming')->count(),
            'missed_calls' => (clone $calls)->where('status', 'missed')->count(),
            'appointments_today' => Appointment::query()->where('organisation_id', $organisationId)->whereDate('starts_at', $today)->whereNotIn('status', ['cancelled'])->count(),
            'active_agents' => Agent::query()->where('organisation_id', $organisationId)->where('status', 'active')->count(),
            'agent_calls_today' => (clone $calls)->where('agent_id', $activeAgent?->id)->whereDate('started_at', $today)->count(),
            'avg_response_time' => null,
            'calls_change' => $previousCalls > 0 ? round((($currentCalls - $previousCalls) / $previousCalls) * 100) : null,
            'missed_change' => null,
            'primary_agent' => $activeAgent ? ['name' => $activeAgent->name, 'status' => 'Ready'] : null,
            'call_activity' => $callActivity,
        ]]);
    }

    public function recentCalls(Request $request)
    {
        $items = CallRecord::query()->where('organisation_id', $request->user()->organisation_id)->with(['patient', 'agent'])->latest('started_at')->limit(8)->get();
        return CallResource::collection($items);
    }

    public function upcomingAppointments(Request $request)
    {
        $items = Appointment::query()->where('organisation_id', $request->user()->organisation_id)->where('starts_at', '>=', now())
            ->whereNotIn('status', ['cancelled'])->with(['patient', 'practitioner', 'consultationType'])->orderBy('starts_at')->limit(5)->get();
        return AppointmentResource::collection($items);
    }
}
