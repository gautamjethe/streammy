<?php

namespace App\Jobs;

use App\Models\Prediction;
use App\Services\StreamInteractions;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;

/** Stops taking bets when a prediction's window runs out. */
class LockPredictionJob implements ShouldQueue
{
    use Dispatchable, Queueable;

    public function __construct(public int $predictionId)
    {
    }

    public function handle(StreamInteractions $interactions): void
    {
        $prediction = Prediction::find($this->predictionId);
        if ($prediction) {
            $interactions->lockPredictionIfExpired($prediction);
        }
    }
}
