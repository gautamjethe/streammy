<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/** The number of people watching a stream changed. */
class StreamViewersUpdated implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(
        public int $streamId,
        public int $currentViewers,
        public int $peakViewers,
    ) {
    }

    public function broadcastOn(): array
    {
        return [new Channel('stream.'.$this->streamId)];
    }

    public function broadcastAs(): string
    {
        return 'viewers.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'current_viewers' => $this->currentViewers,
            'peak_viewers' => $this->peakViewers,
        ];
    }
}
