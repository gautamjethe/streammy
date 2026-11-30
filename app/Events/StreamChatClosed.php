<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/** The broadcast ended: chat becomes read-only for everyone who is watching. */
class StreamChatClosed implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(public int $streamId)
    {
    }

    public function broadcastOn(): array
    {
        return [new Channel('stream.'.$this->streamId)];
    }

    public function broadcastAs(): string
    {
        return 'chat.closed';
    }
}
