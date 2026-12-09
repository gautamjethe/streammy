<?php

namespace App\Jobs;

use App\Models\Stream;
use App\Models\User;
use App\Notifications\ChannelWentLive;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Notification;

/**
 * Sends go-live alerts to a channel's followers. Runs once per broadcast: the stream is "claimed"
 * by setting live_notified_at, so OBS reconnects, retries and duplicate dispatches send nothing.
 */
class NotifyFollowersOfLiveStream implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    /** A channel that restarts its stream within this window does not alert followers again. */
    public const COOLDOWN_MINUTES = 15;

    public function __construct(public int $streamId)
    {
    }

    public function handle(): void
    {
        $stream = Stream::with('channel')->find($this->streamId);
        if (! $stream || ! $stream->is_live || ! $stream->channel || $stream->visibility !== 'public') {
            return;
        }

        $recentlyAlerted = Stream::where('channel_id', $stream->channel_id)
            ->where('id', '!=', $stream->id)
            ->where('live_notified_at', '>', now()->subMinutes(self::COOLDOWN_MINUTES))
            ->exists();

        // Atomic claim: only one worker can flip live_notified_at from null
        $claimed = Stream::whereKey($stream->id)->whereNull('live_notified_at')->update(['live_notified_at' => now()]);
        if (! $claimed || $recentlyAlerted) {
            return;
        }

        $stream->channel->followers()
            ->wherePivot('notifications_enabled', true)
            ->where('users.is_banned', false)
            ->where('users.is_suspended', false)
            ->where(fn ($q) => $q->where('users.notify_live_email', true)->orWhere('users.notify_live_push', true))
            ->select('users.*')
            ->chunkById(500, function ($followers) use ($stream) {
                Notification::send($followers, new ChannelWentLive($stream));
            }, 'users.id', 'id');
    }
}
