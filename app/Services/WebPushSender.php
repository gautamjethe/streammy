<?php

namespace App\Services;

use App\Models\PushSubscription;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;

/**
 * Sends browser push notifications (Web Push protocol, VAPID).
 * Subscriptions the browser has revoked (404 / 410) are deleted.
 */
class WebPushSender
{
    public static function isConfigured(): bool
    {
        return (bool) (config('services.webpush.public_key') && config('services.webpush.private_key'));
    }

    /**
     * @param  Collection<int, PushSubscription>  $subscriptions
     * @param  array<string, mixed>  $payload  title, body, icon, url, tag
     * @return int number of notifications delivered
     */
    public function send(Collection $subscriptions, array $payload): int
    {
        if (! self::isConfigured() || $subscriptions->isEmpty()) {
            return 0;
        }

        $webPush = new WebPush([
            'VAPID' => [
                'subject' => config('services.webpush.subject'),
                'publicKey' => config('services.webpush.public_key'),
                'privateKey' => config('services.webpush.private_key'),
            ],
        ], ['TTL' => 3600, 'urgency' => 'high'], 10);

        $json = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        foreach ($subscriptions as $subscription) {
            $webPush->queueNotification(Subscription::create([
                'endpoint' => $subscription->endpoint,
                'publicKey' => $subscription->public_key,
                'authToken' => $subscription->auth_token,
                'contentEncoding' => $subscription->content_encoding ?: 'aes128gcm',
            ]), $json);
        }

        $delivered = 0;
        foreach ($webPush->flush() as $report) {
            if ($report->isSuccess()) {
                $delivered++;
                continue;
            }

            if ($report->isSubscriptionExpired()) {
                PushSubscription::where('endpoint_hash', PushSubscription::hashEndpoint($report->getEndpoint()))->delete();
            } else {
                Log::info('Web push failed: '.$report->getReason());
            }
        }

        return $delivered;
    }
}
