<?php

namespace App\Events;

use App\Support\Realtime;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Something happened in a stream's room that everyone watching (and the OBS overlay) should see now:
 * poll.updated, prediction.updated, reward.redeemed. Sent on the same public channel as chat.
 */
class StreamRoomEvent implements ShouldBroadcastNow
{
    use Dispatchable;

    /** @param array<string, mixed> $payload */
    public function __construct(
        public int $streamId,
        public string $name,
        public array $payload,
    ) {
    }

    public function broadcastOn(): array
    {
        return [new Channel('stream.'.$this->streamId)];
    }

    public function broadcastAs(): string
    {
        return $this->name;
    }

    public function broadcastWith(): array
    {
        return $this->payload;
    }

    /** Broadcast without ever failing the request (a Reverb outage must not break voting or betting). */
    public static function send(int $streamId, string $name, array $payload): void
    {
        Realtime::send(new self($streamId, $name, $payload), report: false);
    }
}
