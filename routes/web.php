<?php

use App\Http\Controllers\AdEventController;
use App\Http\Controllers\AdminAdsController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BrowseController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ChannelController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LiveStreamController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\StreamerDashboardController;
use App\Http\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/
Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/browse', [BrowseController::class, 'index'])->name('browse');
Route::get('/following', [BrowseController::class, 'following'])->name('following');
Route::get('/categories', [CategoryController::class, 'index'])->name('categories.index');
Route::get('/category/{slug}', [CategoryController::class, 'show'])->name('categories.show');

// Live Search & Notifications API (session/web aware)
Route::get('/api/search/suggestions', [SearchController::class, 'suggestions'])->name('search.suggestions');
Route::get('/api/notifications', [SearchController::class, 'notifications'])->name('notifications.index');
Route::post('/api/notifications/mark-all-read', [SearchController::class, 'markAllRead'])->name('notifications.markAllRead');
Route::post('/api/notifications/{id}/read', [SearchController::class, 'markRead'])->name('notifications.markRead');

// Image upload with progress tracking support
Route::post('/api/upload/image', [UploadController::class, 'uploadImage'])->name('upload.image');

// Live Stream Watch Pages
Route::get('/stream/{code}', [LiveStreamController::class, 'watchByCode'])->name('stream.watch.code');
Route::get('/watch/{username}', [LiveStreamController::class, 'watch'])->name('stream.watch');
Route::get('/channel/{username}', [ChannelController::class, 'show'])->name('channel.show');
Route::get('/channel/{username}/videos', [ChannelController::class, 'videos'])->name('channel.videos');
Route::get('/videos/{id}', [ChannelController::class, 'watchVod'])->name('vod.watch');

// Web session-aware Live Chat & Heartbeat APIs
Route::get('/api/streams/{id}/messages', [ChatController::class, 'messages'])->name('streams.messages');
Route::post('/api/streams/{id}/messages', [ChatController::class, 'sendMessage'])->name('streams.messages.send');
Route::delete('/api/messages/{id}', [ChatController::class, 'deleteMessage'])->name('messages.delete');
Route::post('/api/channels/{id}/moderate', [ChatController::class, 'moderateUser'])->name('channels.moderate');
Route::post('/api/streams/{id}/heartbeat', [LiveStreamController::class, 'heartbeat'])->name('streams.heartbeat');
Route::post('/api/streams/{id}/leave', [LiveStreamController::class, 'leave'])->name('streams.leave');

// Video ad analytics reported by the player (request, impression, completion, errors)
Route::post('/api/ads/event', [AdEventController::class, 'store'])->middleware('throttle:240,1')->name('ads.event');

/*
|--------------------------------------------------------------------------
| Authentication Routes
|--------------------------------------------------------------------------
*/
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register']);
});

// Verification link from the email. The signed URL is the proof of identity, so this works
// whether the visitor is logged out or logged in as a different account.
Route::get('/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])->name('verification.verify');

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    // Email verification
    Route::get('/email/verify', [AuthController::class, 'verificationNotice'])->name('verification.notice');
    Route::post('/email/verification-notification', [AuthController::class, 'resendVerification'])
        ->middleware('throttle:6,1')->name('verification.send');

    Route::get('/profile', [AuthController::class, 'showProfile'])->name('profile.edit');
    Route::put('/profile', [AuthController::class, 'updateProfile'])->name('profile.update');
    Route::put('/profile/password', [AuthController::class, 'changePassword'])->name('profile.password');

    // Follow / unfollow
    Route::post('/channel/{username}/follow', [ChannelController::class, 'follow'])->name('channel.follow');
});

/*
|--------------------------------------------------------------------------
| Streamer Dashboard Routes (Requires Auth)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth', 'verified'])->prefix('dashboard')->name('dashboard.')->group(function () {
    Route::get('/', [StreamerDashboardController::class, 'overview'])->name('overview');
    Route::get('/create-stream', [StreamerDashboardController::class, 'createStream'])->name('create-stream');
    Route::post('/create-stream', [StreamerDashboardController::class, 'storeStream'])->name('store-stream');
    Route::post('/stream/end', [StreamerDashboardController::class, 'endStream'])->name('stream.end');
    Route::get('/streams', [StreamerDashboardController::class, 'myStreams'])->name('streams');
    Route::get('/schedule', [StreamerDashboardController::class, 'schedule'])->name('schedule');
    Route::post('/schedule', [StreamerDashboardController::class, 'storeSchedule'])->name('schedule.store');
    Route::delete('/schedule/{id}', [StreamerDashboardController::class, 'deleteSchedule'])->name('schedule.delete');
    Route::post('/schedule-stream', [StreamerDashboardController::class, 'storeScheduledStream'])->name('schedule.stream.store');
    Route::post('/streams/{id}/start', [StreamerDashboardController::class, 'startScheduledStream'])->name('stream.start.scheduled');
    Route::put('/streams/{id}', [StreamerDashboardController::class, 'updateScheduledStream'])->name('stream.update.scheduled');
    Route::delete('/streams/{id}', [StreamerDashboardController::class, 'destroyScheduledStream'])->name('stream.destroy.scheduled');
    Route::get('/settings', [StreamerDashboardController::class, 'streamSettings'])->name('settings');
    Route::post('/reveal-key', [StreamerDashboardController::class, 'revealStreamKey'])->name('reveal-key');
    Route::post('/regenerate-key', [StreamerDashboardController::class, 'regenerateStreamKey'])->name('regenerate-key');
    Route::get('/recordings', [StreamerDashboardController::class, 'recordings'])->name('recordings');
    Route::put('/recordings/{id}', [StreamerDashboardController::class, 'updateRecording'])->name('recordings.update');
    Route::delete('/recordings/{id}', [StreamerDashboardController::class, 'deleteRecording'])->name('recordings.delete');
    Route::get('/followers', [StreamerDashboardController::class, 'followers'])->name('followers');
    Route::get('/chat', [StreamerDashboardController::class, 'chatSettings'])->name('chat');
    Route::post('/chat', [StreamerDashboardController::class, 'updateChatSettings'])->name('chat.update');
});

/*
|--------------------------------------------------------------------------
| Admin Panel Routes (Requires role: admin or super_admin)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth', 'role:admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', [AdminController::class, 'dashboard'])->name('dashboard');
    Route::get('/users', [AdminController::class, 'users'])->name('users');
    Route::put('/users/{id}', [AdminController::class, 'updateUser'])->name('users.update');
    Route::post('/users/{id}/suspend', [AdminController::class, 'toggleSuspendUser'])->name('users.suspend');
    Route::delete('/users/{id}', [AdminController::class, 'deleteUser'])->name('users.delete');
    Route::get('/streams', [AdminController::class, 'streams'])->name('streams');
    Route::post('/streams/{id}/stop', [AdminController::class, 'stopStream'])->name('streams.stop');
    Route::get('/categories', [AdminController::class, 'categories'])->name('categories');
    Route::post('/categories', [AdminController::class, 'storeCategory'])->name('categories.store');
    Route::put('/categories/{id}', [AdminController::class, 'updateCategory'])->name('categories.update');
    Route::delete('/categories/{id}', [AdminController::class, 'deleteCategory'])->name('categories.delete');
    Route::get('/recordings', [AdminController::class, 'recordings'])->name('recordings');
    Route::delete('/recordings/{id}', [AdminController::class, 'deleteRecording'])->name('recordings.delete');
    Route::get('/reports', [AdminController::class, 'reports'])->name('reports');
    Route::put('/reports/{id}', [AdminController::class, 'updateReport'])->name('reports.update');
    Route::get('/settings', [AdminController::class, 'settings'])->name('settings');
    Route::post('/settings', [AdminController::class, 'updateSettings'])->name('settings.update');
    Route::get('/ads', [AdminAdsController::class, 'index'])->name('ads');
    Route::post('/ads', [AdminAdsController::class, 'update'])->name('ads.update');
    Route::get('/infrastructure', [AdminController::class, 'infrastructure'])->name('infrastructure');
    Route::get('/infrastructure/metrics', [AdminController::class, 'mediamtxMetrics'])->name('infrastructure.metrics');
    Route::post('/infrastructure/kick', [AdminController::class, 'mediamtxKick'])->name('infrastructure.kick');
});
