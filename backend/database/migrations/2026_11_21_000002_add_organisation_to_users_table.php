<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('organisation_id')->nullable()->after('id')->constrained('organisations')->cascadeOnDelete();
            $table->foreignId('role_id')->nullable()->after('organisation_id')->constrained('roles')->nullOnDelete();
            $table->string('phone', 32)->nullable()->after('email');
            $table->boolean('is_active')->default(true)->after('password');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->index(['organisation_id', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['organisation_id', 'is_active']);
            $table->dropConstrainedForeignId('role_id');
            $table->dropConstrainedForeignId('organisation_id');
            $table->dropColumn(['phone', 'is_active']);
        });
    }
};
