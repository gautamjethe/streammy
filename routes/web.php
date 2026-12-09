<?php

use App\Http\Controllers\AdEventController;
use App\Http\Controllers\AdminAdsController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BrowseController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ChannelController;
use App\Http\Controllers\ChannelModeratorController;
use App\Http\Controllers\ChannelPointsDashboardController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\EmoteController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LeaderboardController;
use App\Http\Controllers\LiveStreamController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\NotificationSettingsController;
use App\Http\Controllers\OverlayController;
use App\Http\Controllers\OverlayDashboardController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\StreamAnalyticsController;
use App\Http\Controllers\StreamerDashboardController;
use App\Http\Controllers\StreamHealthController;
use App\Http\Controllers\StreamInteractionController;
use App\Http\Controllers\TwoFactorController;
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
Route::get('/api/notifications', [NotificationController::class, 'index'])->name('notifications.index');
Route::middleware('auth')->group(function () {
    Route::post('/api/notifications/mark-all-read', [NotificationController::class, 'markAllRead'])->name('notifications.markAllRead');
    Route::post('/api/notifications/{id}/read', [NotificationController::class, 'markRead'])->name('notifications.markRead');
    Route::delete('/api/notifications', [NotificationController::class, 'destroyAll'])->name('notifications.destroyAll');
});

// Image upload with progress tracking support
Route::post('/api/upload/image', [UploadController::class, 'uploadImage'])->name('upload.image');

// Live Stream Watch Pages
Route::get('/stream/{code}', [LiveStreamController::class, 'watchByCode'])->name('stream.watch.code');
Route::get('/watch/{username}', [LiveStreamController::class, 'watch'])->name('stream.watch');
Route::get('/channel/{username}', [ChannelController::class, 'show'])->name('channel.show');
// Embeddable player for streamers' own websites (iframe)
Route::get('/embed/{username}', [LiveStreamController::class, 'embed'])->name('stream.embed');
Route::get('/channel/{username}/videos', [ChannelController::class, 'videos'])->name('channel.videos');
Route::get('/videos/{id}', [ChannelController::class, 'watchVod'])->name('vod.watch');
Route::get('/api/videos/{id}/chat', [ChannelController::class, 'chatReplay'])->middleware('throttle:120,1')->name('vod.chat');

// OBS browser-source overlay (polls & predictions on stream). The token in the URL is the secret.
Route::get('/overlay/{token}', [OverlayController::class, 'show'])->name('overlay.show');
Route::get('/overlay/{token}/state', [OverlayController::class, 'state'])->middleware('throttle:60,1')->name('overlay.state');
Route::get('/overlay/{token}/goal', [OverlayController::class, 'goal'])->name('overlay.goal');
Route::get('/overlay/{token}/chat', [OverlayController::class, 'chat'])->name('overlay.chat');
Route::get('/overlay/{token}/chat/messages', [OverlayController::class, 'chatState'])->middleware('throttle:60,1')->name('overlay.chat.messages');

// Polls, predictions and channel points on the watch page
Route::get('/api/streams/{id}/interactions', [StreamInteractionController::class, 'state'])->name('streams.interactions');
Route::get('/api/streams/{id}/leaderboards', [LeaderboardController::class, 'show'])->middleware('throttle:60,1')->name('streams.leaderboards');
Route::middleware(['auth', 'verified', 'throttle:60,1'])->group(function () {
    Route::post('/api/streams/{id}/polls', [StreamInteractionController::class, 'storePoll'])->name('polls.store');
    Route::post('/api/polls/{id}/vote', [StreamInteractionController::class, 'vote'])->name('polls.vote');
    Route::post('/api/polls/{id}/end', [StreamInteractionController::class, 'endPoll'])->name('polls.end');
    Route::post('/api/streams/{id}/predictions', [StreamInteractionController::class, 'storePrediction'])->name('predictions.store');
    Route::post('/api/predictions/{id}/bet', [StreamInteractionController::class, 'bet'])->name('predictions.bet');
    Route::post('/api/predictions/{id}/lock', [StreamInteractionController::class, 'lockPrediction'])->name('predictions.lock');
    Route::post('/api/predictions/{id}/resolve', [StreamInteractionController::class, 'resolvePrediction'])->name('predictions.resolve');
    Route::post('/api/predictions/{id}/cancel', [StreamInteractionController::class, 'cancelPrediction'])->name('predictions.cancel');
    Route::post('/api/rewards/{id}/redeem', [StreamInteractionController::class, 'redeem'])->name('rewards.redeem');

    // Channel moderators (owner / admin only), from the chat or the dashboard
    Route::post('/api/channels/{id}/moderators', [ChannelModeratorController::class, 'store'])->name('channels.moderators.store');
    Route::delete('/api/channels/{id}/moderators/{userId}', [ChannelModeratorController::class, 'destroy'])->name('channels.moderators.destroy');
});

// One-click "stop go-live emails" link (signed, works without logging in)
Route::get('/notifications/unsubscribe/{user}', [NotificationSettingsController::class, 'unsubscribe'])
    ->middleware('signed')->name('notifications.unsubscribe');

// Web session-aware Live Chat & Heartbeat APIs
Route::get('/api/streams/{id}/messages', [ChatController::class, 'messages'])->name('streams.messages');
Route::post('/api/streams/{id}/messages', [ChatController::class, 'sendMessage'])->name('streams.messages.send');
Route::delete('/api/messages/{id}', [ChatController::class, 'deleteMessage'])->name('messages.delete');
Route::get('/api/messages/{id}/thread', [ChatController::class, 'thread'])->middleware('throttle:60,1')->name('messages.thread');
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
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    // Login step 2 for accounts with two-factor authentication
    Route::get('/two-factor-challenge', [TwoFactorController::class, 'showChallenge'])->name('two-factor.challenge');
    Route::post('/two-factor-challenge', [TwoFactorController::class, 'verifyChallenge'])->middleware('throttle:5,1');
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

    // Follow / unfollow, and the go-live bell for a followed channel
    Route::post('/channel/{username}/follow', [ChannelController::class, 'follow'])->name('channel.follow');
    Route::post('/channel/{username}/notifications', [NotificationSettingsController::class, 'toggleChannelAlerts'])->name('channel.notifications');

    // Go-live alert preferences and browser push subscriptions
    Route::put('/profile/notifications', [NotificationSettingsController::class, 'updatePreferences'])->name('profile.notifications');
    Route::post('/api/push-subscriptions', [NotificationSettingsController::class, 'storePushSubscription'])->name('push.subscribe');
    Route::delete('/api/push-subscriptions', [NotificationSettingsController::class, 'destroyPushSubscription'])->name('push.unsubscribe');

    // Two-factor authentication (authenticator app + recovery codes)
    Route::middleware('throttle:10,1')->group(function () {
        Route::post('/profile/two-factor', [TwoFactorController::class, 'enable'])->name('two-factor.enable');
        Route::post('/profile/two-factor/confirm', [TwoFactorController::class, 'confirm'])->name('two-factor.confirm');
        Route::post('/profile/two-factor/recovery-codes', [TwoFactorController::class, 'regenerateRecoveryCodes'])->name('two-factor.recovery-codes');
        Route::delete('/profile/two-factor', [TwoFactorController::class, 'disable'])->name('two-factor.disable');
    });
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
    Route::post('/reveal-key', [StreamerDashboardController::class, 'revealStreamKey'])->middleware('throttle:10,1')->name('reveal-key');
    Route::post('/regenerate-key', [StreamerDashboardController::class, 'regenerateStreamKey'])->middleware('throttle:10,1')->name('regenerate-key');
    Route::get('/stream-health', [StreamHealthController::class, 'show'])->middleware('throttle:30,1')->name('stream-health');
    Route::get('/analytics', [StreamAnalyticsController::class, 'index'])->name('analytics');
    Route::get('/analytics/{streamId}', [StreamAnalyticsController::class, 'show'])->name('analytics.show');
    Route::get('/channel-points', [ChannelPointsDashboardController::class, 'index'])->name('channel-points');
    Route::put('/channel-points/settings', [ChannelPointsDashboardController::class, 'updateSettings'])->name('channel-points.settings');
    Route::post('/channel-points/rewards', [ChannelPointsDashboardController::class, 'storeReward'])->name('channel-points.rewards.store');
    Route::put('/channel-points/rewards/{id}', [ChannelPointsDashboardController::class, 'updateReward'])->name('channel-points.rewards.update');
    Route::delete('/channel-points/rewards/{id}', [ChannelPointsDashboardController::class, 'destroyReward'])->name('channel-points.rewards.destroy');
    Route::post('/channel-points/redemptions/{id}/fulfil', [ChannelPointsDashboardController::class, 'fulfil'])->name('channel-points.redemptions.fulfil');
    Route::post('/channel-points/redemptions/{id}/reject', [ChannelPointsDashboardController::class, 'reject'])->name('channel-points.redemptions.reject');
    Route::post('/channel-points/overlay/reset', [ChannelPointsDashboardController::class, 'resetOverlayToken'])->name('channel-points.overlay.reset');
    Route::get('/emotes', [EmoteController::class, 'index'])->name('emotes');
    Route::post('/emotes', [EmoteController::class, 'store'])->name('emotes.store');
    Route::delete('/emotes/{id}', [EmoteController::class, 'destroy'])->name('emotes.destroy');
    Route::get('/overlays', [OverlayDashboardController::class, 'index'])->name('overlays');
    Route::put('/overlays/goal', [OverlayDashboardController::class, 'updateGoal'])->name('overlays.goal');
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
Route::middleware(['auth', 'role:admin', 'admin.two-factor'])->prefix('admin')->name('admin.')->group(function () {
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
