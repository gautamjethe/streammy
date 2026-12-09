<?php

namespace App\Support;

use Throwable;

/**
 * Broadcast without ever failing the request: a Reverb outage must not break chat, voting or following.
 *
 * Note: `rescue(fn () => broadcast($event))` does NOT protect anything. broadcast() returns a
 * PendingBroadcast that only sends when it is destroyed, which happens after rescue() has returned.
 * Here the PendingBroadcast is destroyed at the end of the statement, inside the try block.
 */
class Realtime
{
    public static function send(object $event, bool $report = true): void
    {
        try {
            broadcast($event);
        } catch (Throwable $e) {
            if ($report) {
                report($e);
            }
        }
    }
}
