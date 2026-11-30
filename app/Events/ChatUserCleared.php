<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/** All messages from one user were removed (timeout / ban). */
class ChatUserCleared implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(public int $streamId, public int $userId)
    {
    }

    public function broadcastOn(): array
    {
        return [new Channel('stream.'.$this->streamId)];
    }

    public function broadcastAs(): string
    {
        return 'user.cleared';
    }

    public function broadcastWith(): array
    {
        return ['user_id' => $this->userId];
    }
}
