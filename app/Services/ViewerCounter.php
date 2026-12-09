<?php

namespace App\Services;

use App\Support\Realtime;
use App\Events\StreamViewersUpdated;
use App\Models\Stream;
use App\Models\ViewerSession;

/**
 * Keeps a stream's concurrent viewer count in sync with its active viewer sessions
 * and pushes the new number to everyone watching whenever it changes.
 */
class ViewerCounter
{
    /** Recount active viewer sessions (heartbeat window not yet expired) and broadcast if the number changed. */
    public static function refresh(Stream $stream): int
    {
        $active = ViewerSession::where('stream_id', $stream->id)
            ->where('expires_at', '>', now())
            ->count();

        $changed = $active !== (int) $stream->current_viewers;

        $update = ['current_viewers' => $active];
        // Viewers waiting for a scheduled stream don't count towards the live peak
        if ($stream->is_live && $active > $stream->peak_viewers) {
            $update['peak_viewers'] = $active;
        }
        $stream->update($update);

        if ($changed) {
            // A WebSocket outage must never break the request that triggered the recount
            Realtime::send(new StreamViewersUpdated(
                $stream->id,
                $active,
                (int) $stream->peak_viewers,
            ));
        }

        return $active;
    }
}
