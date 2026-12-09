<?php

namespace App\Notifications;

use App\Models\ChatMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/** Someone @mentioned you or replied to your message in a stream's chat (notification centre only). */
class ChatMentioned extends Notification
{
    public function __construct(public ChatMessage $message, public string $kind)
    {
    }

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        $this->message->loadMissing('user:id,username,avatar_url', 'stream:id,unique_id', 'channel:id,name');
        $who = $this->message->user?->username ?? 'Someone';
        $where = $this->message->channel?->name ?? 'chat';

        return [
            'kind' => $this->kind, // mention | reply
            'title' => $this->kind === 'reply' ? "{$who} replied to you in {$where}'s chat" : "{$who} mentioned you in {$where}'s chat",
            'body' => Str::limit($this->message->message, 140),
            'avatar' => $this->message->user?->avatar_url,
            'link' => '/stream/'.($this->message->stream?->unique_id ?: $this->message->stream_id),
            'message_id' => $this->message->id,
        ];
    }
}
