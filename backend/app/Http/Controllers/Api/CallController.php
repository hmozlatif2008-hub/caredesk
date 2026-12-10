<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CallResource;
use App\Models\CallRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class CallController extends Controller
{
    private function query(Request $request) { return CallRecord::query()->where('organisation_id', $request->user()->organisation_id)->with(['patient', 'agent']); }
    public function index(Request $request)
    {
        $query = $this->query($request)->latest('started_at');
        if ($request->filled('status')) $query->where('status', $request->string('status'));
        if ($request->filled('direction')) $query->where('direction', $request->string('direction'));
        if ($search = trim((string) $request->query('search'))) $query->where(fn ($q) => $q->where('caller_name', 'like', "%{$search}%")->orWhere('phone_number', 'like', "%{$search}%"));
        return CallResource::collection($query->paginate(min(max((int) $request->query('per_page', 10), 1), 100)));
    }
    public function show(Request $request, int $id) { return new CallResource($this->query($request)->with(['transcription', 'recording'])->findOrFail($id)); }
    public function recording(Request $request, int $id)
    {
        $call = $this->query($request)->with('recording')->findOrFail($id); $recording = $call->recording;
        abort_unless($recording && Storage::disk($recording->storage_disk)->exists($recording->storage_path), 404);
        return Storage::disk($recording->storage_disk)->download($recording->storage_path, "call-{$id}.audio");
    }
}
