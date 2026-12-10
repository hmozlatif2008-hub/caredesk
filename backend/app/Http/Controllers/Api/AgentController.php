<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AgentResource;
use App\Models\Agent;
use App\Models\AgentConfiguration;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AgentController extends Controller
{
    private function query(Request $request) { return Agent::query()->where('organisation_id', $request->user()->organisation_id)->with('configuration'); }
    public function index(Request $request) { return AgentResource::collection($this->query($request)->latest()->paginate(min(max((int) $request->query('per_page', 10), 1), 100))); }
    public function store(Request $request)
    {
        $data = $this->validateAgent($request); $agent = Agent::create([...$data, 'organisation_id' => $request->user()->organisation_id]);
        $agent->configuration()->create(['organisation_id' => $agent->organisation_id, 'welcome_message' => $data['welcome_message'] ?? null, 'closing_message' => $data['closing_message'] ?? null]);
        AuditService::record($request->user(), 'agent.created', $agent);
        return (new AgentResource($agent->load('configuration')))->response()->setStatusCode(201);
    }
    public function show(Request $request, int $id) { return new AgentResource($this->query($request)->findOrFail($id)); }
    public function update(Request $request, int $id)
    {
        $agent = $this->query($request)->findOrFail($id); $data = $this->validateAgent($request, true); $agent->update(collect($data)->except(['welcome_message', 'closing_message'])->all());
        $agent->configuration()->updateOrCreate(['agent_id' => $agent->id], ['organisation_id' => $agent->organisation_id, 'welcome_message' => $data['welcome_message'] ?? null, 'closing_message' => $data['closing_message'] ?? null]);
        AuditService::record($request->user(), 'agent.updated', $agent);
        return new AgentResource($agent->refresh()->load('configuration'));
    }
    public function destroy(Request $request, int $id) { $agent = $this->query($request)->findOrFail($id); $agent->update(['status' => 'paused']); AuditService::record($request->user(), 'agent.paused', $agent); return response()->noContent(); }
    private function validateAgent(Request $request, bool $partial = false): array
    {
        if ($request->has('working_hours') && is_string($request->input('working_hours'))) {
            if (trim($request->input('working_hours')) === '') { $request->merge(['working_hours' => null]); }
            $decoded = json_decode($request->input('working_hours'), true);
            if ($request->input('working_hours') !== null && (json_last_error() !== JSON_ERROR_NONE || ! is_array($decoded))) throw ValidationException::withMessages(['working_hours' => 'Enter working hours as a valid JSON object.']);
            $request->merge(['working_hours' => $decoded]);
        }
        return $request->validate(['name' => [$partial ? 'sometimes' : 'required', 'string', 'max:120'], 'language' => ['sometimes', 'string', 'max:12'], 'voice' => ['sometimes', 'string', 'max:64'], 'tone' => ['sometimes', 'string', 'max:32'], 'status' => ['sometimes', Rule::in(['active', 'paused', 'draft'])], 'transfer_number' => ['nullable', 'string', 'max:32'], 'working_hours' => ['nullable', 'array'], 'welcome_message' => ['nullable', 'string', 'max:1000'], 'closing_message' => ['nullable', 'string', 'max:1000']]);
    }
}
