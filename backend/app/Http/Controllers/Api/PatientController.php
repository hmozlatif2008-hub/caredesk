<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PatientRequest;
use App\Http\Resources\PatientResource;
use App\Models\Patient;
use App\Services\AuditService;
use Illuminate\Http\Request;

class PatientController extends Controller
{
    private function query(Request $request) { return Patient::query()->where('organisation_id', $request->user()->organisation_id); }
    public function index(Request $request)
    {
        $query = $this->query($request)->withCount('appointments')->orderBy('last_name')->orderBy('first_name');
        if ($search = trim((string) $request->query('search'))) {
            $term = '%'.mb_strtolower($search).'%';
            $query->where(fn ($q) => $q->whereRaw('LOWER(first_name) LIKE ?', [$term])->orWhereRaw('LOWER(last_name) LIKE ?', [$term])->orWhere('phone', 'like', "%{$search}%")->orWhereRaw('LOWER(email) LIKE ?', [$term]));
        }
        return PatientResource::collection($query->paginate(min(max((int) $request->query('per_page', 10), 1), 100)));
    }
    public function store(PatientRequest $request) { $patient = Patient::create([...$request->validated(), 'organisation_id' => $request->user()->organisation_id]); AuditService::record($request->user(), 'patient.created', $patient); return (new PatientResource($patient))->response()->setStatusCode(201); }
    public function show(Request $request, int $id) { return new PatientResource($this->query($request)->withCount('appointments')->with(['appointments' => fn ($query) => $query->with(['practitioner', 'consultationType'])->latest('starts_at')])->findOrFail($id)); }
    public function update(PatientRequest $request, int $id) { $patient = $this->query($request)->findOrFail($id); $patient->update($request->validated()); AuditService::record($request->user(), 'patient.updated', $patient); return new PatientResource($patient->refresh()); }
    public function destroy(Request $request, int $id) { $patient = $this->query($request)->findOrFail($id); AuditService::record($request->user(), 'patient.archived', $patient); $patient->delete(); return response()->noContent(); }
}
