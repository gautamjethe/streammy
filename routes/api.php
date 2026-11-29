<?php

use App\Http\Controllers\ChatController;
use App\Http\Controllers\LiveStreamController;
use App\Http\Controllers\MediaMtxController;
use App\Http\Controllers\SearchController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MediaMTX Webhooks (Internal Streaming Server VPS 2)
|--------------------------------------------------------------------------
*/
Route::post('/mediamtx/auth', [MediaMtxController::class, 'auth'])->name('api.mediamtx.auth');
Route::post('/mediamtx/recording-complete', [MediaMtxController::class, 'recordingComplete'])->name('api.mediamtx.recording-complete');

// Live Search Suggestions API
Route::get('/search/suggestions', [SearchController::class, 'suggestions'])->name('api.search.suggestions');
Route::get('/notifications', [SearchController::class, 'notifications'])->name('api.notifications');

/*
|--------------------------------------------------------------------------
| Stream & Chat Realtime APIs
|--------------------------------------------------------------------------
*/
Route::get('/streams/{id}/messages', [ChatController::class, 'messages'])->name('api.streams.messages');
Route::post('/streams/{id}/messages', [ChatController::class, 'sendMessage'])->name('api.streams.messages.send');
Route::delete('/messages/{id}', [ChatController::class, 'deleteMessage'])->name('api.messages.delete');
Route::post('/channels/{id}/moderate', [ChatController::class, 'moderateUser'])->name('api.channels.moderate');

// Viewer Heartbeat session tracking
Route::post('/streams/{id}/heartbeat', [LiveStreamController::class, 'heartbeat'])->name('api.streams.heartbeat');
