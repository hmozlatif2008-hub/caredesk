<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Models\Appointment;
use App\Services\AppointmentService;
use App\Services\AuditService;
use Illuminate\Http\Request;

class AppointmentController extends Controller
{
    public function __construct(private AppointmentService $service) {}
    private function query(Request $request) { return Appointment::query()->where('organisation_id', $request->user()->organisation_id)->with(['patient', 'practitioner', 'consultationType']); }
    public function index(Request $request)
    {
        $query = $this->query($request)->orderBy('starts_at');
        if ($request->filled('from')) $query->where('starts_at', '>=', $request->date('from')->startOfDay());
        if ($request->filled('to')) $query->where('starts_at', '<=', $request->date('to')->endOfDay());
        if ($request->filled('status')) $query->where('status', $request->string('status'));
        if ($search = trim((string) $request->query('search'))) {
            $term = '%'.mb_strtolower($search).'%';
            $query->whereHas('patient', fn ($q) => $q->whereRaw('LOWER(first_name) LIKE ?', [$term])->orWhereRaw('LOWER(last_name) LIKE ?', [$term]));
        }
        return AppointmentResource::collection($query->paginate(min(max((int) $request->query('per_page', 10), 1), 100)));
    }
    public function store(AppointmentRequest $request) { $item = $this->service->save($request->user()->organisation_id, $request->validated()); AuditService::record($request->user(), 'appointment.created', $item); return (new AppointmentResource($item))->response()->setStatusCode(201); }
    public function show(Request $request, int $id) { return new AppointmentResource($this->query($request)->findOrFail($id)); }
    public function update(AppointmentRequest $request, int $id) { $current = $this->query($request)->findOrFail($id); $item = $this->service->save($request->user()->organisation_id, $request->validated(), $current); AuditService::record($request->user(), 'appointment.updated', $item); return new AppointmentResource($item); }
    public function destroy(Request $request, int $id) { $item = $this->query($request)->findOrFail($id); $item->update(['status' => 'cancelled']); AuditService::record($request->user(), 'appointment.cancelled', $item); return response()->noContent(); }
}
