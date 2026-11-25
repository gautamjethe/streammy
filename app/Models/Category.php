<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'thumbnail_url',
        'is_featured',
        'is_visible',
        'live_channels_count',
        'total_viewers',
    ];

    protected function casts(): array
    {
        return [
            'is_featured' => 'boolean',
            'is_visible' => 'boolean',
            'live_channels_count' => 'integer',
            'total_viewers' => 'integer',
        ];
    }

    public function streams(): HasMany
    {
        return $this->hasMany(Stream::class);
    }

    public function activeStreams(): HasMany
    {
        return $this->hasMany(Stream::class)->where('is_live', true);
    }
}
