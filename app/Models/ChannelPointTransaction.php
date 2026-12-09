<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Ledger row: every change to a viewer's channel points balance. */
class ChannelPointTransaction extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['channel_id', 'user_id', 'amount', 'type', 'description', 'reference_type', 'reference_id'];

    protected function casts(): array
    {
        return ['amount' => 'integer'];
    }

    public function reference(): MorphTo
    {
        return $this->morphTo();
    }
}
