<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\KnowledgeItem;
use App\Services\AuditService;
use Illuminate\Http\Request;

class AgentKnowledgeController extends Controller
{
    private function query(Request $request) { return KnowledgeItem::query()->where('organisation_id', $request->user()->organisation_id); }
    public function index(Request $request) { return $this->query($request)->latest()->paginate(min(max((int) $request->query('per_page', 10), 1), 100)); }
    public function show(Request $request, int $id) { return response()->json(['data' => $this->query($request)->findOrFail($id)]); }
    public function store(Request $request)
    {
        $data = $request->validate(['agent_id' => ['nullable', 'integer'], 'title' => ['required', 'string', 'max:180'], 'content' => ['required', 'string', 'max:50000'], 'category' => ['nullable', 'string', 'max:80']]);
        if (! empty($data['agent_id'])) abort_unless(Agent::query()->where('organisation_id', $request->user()->organisation_id)->whereKey($data['agent_id'])->exists(), 422);
        $item = $this->query($request)->create([...$data, 'is_approved' => false]);
        AuditService::record($request->user(), 'knowledge.created', $item);
        return response()->json(['data' => $item], 201);
    }
    public function update(Request $request, int $id)
    {
        $item = $this->query($request)->findOrFail($id);
        $data = $request->validate(['title' => ['sometimes', 'string', 'max:180'], 'content' => ['sometimes', 'string', 'max:50000'], 'category' => ['nullable', 'string', 'max:80'], 'is_approved' => ['sometimes', 'boolean']]);
        if (($data['is_approved'] ?? false) === true) $data['approved_by'] = $request->user()->id;
        $item->update($data); AuditService::record($request->user(), 'knowledge.updated', $item); return response()->json(['data' => $item->refresh()]);
    }
    public function destroy(Request $request, int $id) { $item = $this->query($request)->findOrFail($id); AuditService::record($request->user(), 'knowledge.deleted', $item); $item->delete(); return response()->noContent(); }
}
