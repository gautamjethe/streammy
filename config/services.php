<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'mediamtx' => [
        'host' => env('MEDIAMTX_HOST', 'stream.example.com'),
        'rtmp_port' => env('MEDIAMTX_RTMP_PORT', 1935),
        'hls_base_url' => env('MEDIAMTX_HLS_BASE_URL', 'https://stream.example.com'),
        'control_url' => env('MEDIAMTX_CONTROL_URL', 'http://127.0.0.1:9997'),
        'control_user' => env('MEDIAMTX_CONTROL_USER', null),
        'control_password' => env('MEDIAMTX_CONTROL_PASSWORD', null),
        'control_secret' => env('MEDIAMTX_CONTROL_SECRET', 'secret'),
        'webhook_secret' => env('MEDIAMTX_WEBHOOK_SECRET', null),
        'recording_disk' => env('RECORDING_DISK', 'local'),
        'recording_path' => env('RECORDING_PATH', '/var/lib/mediamtx/recordings'),
        // Timezone MediaMTX uses for the timestamp in recording file names (the VPS clock)
        'recording_timezone' => env('RECORDING_TIMEZONE', 'UTC'),
    ],

    // Browser push notifications (go-live alerts). Generate keys with: php artisan webpush:vapid
    'webpush' => [
        'public_key' => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
        'subject' => env('VAPID_SUBJECT', env('APP_URL', 'http://localhost')),
    ],

];
