<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Something viewers can buy with channel points (set up by the streamer). */
class ChannelReward extends Model
{
    public const TYPE_CUSTOM = 'custom';
    public const TYPE_HIGHLIGHT = 'highlight_message';

    protected $fillable = [
        'channel_id', 'title', 'description', 'cost', 'type', 'requires_input',
        'input_prompt', 'cooldown_seconds', 'is_enabled', 'color',
    ];

    protected function casts(): array
    {
        return [
            'cost' => 'integer',
            'requires_input' => 'boolean',
            'cooldown_seconds' => 'integer',
            'is_enabled' => 'boolean',
        ];
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(RewardRedemption::class, 'reward_id');
    }
}
