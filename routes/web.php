<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BrowseController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ChannelController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LiveStreamController;
use App\Http\Controllers\StreamerDashboardController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/
Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/browse', [BrowseController::class, 'index'])->name('browse');
Route::get('/categories', [CategoryController::class, 'index'])->name('categories.index');
Route::get('/category/{slug}', [CategoryController::class, 'show'])->name('categories.show');

// Live Stream Watch Page (Twitch-style viewer experience)
Route::get('/watch/{username}', [LiveStreamController::class, 'watch'])->name('stream.watch');
Route::get('/channel/{username}', [ChannelController::class, 'show'])->name('channel.show');
Route::get('/channel/{username}/videos', [ChannelController::class, 'videos'])->name('channel.videos');
Route::get('/videos/{id}', [ChannelController::class, 'watchVod'])->name('vod.watch');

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

Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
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
Route::middleware(['auth'])->prefix('dashboard')->name('dashboard.')->group(function () {
    Route::get('/', [StreamerDashboardController::class, 'overview'])->name('overview');
    Route::get('/create-stream', [StreamerDashboardController::class, 'createStream'])->name('create-stream');
    Route::post('/create-stream', [StreamerDashboardController::class, 'storeStream'])->name('store-stream');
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
    Route::get('/infrastructure', [AdminController::class, 'infrastructure'])->name('infrastructure');
});
