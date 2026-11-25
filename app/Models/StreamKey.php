<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class StreamKey extends Model
{
    use HasFactory;

    protected $fillable = [
        'channel_id',
        'key_hash',
        'masked_key',
        'is_active',
        'last_used_at',
    ];

    protected $hidden = [
        'key_hash',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'last_used_at' => 'datetime',
        ];
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    /**
     * Generate a new secure stream key and return the raw key ONCE for display.
     */
    public static function generateForChannel(Channel $channel): string
    {
        $rawKey = 'live_' . Str::random(32);
        $keyHash = Hash::make($rawKey);
        $masked = 'live_sk_••••••••••••' . substr($rawKey, -4);

        self::updateOrCreate(
            ['channel_id' => $channel->id],
            [
                'key_hash' => $keyHash,
                'masked_key' => $masked,
                'is_active' => true,
            ]
        );

        return $rawKey;
    }

    public function verifyKey(string $plainKey): bool
    {
        return $this->is_active && Hash::check($plainKey, $this->key_hash);
    }
}
