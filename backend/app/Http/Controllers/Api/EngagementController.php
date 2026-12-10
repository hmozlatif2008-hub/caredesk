<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClinicMessage;
use App\Models\ClinicNotification;
use App\Models\Patient;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EngagementController extends Controller
{
    public function messages(Request $request)
    {
        $query = ClinicMessage::query()->where('organisation_id', $request->user()->organisation_id)->with('patient')->latest();
        if ($request->filled('search')) $query->where('subject', 'like', '%'.$request->string('search').'%');
        return $query->paginate(min(max((int) $request->query('per_page', 10), 1), 100))->through(fn ($item) => $this->messageData($item));
    }
    public function message(Request $request, int $id) { return response()->json(['data' => $this->messageData(ClinicMessage::query()->where('organisation_id', $request->user()->organisation_id)->with('patient')->findOrFail($id), true)]); }
    public function createMessageDraft(Request $request)
    {
        $data = $request->validate([
            'patient_id' => ['required', 'integer'],
            'channel' => ['required', Rule::in(['email', 'sms'])],
            'subject' => ['nullable', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:10000'],
        ]);
        $patient = Patient::query()->where('organisation_id', $request->user()->organisation_id)->findOrFail($data['patient_id']);
        $message = ClinicMessage::create([
            'organisation_id' => $request->user()->organisation_id,
            'patient_id' => $patient->id,
            'channel' => $data['channel'],
            'subject' => $data['subject'] ?? null,
            'body' => $data['body'],
            'direction' => 'outgoing',
            'delivery_status' => 'draft',
        ]);
        AuditService::record($request->user(), 'message.draft_created', $message);
        return response()->json(['data' => $this->messageData($message->load('patient'), true)], 201);
    }
    public function deleteMessageDraft(Request $request, int $id)
    {
        $message = ClinicMessage::query()->where('organisation_id', $request->user()->organisation_id)->findOrFail($id);
        abort_unless($message->delivery_status === 'draft', 409, 'Only unsent drafts can be deleted.');
        AuditService::record($request->user(), 'message.draft_deleted', $message);
        $message->delete();
        return response()->noContent();
    }
    private function messageData(ClinicMessage $message, bool $includeBody = false): array
    {
        return array_filter(['id' => $message->id, 'subject' => $message->subject ?: 'Patient message', 'channel' => $message->channel,
            'direction' => $message->direction, 'delivery_status' => $message->delivery_status, 'created_at' => $message->created_at, 'read_at' => $message->read_at,
            'body' => $includeBody ? $message->body : null, 'patient' => $message->patient ? ['id' => $message->patient->id, 'name' => trim($message->patient->first_name.' '.$message->patient->last_name)] : null], fn ($value) => $value !== null);
    }
    public function notifications(Request $request)
    {
        return ClinicNotification::query()->where('organisation_id', $request->user()->organisation_id)
            ->where(fn ($query) => $query->whereNull('user_id')->orWhere('user_id', $request->user()->id))
            ->latest()->paginate(min(max((int) $request->query('per_page', 30), 1), 100));
    }
    public function markNotification(Request $request, int $id)
    {
        $item = ClinicNotification::query()->where('organisation_id', $request->user()->organisation_id)
            ->where(fn ($query) => $query->whereNull('user_id')->orWhere('user_id', $request->user()->id))->findOrFail($id);
        $item->update(['read_at' => now()]); return response()->json(['data' => $item->refresh()]);
    }
}
