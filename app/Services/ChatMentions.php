<?php

namespace App\Services;

use App\Models\ChatBan;
use App\Models\ChatMessage;
use App\Models\User;
use App\Notifications\ChatMentioned;
use Illuminate\Support\Facades\Cache;

/**
 * Notifies people who were @mentioned in (or replied to by) a chat message.
 * Limits: a few names per message, never yourself, and one alert per sender -> person per stream
 * per minute, so nobody can flood someone's notification centre.
 */
class ChatMentions
{
    public const MAX_PER_MESSAGE = 5;

    public const COOLDOWN_SECONDS = 60;

    /** Usernames are letters, digits, "-" and "_" (3-30 characters). */
    public const PATTERN = '/(?<![\w@])@([A-Za-z0-9_-]{3,30})/';

    /** @return array<int, string> lowercase usernames in the order they appear */
    public static function usernames(string $text): array
    {
        preg_match_all(self::PATTERN, $text, $m);

        return array_slice(array_values(array_unique(array_map('strtolower', $m[1]))), 0, self::MAX_PER_MESSAGE);
    }

    public static function notify(ChatMessage $message): void
    {
        $sender = (int) $message->user_id;
        $notified = [];

        // Replying counts as a mention of the person you reply to
        $parentAuthor = $message->reply_to_id ? (int) ChatMessage::whereKey($message->reply_to_id)->value('user_id') : 0;
        if ($parentAuthor && $parentAuthor !== $sender && ($user = User::find($parentAuthor))) {
            self::send($user, $message, 'reply');
            $notified[] = $user->id;
        }

        $names = self::usernames($message->message);
        if ($names === []) {
            return;
        }

        $users = User::whereIn('username', $names)->get();
        foreach ($users as $user) {
            if ($user->id === $sender || in_array($user->id, $notified, true)) {
                continue;
            }
            self::send($user, $message, 'mention');
        }
    }

    private static function send(User $user, ChatMessage $message, string $kind): void
    {
        if ($user->is_banned ?? false) {
            return;
        }

        // A user the channel banned can't be pulled back in with mentions either
        $banned = ChatBan::where('channel_id', $message->channel_id)->where('user_id', $user->id)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->exists();
        if ($banned) {
            return;
        }

        $key = "chat-mention:{$message->stream_id}:{$message->user_id}:{$user->id}";
        if (! Cache::add($key, 1, self::COOLDOWN_SECONDS)) {
            return;
        }

        rescue(fn () => $user->notify(new ChatMentioned($message, $kind)), report: true);
    }
}
