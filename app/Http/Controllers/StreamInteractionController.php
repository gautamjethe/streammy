<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use App\Events\ChatMessageSent;
use App\Events\StreamRoomEvent;
use App\Exceptions\InsufficientPointsException;
use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChannelReward;
use App\Models\ChatMessage;
use App\Models\Poll;
use App\Models\PollVote;
use App\Models\Prediction;
use App\Models\PredictionEntry;
use App\Models\RewardRedemption;
use App\Models\Stream;
use App\Models\User;
use App\Notifications\RewardRedeemedNotification;
use App\Services\ChannelPoints;
use App\Services\StreamInteractions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Viewer-facing polls, predictions and channel point rewards on the watch page,
 * and the controls the broadcaster and their moderators use to run them.
 */
class StreamInteractionController extends Controller
{
    public function __construct(private StreamInteractions $interactions)
    {
    }

    /** Everything the watch page widget needs: current poll/prediction, the viewer's points and rewards. */
    public function state(Request $request, int $streamId): JsonResponse
    {
        $stream = Stream::with('channel')->findOrFail($streamId);
        $user = $request->user();
        $channel = $stream->channel;

        $this->interactions->closeExpired($stream);

        $poll = $this->interactions->currentPoll($stream);
        $prediction = $this->interactions->currentPrediction($stream);

        return response()->json([
            'poll' => $poll ? StreamInteractions::pollPayload($poll) : null,
            'my_vote' => $poll && $user
                ? PollVote::where('poll_id', $poll->id)->where('user_id', $user->id)->value('poll_option_id')
                : null,
            'prediction' => $prediction ? StreamInteractions::predictionPayload($prediction) : null,
            'my_entry' => $prediction && $user
                ? PredictionEntry::where('prediction_id', $prediction->id)->where('user_id', $user->id)
                    ->first(['prediction_outcome_id', 'points', 'payout'])
                : null,
            'points' => [
                'enabled' => (bool) $channel->points_enabled,
                'name' => $channel->points_name,
                'balance' => ChannelPoints::balance($channel, $user),
            ],
            'rewards' => $channel->points_enabled
                ? $channel->rewards()->where('is_enabled', true)->orderBy('cost')
                    ->get(['id', 'title', 'description', 'cost', 'type', 'requires_input', 'input_prompt', 'cooldown_seconds', 'color'])
                : [],
            'can_manage' => $channel->isModeratedBy($user),
        ]);
    }

    /* ------------------------------------------------------------------ Polls */

    public function storePoll(Request $request, int $streamId): JsonResponse
    {
        $stream = $this->manageableStream($request, $streamId);

        $validated = $request->validate([
            'question' => 'required|string|max:120',
            'options' => 'required|array|min:2|max:5',
            'options.*' => 'required|string|max:60|distinct',
            'duration_seconds' => 'required|integer|min:15|max:1800',
        ]);

        $poll = $this->interactions->createPoll(
            $stream,
            $request->user(),
            strip_tags($validated['question']),
            array_map(fn ($o) => strip_tags(trim($o)), $validated['options']),
            $validated['duration_seconds'],
        );

        AuditLog::log('poll_started', 'poll', $poll->id, ['stream_id' => $stream->id], $request->user()->id);

        return response()->json(['poll' => StreamInteractions::pollPayload($poll)], 201);
    }

    public function vote(Request $request, int $pollId): JsonResponse
    {
        $poll = Poll::findOrFail($pollId);
        $validated = $request->validate(['option_id' => 'required|integer']);

        $this->ensureNotBanned($request->user(), $poll->channel_id);
        $poll = $this->interactions->vote($poll, $request->user(), $validated['option_id']);

        return response()->json(['poll' => StreamInteractions::pollPayload($poll->fresh()), 'my_vote' => $validated['option_id']]);
    }

    public function endPoll(Request $request, int $pollId): JsonResponse
    {
        $poll = Poll::findOrFail($pollId);
        $this->manageableStream($request, $poll->stream_id);

        return response()->json(['poll' => StreamInteractions::pollPayload($this->interactions->endPoll($poll))]);
    }

    /* ------------------------------------------------------------ Predictions */

    public function storePrediction(Request $request, int $streamId): JsonResponse
    {
        $stream = $this->manageableStream($request, $streamId);

        $validated = $request->validate([
            'title' => 'required|string|max:120',
            'outcomes' => 'required|array|min:2|max:4',
            'outcomes.*' => 'required|string|max:60|distinct',
            'window_seconds' => 'required|integer|min:30|max:1800',
        ]);

        $prediction = $this->interactions->createPrediction(
            $stream,
            $request->user(),
            strip_tags($validated['title']),
            array_map(fn ($o) => strip_tags(trim($o)), $validated['outcomes']),
            $validated['window_seconds'],
        );

        AuditLog::log('prediction_started', 'prediction', $prediction->id, ['stream_id' => $stream->id], $request->user()->id);

        return response()->json(['prediction' => StreamInteractions::predictionPayload($prediction)], 201);
    }

    public function bet(Request $request, int $predictionId): JsonResponse
    {
        $prediction = Prediction::with('channel')->findOrFail($predictionId);
        $validated = $request->validate([
            'outcome_id' => 'required|integer',
            'points' => 'required|integer|min:1|max:1000000',
        ]);

        $this->ensureNotBanned($request->user(), $prediction->channel_id);
        $entry = $this->interactions->bet($prediction, $request->user(), $validated['outcome_id'], $validated['points']);

        return response()->json([
            'prediction' => StreamInteractions::predictionPayload($prediction->fresh()),
            'my_entry' => $entry->only(['prediction_outcome_id', 'points', 'payout']),
            'balance' => ChannelPoints::balance($prediction->channel, $request->user()),
        ]);
    }

    public function lockPrediction(Request $request, int $predictionId): JsonResponse
    {
        $prediction = Prediction::findOrFail($predictionId);
        $this->manageableStream($request, $prediction->stream_id);

        return response()->json(['prediction' => StreamInteractions::predictionPayload($this->interactions->lockPrediction($prediction))]);
    }

    public function resolvePrediction(Request $request, int $predictionId): JsonResponse
    {
        $prediction = Prediction::findOrFail($predictionId);
        $this->manageableStream($request, $prediction->stream_id, allowEnded: true);
        $validated = $request->validate(['outcome_id' => 'required|integer']);

        $prediction = $this->interactions->resolvePrediction($prediction, $validated['outcome_id']);
        AuditLog::log('prediction_resolved', 'prediction', $prediction->id, ['winning_outcome_id' => $validated['outcome_id']], $request->user()->id);

        return response()->json(['prediction' => StreamInteractions::predictionPayload($prediction)]);
    }

    public function cancelPrediction(Request $request, int $predictionId): JsonResponse
    {
        $prediction = Prediction::findOrFail($predictionId);
        $this->manageableStream($request, $prediction->stream_id, allowEnded: true);

        $prediction = $this->interactions->cancelPrediction($prediction);
        AuditLog::log('prediction_cancelled', 'prediction', $prediction->id, null, $request->user()->id);

        return response()->json(['prediction' => StreamInteractions::predictionPayload($prediction)]);
    }

    /* ---------------------------------------------------------------- Rewards */

    public function redeem(Request $request, int $rewardId): JsonResponse
    {
        $user = $request->user();
        $reward = ChannelReward::with('channel')->findOrFail($rewardId);
        $channel = $reward->channel;

        $validated = $request->validate([
            'stream_id' => 'required|integer',
            'input' => 'nullable|string|max:300',
        ]);

        $stream = Stream::with('channel')->where('channel_id', $channel->id)->findOrFail($validated['stream_id']);
        $input = trim(strip_tags((string) ($validated['input'] ?? '')));
        $isHighlight = $reward->type === ChannelReward::TYPE_HIGHLIGHT;

        if (! $reward->is_enabled || ! $channel->points_enabled) {
            $this->fail('reward', 'This reward is not available right now.');
        }
        if (! $stream->is_live) {
            $this->fail('reward', 'Rewards can only be redeemed while the channel is live.');
        }
        if ($channel->user_id === $user->id) {
            $this->fail('reward', 'You cannot redeem rewards on your own channel.');
        }
        if (($isHighlight || $reward->requires_input) && $input === '') {
            $this->fail('input', $isHighlight ? 'Type the message you want highlighted.' : 'This reward needs a message.');
        }
        if ($isHighlight && ($blocked = ChatController::chatBlockReason($user, $stream, checkSlowMode: false))) {
            $this->fail('reward', $blocked['message']);
        }
        $this->ensureNotBanned($user, $channel->id);

        if ($reward->cooldown_seconds > 0) {
            $last = RewardRedemption::where('reward_id', $reward->id)->latest('id')->value('created_at');
            $readyAt = $last?->copy()->addSeconds($reward->cooldown_seconds);
            if ($readyAt && $readyAt->isFuture()) {
                $this->fail('reward', 'This reward is on cooldown. Try again in '.(int) ceil(now()->diffInSeconds($readyAt)).'s.');
            }
        }

        try {
            [$redemption, $message] = DB::transaction(function () use ($reward, $channel, $stream, $user, $input, $isHighlight) {
                $redemption = RewardRedemption::create([
                    'reward_id' => $reward->id,
                    'channel_id' => $channel->id,
                    'stream_id' => $stream->id,
                    'user_id' => $user->id,
                    'reward_title' => $reward->title,
                    'cost' => $reward->cost,
                    'user_input' => $input !== '' ? $input : null,
                    'status' => $isHighlight ? 'fulfilled' : 'pending',
                    'resolved_at' => $isHighlight ? now() : null,
                ]);

                ChannelPoints::debit($channel->id, $user->id, $reward->cost, 'redemption', 'Redeemed: '.$reward->title, $redemption);

                $message = $isHighlight ? ChatMessage::create([
                    'stream_id' => $stream->id,
                    'channel_id' => $channel->id,
                    'user_id' => $user->id,
                    'message' => $input,
                    'badge' => $channel->isModeratedBy($user) ? 'moderator' : 'viewer',
                    'is_highlighted' => true,
                ]) : null;

                return [$redemption, $message];
            });
        } catch (InsufficientPointsException $e) {
            $this->fail('points', "You need {$e->needed} {$channel->points_name} for this (you have {$e->balance}).");
        }

        if ($message) {
            $message->load('user:id,name,username,avatar_url');
            Realtime::send(new ChatMessageSent($message), report: false);
        } else {
            StreamRoomEvent::send($stream->id, 'reward.redeemed', [
                'user' => $user->username,
                'reward' => $reward->title,
                'input' => $redemption->user_input,
                'color' => $reward->color,
            ]);

            // New request in the streamer's queue
            if ($channel->user) {
                rescue(fn () => $channel->user->notify(new RewardRedeemedNotification($redemption, 'redeemed')), report: true);
            }
        }

        return response()->json([
            'redemption' => $redemption->only(['id', 'reward_title', 'cost', 'status']),
            'message' => $message,
            'balance' => ChannelPoints::balance($channel, $user),
        ], 201);
    }

    /* ---------------------------------------------------------------- Helpers */

    /** Stream the user may run polls/predictions on (owner, platform admin or channel moderator). */
    private function manageableStream(Request $request, int $streamId, bool $allowEnded = false): Stream
    {
        $stream = Stream::with('channel')->findOrFail($streamId);

        abort_unless($stream->channel->isModeratedBy($request->user()), 403, 'Only the broadcaster and moderators can do this.');
        abort_if(! $allowEnded && $stream->hasEnded(), 422, 'This stream has ended.');

        return $stream;
    }

    private function ensureNotBanned(User $user, int $channelId): void
    {
        $banned = \App\Models\ChatBan::where('channel_id', $channelId)->where('user_id', $user->id)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->exists();

        if ($banned) {
            $this->fail('reward', 'You are banned or timed out in this channel.');
        }
    }

    /** @return never */
    private function fail(string $field, string $message): void
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
