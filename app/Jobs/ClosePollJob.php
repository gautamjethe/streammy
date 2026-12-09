<?php

namespace App\Jobs;

use App\Models\Poll;
use App\Services\StreamInteractions;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;

/** Ends a poll when its timer runs out. */
class ClosePollJob implements ShouldQueue
{
    use Dispatchable, Queueable;

    public function __construct(public int $pollId)
    {
    }

    public function handle(StreamInteractions $interactions): void
    {
        $poll = Poll::find($this->pollId);
        if ($poll) {
            $interactions->closePollIfExpired($poll);
        }
    }
}
