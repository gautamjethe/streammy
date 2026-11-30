<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/** A moderator removed one message. */
class ChatMessageDeleted implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(public int $streamId, public int $messageId)
    {
    }

    public function broadcastOn(): array
    {
        return [new Channel('stream.'.$this->streamId)];
    }

    public function broadcastAs(): string
    {
        return 'message.deleted';
    }

    public function broadcastWith(): array
    {
        return ['id' => $this->messageId];
    }
}
