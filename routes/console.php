<?php

use App\Jobs\GoLiveScheduledStreamJob;
use App\Models\AdEvent;
use App\Models\Stream;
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
        ->each(fn (Stream $stream) => ViewerCounter::refresh($stream));
})->name('streams-refresh-viewers')->everyMinute()->withoutOverlapping();

/**
 * Ad analytics only need a rolling window (the admin report covers at most 90 days).
 */
Schedule::call(function () {
    AdEvent::where('created_at', '<', now()->subDays(120))->delete();
})->name('ad-events-prune')->daily();

Artisan::command('streams:activate-due', function () {
    $this->info('Scanning and activating due scheduled streams...');
    (new GoLiveScheduledStreamJob)->handle();
    $this->info('Scheduled streams activation completed.');
})->purpose('Activate all scheduled streams whose scheduled time has arrived');

