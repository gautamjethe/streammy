<?php

use App\Jobs\GoLiveScheduledStreamJob;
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

Artisan::command('streams:activate-due', function () {
    $this->info('Scanning and activating due scheduled streams...');
    (new GoLiveScheduledStreamJob)->handle();
    $this->info('Scheduled streams activation completed.');
})->purpose('Activate all scheduled streams whose scheduled time has arrived');

