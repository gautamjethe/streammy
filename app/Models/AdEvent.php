<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AdEvent extends Model
{
    public const UPDATED_AT = null;

    /** Events the player is allowed to report. */
    public const EVENTS = [
        'request',        // VAST tag requested
        'impression',     // ad started playing
        'first_quartile',
        'midpoint',
        'third_quartile',
        'complete',       // played to the end
        'skip',
        'click',
        'error',          // no fill, timeout, bad creative, playback failure...
    ];

    public const PLACEMENTS = ['preroll', 'midroll'];

    protected $fillable = [
        'stream_id',
        'user_id',
        'event',
        'placement',
        'error_code',
        'message',
    ];

    public function stream(): BelongsTo
    {
        return $this->belongsTo(Stream::class);
    }
}
