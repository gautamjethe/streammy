<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        if ($user) {
            $user->loadMissing('channel');
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
            ],
            'appName' => config('app.name', 'StreamVerse'),
            // Public VAPID key for browser push (go-live alerts); null = push not set up on this server
            'webPushPublicKey' => config('services.webpush.public_key') ?: null,
            // WebSocket (Laravel Reverb) settings for live chat / viewer count; null = HTTP polling only
            'reverb' => config('broadcasting.default') === 'reverb' && config('broadcasting.connections.reverb.key')
                ? [
                    'key' => config('broadcasting.connections.reverb.key'),
                    'host' => config('broadcasting.connections.reverb.client.host'),
                    'port' => config('broadcasting.connections.reverb.client.port'),
                    'scheme' => config('broadcasting.connections.reverb.client.scheme'),
                ]
                : null,
            'streamingConfig' => [
                'rtmpHost' => config('services.mediamtx.host', env('MEDIAMTX_HOST', 'stream.example.com')),
                'rtmpPort' => (int) config('services.mediamtx.rtmp_port', env('MEDIAMTX_RTMP_PORT', 1935)),
                'hlsBaseUrl' => config('services.mediamtx.hls_base_url', env('MEDIAMTX_HLS_BASE_URL', 'https://stream.example.com')),
            ],
        ];
    }
}
