<?php

use App\Http\Controllers\Api\AgentController;
use App\Http\Controllers\Api\AvailabilityController;
use App\Http\Controllers\Api\AgentKnowledgeController;
use App\Http\Controllers\Api\AppointmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CallController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\EngagementController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\PatientPortalController;
use App\Http\Controllers\Api\PractitionerController;
use App\Http\Controllers\Api\SettingsController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:10,1')->group(function () {
    Route::get('/clinics', [AuthController::class, 'clinics']);
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', function (Request $request) {
        $request->validate(['email' => ['required', 'email']]);
        $status = Password::sendResetLink($request->only('email'));
        return response()->json(['message' => __($status)], $status === Password::RESET_LINK_SENT ? 200 : 422);
    });
    Route::post('/reset-password', function (Request $request) {
        $data = $request->validate(['token' => ['required'], 'email' => ['required', 'email'], 'password' => ['required', 'min:12', 'confirmed']]);
        $status = Password::reset($data, function ($user, $password) { $user->forceFill(['password' => $password])->save(); $user->tokens()->delete(); });
        return response()->json(['message' => __($status)], $status === Password::PASSWORD_RESET ? 200 : 422);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/patient/portal', [PatientPortalController::class, 'show']);
});

Route::middleware(['auth:sanctum', 'clinic.member'])->group(function () {
    Route::put('/profile/password', [AuthController::class, 'changePassword']);
    Route::get('/profile', [SettingsController::class, 'profile']);
    Route::put('/profile', [SettingsController::class, 'updateProfile']);

    Route::prefix('dashboard')->group(function () {
        Route::get('/stats', [DashboardController::class, 'stats']);
    });
    Route::get('/dashboard/recent-calls', [DashboardController::class, 'recentCalls'])->middleware('clinic.permission:calls.view');
    Route::get('/dashboard/upcoming-appointments', [DashboardController::class, 'upcomingAppointments'])->middleware('clinic.permission:appointments.view');
    Route::middleware('clinic.permission:patients.view')->group(function () {
        Route::get('/patients', [PatientController::class, 'index']); Route::get('/patients/{id}', [PatientController::class, 'show']);
    });
    Route::middleware('clinic.permission:messages.view')->group(function () {
        Route::get('/messages', [EngagementController::class, 'messages']); Route::get('/messages/{id}', [EngagementController::class, 'message']);
    });
    Route::middleware('clinic.permission:messages.manage')->group(function () {
        Route::post('/messages', [EngagementController::class, 'createMessageDraft']); Route::delete('/messages/{id}', [EngagementController::class, 'deleteMessageDraft']);
    });
    Route::middleware('clinic.permission:patients.manage')->group(function () {
        Route::post('/patients', [PatientController::class, 'store']); Route::put('/patients/{id}', [PatientController::class, 'update']); Route::patch('/patients/{id}', [PatientController::class, 'update']); Route::delete('/patients/{id}', [PatientController::class, 'destroy']);
    });
    Route::middleware('clinic.permission:appointments.view')->group(function () {
        Route::get('/rendez-vous', [AppointmentController::class, 'index']); Route::get('/rendez-vous/{id}', [AppointmentController::class, 'show']);
        Route::get('/practitioners', [PractitionerController::class, 'index']); Route::get('/consultation-types', [PractitionerController::class, 'consultationTypes']); Route::get('/availability', [AvailabilityController::class, 'index']);
        Route::get('/availability/schedule', [AvailabilityController::class, 'schedule']);
    });
    Route::middleware('clinic.permission:appointments.manage')->group(function () {
        Route::post('/rendez-vous', [AppointmentController::class, 'store']); Route::put('/rendez-vous/{id}', [AppointmentController::class, 'update']); Route::patch('/rendez-vous/{id}', [AppointmentController::class, 'update']); Route::delete('/rendez-vous/{id}', [AppointmentController::class, 'destroy']);
        Route::put('/availability', [AvailabilityController::class, 'updateSchedule']);
        Route::post('/practitioners', [PractitionerController::class, 'store']); Route::put('/practitioners/{id}', [PractitionerController::class, 'update']); Route::delete('/practitioners/{id}', [PractitionerController::class, 'destroy']);
    });
    Route::middleware('clinic.permission:agents.manage')->group(function () {
        Route::apiResource('agents', AgentController::class);
        Route::get('/knowledge-base', [AgentKnowledgeController::class, 'index']); Route::post('/knowledge-base', [AgentKnowledgeController::class, 'store']);
        Route::get('/knowledge-base/{id}', [AgentKnowledgeController::class, 'show']); Route::put('/knowledge-base/{id}', [AgentKnowledgeController::class, 'update']); Route::delete('/knowledge-base/{id}', [AgentKnowledgeController::class, 'destroy']);
    });
    Route::middleware('clinic.permission:calls.view')->group(function () {
        Route::get('/appels', [CallController::class, 'index']); Route::get('/appels/{id}', [CallController::class, 'show']);
        Route::get('/appels/{id}/recording', [CallController::class, 'recording'])->name('calls.recording');
    });
    Route::get('/notifications', [EngagementController::class, 'notifications']);
    Route::put('/notifications/{id}', [EngagementController::class, 'markNotification']);
    Route::get('/subscription/plans', [BillingController::class, 'plans']);
    Route::get('/subscription', [BillingController::class, 'current']);
    Route::get('/invoices', [BillingController::class, 'invoices']);
    Route::get('/invoices/{id}', [BillingController::class, 'invoice']);
    Route::middleware('clinic.permission:settings.manage')->group(function () {
        Route::get('/settings/{section}', [SettingsController::class, 'show']); Route::put('/settings/{section}', [SettingsController::class, 'update']);
        Route::get('/users', [SettingsController::class, 'users']); Route::post('/users', [SettingsController::class, 'storeUser']); Route::put('/users/{id}', [SettingsController::class, 'updateUser']);
        Route::get('/roles', [SettingsController::class, 'roles']); Route::post('/roles', [SettingsController::class, 'storeRole']); Route::put('/roles/{id}', [SettingsController::class, 'updateRole']);
    });
});
