<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use Illuminate\Http\Request;

class BillingController extends Controller
{
    public function plans() { return response()->json(['data' => SubscriptionPlan::query()->where('is_active', true)->orderBy('price')->get()]); }
    public function current(Request $request) { $item = Subscription::query()->where('organisation_id', $request->user()->organisation_id)->with('plan')->latest()->first(); return response()->json(['data' => $item]); }
    public function invoices(Request $request) { return Invoice::query()->where('organisation_id', $request->user()->organisation_id)->latest('issued_at')->paginate(min(max((int) $request->query('per_page', 10), 1), 100))->through(fn ($invoice) => $this->invoiceData($invoice)); }
    public function invoice(Request $request, int $id) { return response()->json(['data' => $this->invoiceData(Invoice::query()->where('organisation_id', $request->user()->organisation_id)->findOrFail($id))]); }
    private function invoiceData(Invoice $invoice): array { return ['id' => $invoice->id, 'number' => $invoice->number, 'amount' => $invoice->amount, 'currency' => $invoice->currency, 'status' => $invoice->status, 'issued_at' => $invoice->issued_at, 'due_at' => $invoice->due_at]; }
}
