<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConsultationType;
use App\Models\Practitioner;
use App\Services\AuditService;
use Illuminate\Http\Request;

class PractitionerController extends Controller
{
    public function index(Request $request) { return response()->json(['data' => Practitioner::query()->where('organisation_id', $request->user()->organisation_id)->where('is_active', true)->orderBy('name')->get(['id', 'name', 'specialty', 'availability_configured'])]); }
    public function store(Request $request)
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'email' => ['nullable', 'email', 'max:255'], 'phone' => ['nullable', 'string', 'max:32'], 'specialty' => ['nullable', 'string', 'max:120']]);
        $practitioner = Practitioner::create([...$data, 'organisation_id' => $request->user()->organisation_id]);
        AuditService::record($request->user(), 'practitioner.created', $practitioner); return response()->json(['data' => $practitioner], 201);
    }
    public function update(Request $request, int $id)
    {
        $practitioner = Practitioner::query()->where('organisation_id', $request->user()->organisation_id)->findOrFail($id);
        $data = $request->validate(['name' => ['sometimes', 'string', 'max:120'], 'email' => ['nullable', 'email', 'max:255'], 'phone' => ['nullable', 'string', 'max:32'], 'specialty' => ['nullable', 'string', 'max:120']]);
        $practitioner->update($data); AuditService::record($request->user(), 'practitioner.updated', $practitioner); return response()->json(['data' => $practitioner->refresh()]);
    }
    public function destroy(Request $request, int $id)
    {
        $practitioner = Practitioner::query()->where('organisation_id', $request->user()->organisation_id)->findOrFail($id);
        $practitioner->update(['is_active' => false]); AuditService::record($request->user(), 'practitioner.archived', $practitioner); return response()->noContent();
    }
    public function consultationTypes(Request $request) { return response()->json(['data' => ConsultationType::query()->where('organisation_id', $request->user()->organisation_id)->where('is_active', true)->orderBy('name')->get(['id', 'name', 'duration_minutes', 'fee'])]); }
}
