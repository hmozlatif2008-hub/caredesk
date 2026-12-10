<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('account_type', 24)->default('clinic_admin')->after('role_id');
            $table->foreignId('patient_id')->nullable()->after('account_type')->constrained('patients')->nullOnDelete()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['patient_id']);
            $table->dropConstrainedForeignId('patient_id');
            $table->dropColumn('account_type');
        });
    }
};
