<?php

namespace App\Notifications\Channels;

use App\Models\User;
use App\Services\WebPushSender;
use Illuminate\Notifications\Notification;

/** Laravel notification channel: delivers toWebPush() to every browser the user subscribed. */
class WebPushChannel
{
    public function __construct(private WebPushSender $sender)
    {
    }

    public function send(User $notifiable, Notification $notification): void
    {
        if (! method_exists($notification, 'toWebPush')) {
            return;
        }

        $this->sender->send($notifiable->pushSubscriptions()->get(), $notification->toWebPush($notifiable));
    }
}
