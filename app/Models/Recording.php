<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Recording extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'unique_id',
        'stream_id',
        'channel_id',
        'title',
        'description',
        'thumbnail_url',
        'video_url',
        'recorded_path',
        'duration_seconds',
        'file_size_bytes',
        'status',
        'visibility',
        'views_count',
        'finalized_at',
        'started_at',
    ];

    protected static function booted(): void
    {
        static::creating(function (Recording $recording) {
            if (empty($recording->unique_id)) {
                $recording->unique_id = Str::lower(Str::random(8));
            }
        });
    }

    public function getUniqueIdAttribute(?string $value): string
    {
        if (empty($value)) {
            $generated = Str::lower(Str::random(8));
            $this->attributes['unique_id'] = $generated;
            if ($this->exists) {
                $this->newQuery()->where('id', $this->id)->update(['unique_id' => $generated]);
            }
            return $generated;
        }

        return $value;
    }

    protected function casts(): array
    {
        return [
            'duration_seconds' => 'integer',
            'file_size_bytes' => 'integer',
            'views_count' => 'integer',
            'finalized_at' => 'datetime',
            'started_at' => 'datetime',
        ];
    }

    public function stream(): BelongsTo
    {
        return $this->belongsTo(Stream::class);
    }

    public function channel(): BelongsTo
    {
        return $this->belongsTo(Channel::class);
    }

    public function getFormattedDurationAttribute(): string
    {
        $hours = floor($this->duration_seconds / 3600);
        $minutes = floor(($this->duration_seconds % 3600) / 60);
        $seconds = $this->duration_seconds % 60;

        if ($hours > 0) {
            return sprintf('%02d:%02d:%02d', $hours, $minutes, $seconds);
        }

        return sprintf('%02d:%02d', $minutes, $seconds);
    }

    public function getFormattedFileSizeAttribute(): string
    {
        $bytes = $this->file_size_bytes;
        if ($bytes >= 1073741824) {
            return number_format($bytes / 1073741824, 2) . ' GB';
        }
        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2) . ' MB';
        }
        return number_format($bytes / 1024, 2) . ' KB';
    }
}
