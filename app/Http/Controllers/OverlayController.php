<?php

namespace App\Http\Controllers;

use App\Models\Channel;
use App\Models\Stream;
use App\Services\StreamInteractions;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;
use Inertia\Response;

/**
 * OBS browser source that shows the running poll / prediction on the stream itself.
 * The URL contains a secret token, so only the streamer has it.
 */
class OverlayController extends Controller
{
    public function show(string $token): Response
    {
        $channel = Channel::where('overlay_token', $token)->firstOrFail();

        return Inertia::render('Overlay', [
            'token' => $token,
            'pointsName' => $channel->points_name,
            // The URL holds a secret: keep it out of search engines
            'meta' => ['title' => 'Stream overlay', 'noindex' => true],
        ]);
    }

    public function state(string $token, StreamInteractions $interactions): JsonResponse
    {
        $channel = Channel::where('overlay_token', $token)->firstOrFail();

        $stream = Stream::where('channel_id', $channel->id)->where('is_live', true)->latest('started_at')->first();
        if (! $stream) {
            return response()->json(['stream_id' => null, 'poll' => null, 'prediction' => null]);
        }

        $interactions->closeExpired($stream);
        $poll = $interactions->currentPoll($stream);
        $prediction = $interactions->currentPrediction($stream);

        return response()->json([
            'stream_id' => $stream->id,
            'poll' => $poll ? StreamInteractions::pollPayload($poll) : null,
            'prediction' => $prediction ? StreamInteractions::predictionPayload($prediction) : null,
        ]);
    }
}
