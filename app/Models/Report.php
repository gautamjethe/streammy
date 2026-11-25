<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Report extends Model
{
    use HasFactory;

    protected $fillable = [
        'reporter_user_id',
        'reported_user_id',
        'reported_channel_id',
        'reported_stream_id',
        'reason',
        'description',
        'status',
        'action_notes',
        'reviewed_by_user_id',
    ];

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_user_id');
    }

    public function reportedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_user_id');
    }

    public function reportedChannel(): BelongsTo
    {
        return $this->belongsTo(Channel::class, 'reported_channel_id');
    }

    public function reportedStream(): BelongsTo
    {
        return $this->belongsTo(Stream::class, 'reported_stream_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_user_id');
    }
}
