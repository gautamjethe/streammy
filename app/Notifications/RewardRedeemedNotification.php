<?php

namespace App\Notifications;

use App\Models\RewardRedemption;
use Illuminate\Notifications\Notification;

/**
 * Channel points redemption news. "redeemed" goes to the streamer (a new request in their queue);
 * "fulfilled" / "rejected" go to the viewer who redeemed it.
 */
class RewardRedeemedNotification extends Notification
{
    public function __construct(public RewardRedemption $redemption, public string $event)
    {
    }

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        $r = $this->redemption->loadMissing('user:id,username,avatar_url', 'channel:id,name,slug,avatar_url,points_name');
        $points = $r->channel?->points_name ?? 'points';

        return match ($this->event) {
            'redeemed' => [
                'kind' => 'redemption',
                'title' => ($r->user?->username ?? 'A viewer')." redeemed {$r->reward_title}",
                'body' => $r->user_input ?: number_format($r->cost)." {$points}",
                'avatar' => $r->user?->avatar_url,
                'link' => '/dashboard/channel-points',
            ],
            'fulfilled' => [
                'kind' => 'redemption',
                'title' => "{$r->channel?->name} completed your reward: {$r->reward_title}",
                'body' => 'Thanks for redeeming!',
                'avatar' => $r->channel?->avatar_url,
                'link' => '/channel/'.$r->channel?->slug,
            ],
            default => [
                'kind' => 'redemption',
                'title' => "{$r->channel?->name} declined your reward: {$r->reward_title}",
                'body' => number_format($r->cost)." {$points} were refunded.",
                'avatar' => $r->channel?->avatar_url,
                'link' => '/channel/'.$r->channel?->slug,
            ],
        };
    }
}
