<?php

namespace App\Services;

use App\Events\StreamRoomEvent;
use App\Jobs\ClosePollJob;
use App\Jobs\LockPredictionJob;
use App\Models\Poll;
use App\Models\PollOption;
use App\Models\PollVote;
use App\Models\Prediction;
use App\Models\PredictionEntry;
use App\Models\PredictionOutcome;
use App\Models\Stream;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Live polls (free votes) and predictions (viewers bet channel points on an outcome).
 * Every change is pushed to the stream room as poll.updated / prediction.updated.
 */
class StreamInteractions
{
    /* ------------------------------------------------------------------ Polls */

    /** @param array<int, string> $options */
    public function createPoll(Stream $stream, User $creator, string $question, array $options, int $durationSeconds): Poll
    {
        $this->closeExpired($stream);

        if (! $stream->is_live) {
            $this->fail('poll', 'Polls can only run while you are live.');
        }
        if (Poll::where('stream_id', $stream->id)->where('status', 'active')->exists()) {
            $this->fail('poll', 'A poll is already running. End it before starting a new one.');
        }

        $poll = DB::transaction(function () use ($stream, $creator, $question, $options, $durationSeconds) {
            $poll = Poll::create([
                'stream_id' => $stream->id,
                'channel_id' => $stream->channel_id,
                'created_by_user_id' => $creator->id,
                'question' => $question,
                'duration_seconds' => $durationSeconds,
                'ends_at' => now()->addSeconds($durationSeconds),
            ]);
            foreach (array_values($options) as $i => $label) {
                $poll->options()->create(['label' => $label, 'position' => $i]);
            }

            return $poll;
        });

        ClosePollJob::dispatch($poll->id)->delay($poll->ends_at);
        $this->broadcastPoll($poll);

        return $poll;
    }

    public function vote(Poll $poll, User $user, int $optionId): Poll
    {
        $this->closePollIfExpired($poll);
        if (! $poll->isOpen()) {
            $this->fail('poll', 'This poll has ended.');
        }

        $option = PollOption::where('poll_id', $poll->id)->find($optionId);
        if (! $option) {
            $this->fail('option_id', 'That option is not part of this poll.');
        }

        try {
            DB::transaction(function () use ($poll, $user, $option) {
                PollVote::create(['poll_id' => $poll->id, 'poll_option_id' => $option->id, 'user_id' => $user->id]);
                PollOption::whereKey($option->id)->increment('votes_count');
            });
        } catch (UniqueConstraintViolationException) {
            $this->fail('poll', 'You already voted in this poll.');
        }

        $this->broadcastPoll($poll);

        return $poll;
    }

    public function endPoll(Poll $poll): Poll
    {
        $closed = Poll::whereKey($poll->id)->where('status', 'active')
            ->update(['status' => 'ended', 'ended_at' => now(), 'updated_at' => now()]);

        $poll->refresh();
        if ($closed) {
            $this->broadcastPoll($poll);
        }

        return $poll;
    }

    public function closePollIfExpired(Poll $poll): void
    {
        if ($poll->status === 'active' && $poll->ends_at->isPast()) {
            $this->endPoll($poll);
        }
    }

    /* ------------------------------------------------------------ Predictions */

    /** @param array<int, string> $outcomes */
    public function createPrediction(Stream $stream, User $creator, string $title, array $outcomes, int $windowSeconds): Prediction
    {
        $this->closeExpired($stream);
        $stream->loadMissing('channel');

        if (! $stream->is_live) {
            $this->fail('prediction', 'Predictions can only start while you are live.');
        }
        if (! $stream->channel->points_enabled) {
            $this->fail('prediction', 'Turn on channel points to run predictions.');
        }
        if (Prediction::where('stream_id', $stream->id)->whereIn('status', ['active', 'locked'])->exists()) {
            $this->fail('prediction', 'Finish the current prediction (pick a result or cancel it) before starting a new one.');
        }

        $prediction = DB::transaction(function () use ($stream, $creator, $title, $outcomes, $windowSeconds) {
            $prediction = Prediction::create([
                'stream_id' => $stream->id,
                'channel_id' => $stream->channel_id,
                'created_by_user_id' => $creator->id,
                'title' => $title,
                'window_seconds' => $windowSeconds,
                'locks_at' => now()->addSeconds($windowSeconds),
            ]);
            foreach (array_values($outcomes) as $i => $label) {
                $prediction->outcomes()->create(['label' => $label, 'position' => $i]);
            }

            return $prediction;
        });

        LockPredictionJob::dispatch($prediction->id)->delay($prediction->locks_at);
        $this->broadcastPrediction($prediction);

        return $prediction;
    }

    /** Spend points on an outcome. Viewers can add more points later, but only to the same outcome. */
    public function bet(Prediction $prediction, User $user, int $outcomeId, int $points): PredictionEntry
    {
        $this->lockPredictionIfExpired($prediction);
        if (! $prediction->isTakingBets()) {
            $this->fail('prediction', 'Predictions are closed.');
        }
        if ($prediction->channel->user_id === $user->id) {
            $this->fail('prediction', 'You cannot bet on your own prediction.');
        }

        $outcome = PredictionOutcome::where('prediction_id', $prediction->id)->find($outcomeId);
        if (! $outcome) {
            $this->fail('outcome_id', 'That outcome is not part of this prediction.');
        }

        $entry = DB::transaction(function () use ($prediction, $user, $outcome, $points) {
            // Serialise bets on this prediction so the status check and the payout pool stay consistent
            $locked = Prediction::whereKey($prediction->id)->lockForUpdate()->first();
            if ($locked->status !== 'active' || $locked->locks_at->isPast()) {
                $this->fail('prediction', 'Predictions are closed.');
            }

            $entry = PredictionEntry::where('prediction_id', $prediction->id)->where('user_id', $user->id)->first();
            if ($entry && $entry->prediction_outcome_id !== $outcome->id) {
                $this->fail('outcome_id', 'You already backed the other outcome.');
            }

            try {
                ChannelPoints::debit($prediction->channel_id, $user->id, $points, 'prediction_bet', 'Prediction: '.$prediction->title, $prediction);
            } catch (\App\Exceptions\InsufficientPointsException $e) {
                $this->fail('points', $e->getMessage());
            }

            if ($entry) {
                $entry->increment('points', $points);
            } else {
                $entry = PredictionEntry::create([
                    'prediction_id' => $prediction->id,
                    'prediction_outcome_id' => $outcome->id,
                    'user_id' => $user->id,
                    'points' => $points,
                ]);
                PredictionOutcome::whereKey($outcome->id)->increment('users_count');
            }
            PredictionOutcome::whereKey($outcome->id)->increment('total_points', $points);

            return $entry->fresh();
        });

        $this->broadcastPrediction($prediction);

        return $entry;
    }

    public function lockPrediction(Prediction $prediction): Prediction
    {
        $changed = Prediction::whereKey($prediction->id)->where('status', 'active')
            ->update(['status' => 'locked', 'updated_at' => now()]);

        $prediction->refresh();
        if ($changed) {
            $this->broadcastPrediction($prediction);
        }

        return $prediction;
    }

    public function lockPredictionIfExpired(Prediction $prediction): void
    {
        if ($prediction->status === 'active' && $prediction->locks_at->isPast()) {
            $this->lockPrediction($prediction);
        }
    }

    /**
     * Pay out: each winner gets their points back plus a share of the losing side's points,
     * in proportion to what they bet (rounded down). If nobody backed the winner, the points are lost.
     */
    public function resolvePrediction(Prediction $prediction, int $winningOutcomeId): Prediction
    {
        DB::transaction(function () use ($prediction, $winningOutcomeId) {
            $locked = Prediction::whereKey($prediction->id)->lockForUpdate()->first();
            if (! in_array($locked->status, ['active', 'locked'], true)) {
                $this->fail('prediction', 'This prediction is already finished.');
            }

            $outcomes = PredictionOutcome::where('prediction_id', $locked->id)->get();
            $winner = $outcomes->firstWhere('id', $winningOutcomeId);
            if (! $winner) {
                $this->fail('outcome_id', 'That outcome is not part of this prediction.');
            }

            $winnerPool = (int) $winner->total_points;
            $loserPool = (int) $outcomes->sum('total_points') - $winnerPool;

            if ($winnerPool > 0) {
                PredictionEntry::where('prediction_id', $locked->id)
                    ->where('prediction_outcome_id', $winner->id)
                    ->lazyById()
                    ->each(function (PredictionEntry $entry) use ($locked, $winnerPool, $loserPool) {
                        $payout = $entry->points + intdiv($entry->points * $loserPool, $winnerPool);
                        $entry->update(['payout' => $payout]);
                        ChannelPoints::credit($locked->channel_id, $entry->user_id, $payout, 'prediction_payout', 'Won prediction: '.$locked->title, $locked);
                    });
            }

            $locked->update(['status' => 'resolved', 'winning_outcome_id' => $winner->id, 'resolved_at' => now()]);
        });

        $prediction->refresh();
        $this->broadcastPrediction($prediction);

        return $prediction;
    }

    /** Call it off: every viewer gets all their points back. */
    public function cancelPrediction(Prediction $prediction): Prediction
    {
        DB::transaction(function () use ($prediction) {
            $locked = Prediction::whereKey($prediction->id)->lockForUpdate()->first();
            if (! in_array($locked->status, ['active', 'locked'], true)) {
                $this->fail('prediction', 'This prediction is already finished.');
            }

            PredictionEntry::where('prediction_id', $locked->id)->lazyById()->each(function (PredictionEntry $entry) use ($locked) {
                ChannelPoints::credit($locked->channel_id, $entry->user_id, $entry->points, 'prediction_refund', 'Prediction cancelled: '.$locked->title, $locked);
            });

            $locked->update(['status' => 'cancelled', 'resolved_at' => now()]);
        });

        $prediction->refresh();
        $this->broadcastPrediction($prediction);

        return $prediction;
    }

    /* ---------------------------------------------------------------- Shared */

    /** Close polls and lock predictions whose time ran out (also done by delayed jobs). */
    public function closeExpired(Stream $stream): void
    {
        Poll::where('stream_id', $stream->id)->where('status', 'active')->where('ends_at', '<=', now())
            ->get()->each(fn (Poll $poll) => $this->endPoll($poll));

        Prediction::where('stream_id', $stream->id)->where('status', 'active')->where('locks_at', '<=', now())
            ->get()->each(fn (Prediction $p) => $this->lockPrediction($p));
    }

    /** The broadcast ended: end its poll and stop taking bets (the streamer can still pick the result). */
    public function onStreamEnded(Stream $stream): void
    {
        Poll::where('stream_id', $stream->id)->where('status', 'active')->get()->each(fn (Poll $poll) => $this->endPoll($poll));
        Prediction::where('stream_id', $stream->id)->where('status', 'active')->get()->each(fn (Prediction $p) => $this->lockPrediction($p));
    }

    /** The poll shown in the room: the running one, or the last one if it ended under a minute ago. */
    public function currentPoll(Stream $stream): ?Poll
    {
        return Poll::with('options')->where('stream_id', $stream->id)
            ->where(fn ($q) => $q->where('status', 'active')->orWhere('ended_at', '>', now()->subMinute()))
            ->latest('id')->first();
    }

    /** The prediction shown in the room: running/locked, or resolved/cancelled in the last 2 minutes. */
    public function currentPrediction(Stream $stream): ?Prediction
    {
        return Prediction::with('outcomes')->where('stream_id', $stream->id)
            ->where(fn ($q) => $q->whereIn('status', ['active', 'locked'])->orWhere('resolved_at', '>', now()->subMinutes(2)))
            ->latest('id')->first();
    }

    /** @return array<string, mixed> */
    public static function pollPayload(Poll $poll): array
    {
        $poll->loadMissing('options');
        $options = $poll->options->map(fn (PollOption $o) => ['id' => $o->id, 'label' => $o->label, 'votes' => (int) $o->votes_count]);

        return [
            'id' => $poll->id,
            'question' => $poll->question,
            'status' => $poll->status,
            'ends_at' => $poll->ends_at->toIso8601String(),
            'options' => $options->values(),
            'total_votes' => $options->sum('votes'),
        ];
    }

    /** @return array<string, mixed> */
    public static function predictionPayload(Prediction $prediction): array
    {
        $prediction->loadMissing('outcomes');
        $outcomes = $prediction->outcomes->map(fn (PredictionOutcome $o) => [
            'id' => $o->id,
            'label' => $o->label,
            'total_points' => (int) $o->total_points,
            'users_count' => (int) $o->users_count,
        ]);

        return [
            'id' => $prediction->id,
            'title' => $prediction->title,
            'status' => $prediction->status,
            'locks_at' => $prediction->locks_at->toIso8601String(),
            'winning_outcome_id' => $prediction->winning_outcome_id,
            'outcomes' => $outcomes->values(),
            'total_points' => $outcomes->sum('total_points'),
        ];
    }

    private function broadcastPoll(Poll $poll): void
    {
        $poll->unsetRelation('options');
        StreamRoomEvent::send($poll->stream_id, 'poll.updated', ['poll' => self::pollPayload($poll)]);
    }

    private function broadcastPrediction(Prediction $prediction): void
    {
        $prediction->unsetRelation('outcomes');
        StreamRoomEvent::send($prediction->stream_id, 'prediction.updated', ['prediction' => self::predictionPayload($prediction)]);
    }

    /** @return never */
    private function fail(string $field, string $message): void
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
