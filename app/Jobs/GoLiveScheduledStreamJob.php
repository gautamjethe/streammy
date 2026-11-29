<?php

namespace App\Jobs;

use App\Models\AuditLog;
use App\Models\Stream;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class GoLiveScheduledStreamJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public ?int $streamId;

    /**
     * Create a new job instance.
     * If $streamId is provided, activate that stream if due.
     * If $streamId is null, scan and activate all due scheduled streams.
     */
    public function __construct(?int $streamId = null)
    {
        $this->streamId = $streamId;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        if ($this->streamId) {
            $stream = Stream::with('channel')->find($this->streamId);
            if ($stream && $stream->is_scheduled && ! $stream->is_live) {
                // If scheduled_for has passed (with a 5 second grace window)
                if (! $stream->scheduled_for || now()->greaterThanOrEqualTo($stream->scheduled_for->subSeconds(5))) {
                    $this->activateStream($stream);
                }
            }
            return;
        }

        // Handle all due scheduled streams across the platform
        $dueStreams = Stream::with('channel')
            ->where('is_scheduled', true)
            ->where('is_live', false)
            ->whereNotNull('scheduled_for')
            ->where('scheduled_for', '<=', now())
            ->get();

        foreach ($dueStreams as $dueStream) {
            $this->activateStream($dueStream);
        }
    }

    /**
     * Transition scheduled stream into LIVE broadcast mode
     */
    public function activateStream(Stream $stream): void
    {
        $channel = $stream->channel;
        if (! $channel) {
            return;
        }

        // Finalize other live streams for this channel
        Stream::where('channel_id', $channel->id)
            ->where('is_live', true)
            ->where('id', '!=', $stream->id)
            ->update([
                'is_live' => false,
                'ended_at' => now(),
                'current_viewers' => 0,
            ]);

        $stream->update([
            'is_live' => true,
            'is_scheduled' => false,
            'started_at' => now(),
            'current_viewers' => max(1, $stream->current_viewers),
        ]);

        $channel->update([
            'is_live' => true,
            'title' => $stream->title,
            'current_stream_id' => $stream->id,
        ]);

        AuditLog::log('scheduled_stream_auto_started', 'stream', $stream->id, [
            'scheduled_for' => $stream->scheduled_for,
            'started_at' => now(),
            'trigger' => 'queue_worker',
        ], $channel->user_id);

        Log::info("GoLiveScheduledStreamJob: Scheduled stream ID {$stream->id} ('{$stream->title}') automatically went LIVE for channel '{$channel->slug}'.");
    }
}
