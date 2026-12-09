<?php

namespace App\Http\Controllers;

use App\Models\Channel;
use App\Models\ChannelEmote;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Services\OverlayAlerts;
use App\Services\StreamInteractions;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;
use Inertia\Response;

/**
 * OBS browser sources. The URL contains a secret token, so only the streamer has it.
 *  - /overlay/{token}        alerts: polls, predictions, reward redemptions, new followers
 *  - /overlay/{token}/goal   follower goal bar
 *  - /overlay/{token}/chat   chat box
 */
class OverlayController extends Controller
{
    public function show(string $token): Response
    {
        return $this->page($token, 'Overlay');
    }

    public function goal(string $token): Response
    {
        return $this->page($token, 'OverlayGoal');
    }

    public function chat(string $token): Response
    {
        return $this->page($token, 'OverlayChat');
    }

    public function state(string $token, StreamInteractions $interactions): JsonResponse
    {
        $channel = $this->channel($token);
        $stream = $this->liveStream($channel);

        $base = [
            'stream_id' => $stream?->id,
            'goal' => OverlayAlerts::goal($channel),
            'alerts' => OverlayAlerts::recentAlerts($channel),
            'poll' => null,
            'prediction' => null,
        ];
        if (! $stream) {
            return response()->json($base);
        }

        $interactions->closeExpired($stream);
        $poll = $interactions->currentPoll($stream);
        $prediction = $interactions->currentPrediction($stream);

        return response()->json([
            ...$base,
            'poll' => $poll ? StreamInteractions::pollPayload($poll) : null,
            'prediction' => $prediction ? StreamInteractions::predictionPayload($prediction) : null,
        ]);
    }

    /** Latest chat of the live stream, for the chat box overlay. */
    public function chatState(string $token): JsonResponse
    {
        $channel = $this->channel($token);
        $stream = $this->liveStream($channel);

        $messages = $stream ? ChatMessage::where('stream_id', $stream->id)->where('is_deleted', false)
            ->with(['user:id,name,username,avatar_url', 'parent.user:id,username'])
            ->orderByDesc('id')->limit(30)->get()->reverse()->values() : [];

        return response()->json([
            'stream_id' => $stream?->id,
            'messages' => $messages,
            'emotes' => ChannelEmote::forChannel($channel->id),
        ]);
    }

    private function page(string $token, string $component): Response
    {
        $channel = $this->channel($token);

        return Inertia::render($component, [
            'token' => $token,
            'pointsName' => $channel->points_name,
            // The URL holds a secret: keep it out of search engines
            'meta' => ['title' => 'Stream overlay', 'noindex' => true],
        ]);
    }

    private function channel(string $token): Channel
    {
        return Channel::where('overlay_token', $token)->firstOrFail();
    }

    private function liveStream(Channel $channel): ?Stream
    {
        return Stream::where('channel_id', $channel->id)->where('is_live', true)->latest('started_at')->first();
    }
}
