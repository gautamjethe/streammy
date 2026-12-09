<?php

use App\Jobs\GoLiveScheduledStreamJob;
use App\Models\AdEvent;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\StreamAnalytic;
use App\Services\StreamInteractions;
use App\Services\ViewerCounter;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/**
 * Scheduled queue job to activate scheduled streams whose time has passed
 */
Schedule::job(new GoLiveScheduledStreamJob)->everyMinute();

/**
 * Viewers who closed their browser without a goodbye (phones, crashes) stop sending heartbeats.
 * Recount live streams every minute so those sessions expire from the count and the
 * new number is pushed to everyone watching.
 */
Schedule::call(function () {
    Stream::where('is_live', true)
        ->orWhere('is_scheduled', true)
        ->each(function (Stream $stream) {
            $viewers = ViewerCounter::refresh($stream);

            // One analytics snapshot per minute while live: viewers + chat messages in that minute
            if ($stream->is_live) {
                StreamAnalytic::create([
                    'stream_id' => $stream->id,
                    'channel_id' => $stream->channel_id,
                    'viewers_count' => $viewers,
                    'chat_messages_count' => ChatMessage::where('stream_id', $stream->id)
                        ->where('created_at', '>', now()->subMinute())->count(),
                    'recorded_at' => now(),
                ]);
            }
        });
})->name('streams-refresh-viewers')->everyMinute()->withoutOverlapping();

/**
 * Safety net for polls and predictions whose timer job didn't run (queue worker down).
 */
Schedule::call(function () {
    $interactions = app(StreamInteractions::class);
    Stream::where('is_live', true)->each(fn (Stream $stream) => $interactions->closeExpired($stream));
})->name('stream-interactions-expire')->everyMinute()->withoutOverlapping();

/**
 * Ad analytics only need a rolling window (the admin report covers at most 90 days).
 */
Schedule::call(function () {
    AdEvent::where('created_at', '<', now()->subDays(120))->delete();
})->name('ad-events-prune')->daily();

/**
 * Notification centre keeps the last couple of months.
 */
Schedule::call(function () {
    \Illuminate\Notifications\DatabaseNotification::where('created_at', '<', now()->subDays(\App\Services\NotificationCentre::KEEP_DAYS))->delete();
})->name('notifications-prune')->daily();

Artisan::command('streams:activate-due', function () {
    $this->info('Scanning and activating due scheduled streams...');
    (new GoLiveScheduledStreamJob)->handle();
    $this->info('Scheduled streams activation completed.');
})->purpose('Activate all scheduled streams whose scheduled time has arrived');

