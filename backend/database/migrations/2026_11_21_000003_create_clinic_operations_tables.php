<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('practitioners', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->string('name'); $table->string('email')->nullable(); $table->string('phone', 32)->nullable();
            $table->string('specialty')->nullable(); $table->boolean('is_active')->default(true); $table->boolean('availability_configured')->default(false); $table->timestamps();
            $table->index(['organisation_id', 'is_active']);
        });
        Schema::create('consultation_types', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->string('name'); $table->unsignedSmallInteger('duration_minutes')->default(30); $table->decimal('fee', 9, 2)->nullable();
            $table->boolean('is_active')->default(true); $table->timestamps(); $table->unique(['organisation_id', 'name']);
        });
        Schema::create('availability_slots', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('practitioner_id')->constrained()->cascadeOnDelete(); $table->unsignedTinyInteger('weekday');
            $table->time('starts_at'); $table->time('ends_at'); $table->date('valid_from')->nullable(); $table->date('valid_until')->nullable();
            $table->timestamps(); $table->index(['organisation_id', 'practitioner_id', 'weekday']);
        });
        Schema::create('patients', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->string('first_name'); $table->string('last_name'); $table->string('phone', 32); $table->string('email')->nullable();
            $table->date('date_of_birth')->nullable(); $table->string('preferred_language', 12)->default('en');
            $table->timestamps(); $table->softDeletes();
            $table->index(['organisation_id', 'last_name', 'first_name']); $table->index(['organisation_id', 'phone']);
        });
        Schema::create('appointments', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('patient_id')->constrained()->restrictOnDelete(); $table->foreignId('practitioner_id')->constrained()->restrictOnDelete();
            $table->foreignId('consultation_type_id')->nullable()->constrained()->nullOnDelete();
            $table->timestampTz('starts_at'); $table->timestampTz('ends_at');
            $table->string('status', 24)->default('scheduled'); $table->text('notes')->nullable(); $table->timestamps();
            $table->index(['organisation_id', 'starts_at', 'status']); $table->index(['practitioner_id', 'starts_at', 'ends_at']);
            $table->index(['patient_id', 'starts_at']);
        });
        Schema::create('agents', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->string('name'); $table->string('language', 12)->default('en'); $table->string('voice', 64)->default('alloy');
            $table->string('tone', 32)->default('professional'); $table->string('status', 24)->default('draft');
            $table->string('transfer_number', 32)->nullable(); $table->json('working_hours')->nullable(); $table->timestamps();
            $table->index(['organisation_id', 'status']);
        });
        Schema::create('agent_configurations', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('agent_id')->unique()->constrained('agents')->cascadeOnDelete();
            $table->text('welcome_message')->nullable(); $table->text('closing_message')->nullable();
            $table->json('settings')->nullable(); $table->timestamps(); $table->index('organisation_id');
        });
        Schema::create('knowledge_base', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('agent_id')->nullable()->constrained('agents')->nullOnDelete();
            $table->string('title'); $table->string('category')->nullable(); $table->longText('content');
            $table->boolean('is_approved')->default(false); $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps(); $table->index(['organisation_id', 'is_approved']);
        });
        Schema::create('telephone_numbers', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('agent_id')->nullable()->constrained('agents')->nullOnDelete(); $table->string('number', 32);
            $table->string('label')->nullable(); $table->string('provider')->nullable(); $table->string('status', 24)->default('unconfigured');
            $table->timestamps(); $table->unique(['organisation_id', 'number']);
        });
        Schema::create('calls', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('patient_id')->nullable()->constrained()->nullOnDelete(); $table->foreignId('agent_id')->nullable()->constrained()->nullOnDelete();
            $table->string('caller_name')->nullable(); $table->string('phone_number', 32)->nullable();
            $table->string('direction', 16)->default('incoming'); $table->string('status', 24)->default('completed');
            $table->timestampTz('started_at')->nullable(); $table->unsignedInteger('duration_seconds')->default(0); $table->text('summary')->nullable();
            $table->timestamps(); $table->index(['organisation_id', 'started_at']); $table->index(['organisation_id', 'status']);
        });
        Schema::create('transcriptions', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('call_id')->unique()->constrained('calls')->cascadeOnDelete(); $table->string('language', 12)->nullable();
            $table->longText('content'); $table->string('source', 24)->default('manual'); $table->timestamps(); $table->index('organisation_id');
        });
        Schema::create('call_recordings', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('call_id')->unique()->constrained('calls')->cascadeOnDelete(); $table->string('storage_disk')->default('private');
            $table->string('storage_path'); $table->unsignedInteger('duration_seconds')->nullable(); $table->timestamp('retention_until')->nullable(); $table->timestamps();
            $table->index(['organisation_id', 'retention_until']);
        });
        Schema::create('messages', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('patient_id')->nullable()->constrained()->nullOnDelete(); $table->string('channel', 24)->default('email');
            $table->string('subject')->nullable(); $table->longText('body'); $table->string('direction', 16)->default('incoming');
            $table->timestamp('read_at')->nullable(); $table->timestamps(); $table->index(['organisation_id', 'created_at']);
        });
        Schema::create('clinic_notifications', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete(); $table->string('title'); $table->text('body');
            $table->string('type', 40)->default('info'); $table->timestamp('read_at')->nullable(); $table->timestamps();
            $table->index(['organisation_id', 'user_id', 'read_at']);
        });
        Schema::create('subscription_plans', function (Blueprint $table) {
            $table->id(); $table->string('name'); $table->text('description')->nullable(); $table->decimal('price', 10, 2);
            $table->string('currency', 3)->default('USD'); $table->string('interval', 16)->default('month'); $table->json('features');
            $table->boolean('is_active')->default(true); $table->timestamps();
        });
        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('plan_id')->nullable()->constrained('subscription_plans')->nullOnDelete(); $table->string('status', 24)->default('trialing');
            $table->unsignedSmallInteger('seats')->default(1); $table->timestamp('starts_at')->nullable(); $table->timestamp('renews_at')->nullable();
            $table->string('provider')->nullable(); $table->string('provider_reference')->nullable(); $table->timestamps();
            $table->index(['organisation_id', 'status']);
        });
        Schema::create('invoices', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained()->nullOnDelete(); $table->string('number')->unique();
            $table->decimal('amount', 10, 2); $table->string('currency', 3)->default('USD'); $table->string('status', 24)->default('open');
            $table->timestamp('issued_at')->nullable(); $table->timestamp('due_at')->nullable(); $table->string('pdf_path')->nullable(); $table->timestamps();
            $table->index(['organisation_id', 'issued_at']);
        });
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); $table->string('action', 80);
            $table->string('subject_type')->nullable(); $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('metadata')->nullable(); $table->string('ip_address', 45)->nullable(); $table->timestamp('created_at')->useCurrent();
            $table->index(['organisation_id', 'created_at']); $table->index(['subject_type', 'subject_id']);
        });
        Schema::create('consents', function (Blueprint $table) {
            $table->id(); $table->foreignId('organisation_id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('patient_id')->constrained()->cascadeOnDelete(); $table->string('purpose', 80); $table->boolean('granted');
            $table->timestamp('recorded_at'); $table->timestamp('withdrawn_at')->nullable(); $table->string('source', 32)->default('clinic');
            $table->timestamps(); $table->index(['organisation_id', 'patient_id', 'purpose']);
        });
    }

    public function down(): void
    {
        foreach (['consents', 'audit_logs', 'invoices', 'subscriptions', 'subscription_plans', 'clinic_notifications', 'messages', 'call_recordings', 'transcriptions', 'calls', 'telephone_numbers', 'knowledge_base', 'agent_configurations', 'appointments', 'availability_slots', 'consultation_types', 'patients', 'agents', 'practitioners'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
