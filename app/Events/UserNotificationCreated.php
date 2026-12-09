<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/** A new entry in someone's notification centre: pushed to their open tabs so the bell updates at once. */
class UserNotificationCreated implements ShouldBroadcastNow
{
    use Dispatchable;

    /** @param array<string, mixed> $notification */
    public function __construct(public int $userId, public array $notification, public int $unreadCount)
    {
    }

    public function broadcastOn(): array
    {
        return [new PrivateChannel('App.Models.User.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'notification.created';
    }

    public function broadcastWith(): array
    {
        return ['notification' => $this->notification, 'unread_count' => $this->unreadCount];
    }
}
