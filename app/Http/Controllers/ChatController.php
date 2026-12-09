<?php

namespace App\Http\Controllers;

use App\Support\Realtime;
use App\Events\ChatMessageDeleted;
use App\Events\ChatMessageSent;
use App\Events\ChatUserCleared;
use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChatBan;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
use App\Services\ChatMentions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ChatController extends Controller
{
    /**
     * Get recent messages for a stream.
     */
    public function messages(int $streamId): JsonResponse
    {
        $stream = Stream::findOrFail($streamId);

        $messages = ChatMessage::where('stream_id', $streamId)
            ->where('is_deleted', false)
            ->with(['user:id,name,username,avatar_url', 'parent.user:id,username'])
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->reverse()   // newest 100, shown oldest -> newest
            ->values();

        return response()->json([
            'messages' => $messages,
            // Lets open chats switch to read-only as soon as the broadcast ends
            'stream_ended' => $stream->hasEnded(),
        ]);
    }

    /** A message and every reply to it (for the thread view in chat). */
    public function thread(int $messageId): JsonResponse
    {
        $root = ChatMessage::with('user:id,name,username,avatar_url')->findOrFail($messageId);
        // Opening a reply shows the whole conversation it belongs to
        if ($root->reply_to_id && ($parent = ChatMessage::with('user:id,name,username,avatar_url')->find($root->reply_to_id))) {
            $root = $parent;
        }

        $replies = ChatMessage::where('reply_to_id', $root->id)->where('is_deleted', false)
            ->with(['user:id,name,username,avatar_url', 'parent.user:id,username'])
            ->orderBy('id')->limit(100)->get();

        return response()->json([
            'root' => $root->is_deleted ? null : $root,
            'replies' => $replies,
        ]);
    }

    /**
     * Send a real-time chat message.
     */
    public function sendMessage(Request $request, int $streamId): JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if (! $user->hasVerifiedEmail()) {
            return response()->json(['message' => 'Please verify your email address to chat.'], 403);
        }

        $stream = Stream::with('channel')->findOrFail($streamId);
        $channel = $stream->channel;

        if ($blocked = self::chatBlockReason($user, $stream)) {
            return response()->json(array_filter(['message' => $blocked['message'], 'code' => $blocked['code'] ?? null]), $blocked['status']);
        }

        $validated = $request->validate([
            'message' => 'required|string|max:500',
            'reply_to_id' => 'nullable|integer',
        ]);

        // Replies must point at a visible message in this same stream
        $replyToId = null;
        if (! empty($validated['reply_to_id'])) {
            $replyToId = ChatMessage::where('stream_id', $stream->id)->where('is_deleted', false)
                ->whereKey($validated['reply_to_id'])->value('id');
            if (! $replyToId) {
                return response()->json(['message' => 'That message is no longer available to reply to.'], 422);
            }
        }

        // Determine user badge
        $badge = 'viewer';
        if ($channel->user_id === $user->id) {
            $badge = 'broadcaster';
        } elseif ($channel->isModeratedBy($user)) {
            $badge = 'moderator';
        }

        $message = ChatMessage::create([
            'stream_id' => $stream->id,
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'reply_to_id' => $replyToId,
            'message' => strip_tags($validated['message']),
            'badge' => $badge,
        ]);

        $message->load(['user:id,name,username,avatar_url', 'parent.user:id,username']);

        // @mentions and replies land in people's notification centre
        ChatMentions::notify($message);

        // Push to everyone watching (a Reverb outage must never break sending)
        Realtime::send(new ChatMessageSent($message));

        return response()->json($message, 201);
    }

    /**
     * Why this user can't post in this stream's chat right now (null = they can).
     * Shared by normal chat and the "highlight my message" channel points reward.
     *
     * @return array{message: string, status: int, code?: string}|null
     */
    public static function chatBlockReason(User $user, Stream $stream, bool $checkSlowMode = true): ?array
    {
        $channel = $stream->channel;

        // Chat is read-only once the broadcast has ended
        if ($stream->hasEnded()) {
            return ['message' => 'This stream has ended. Chat is read-only.', 'status' => 403, 'code' => 'stream_ended'];
        }

        // 1. Banned or timed out
        $activeBan = ChatBan::where('channel_id', $channel->id)
            ->where('user_id', $user->id)
            ->where(function ($q) {
                $q->whereNull('expires_at')
                  ->orWhere('expires_at', '>', now());
            })
            ->first();

        if ($activeBan) {
            return ['message' => $activeBan->expires_at
                ? "You are timed out until {$activeBan->expires_at->diffForHumans()}."
                : 'You are banned from chatting in this channel.', 'status' => 403];
        }

        $exempt = $channel->user_id === $user->id || $user->isAdmin() || $channel->isModeratedBy($user);

        // 2. Followers-only mode
        if ($channel->chat_followers_only && ! $exempt && ! $channel->isFollowedBy($user)) {
            return ['message' => 'Chat is in followers-only mode.', 'status' => 403];
        }

        // 3. Slow mode
        if ($checkSlowMode && $channel->chat_slow_mode > 0 && ! $exempt) {
            $lastMessage = ChatMessage::where('stream_id', $stream->id)
                ->where('user_id', $user->id)
                ->latest()
                ->first();

            if ($lastMessage && $lastMessage->created_at->diffInSeconds(now()) < $channel->chat_slow_mode) {
                $wait = (int) ceil($channel->chat_slow_mode - $lastMessage->created_at->diffInSeconds(now()));

                return ['message' => "Slow mode is enabled. Wait {$wait}s.", 'status' => 429];
            }
        }

        return null;
    }

    /**
     * Delete a chat message (Moderators and Broadcaster only).
     */
    public function deleteMessage(int $messageId): JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $message = ChatMessage::with('channel')->findOrFail($messageId);

        if (! $message->channel->isModeratedBy($user)) {
            return response()->json(['message' => 'Unauthorized moderation action.'], 403);
        }

        // Moderators can't remove the broadcaster's or another moderator's messages (their own are fine)
        if ($message->user_id !== $user->id && ! $this->outranks($user, (int) $message->user_id, $message->channel)) {
            return response()->json(['message' => 'You cannot delete messages from the broadcaster or other moderators.'], 403);
        }

        $message->update([
            'is_deleted' => true,
            'deleted_by_user_id' => $user->id,
        ]);

        AuditLog::log('chat_message_deleted', 'chat_message', $message->id, null, $user->id);

        Realtime::send(new ChatMessageDeleted((int) $message->stream_id, (int) $message->id));

        return response()->json(['success' => true]);
    }

    /**
     * Timeout or Ban user in chat.
     */
    public function moderateUser(Request $request, int $channelId): JsonResponse
    {
        $moderator = Auth::user();
        if (! $moderator) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $channel = Channel::findOrFail($channelId);
        if (! $channel->isModeratedBy($moderator)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validated = $request->validate([
            'user_id' => 'required|exists:users,id',
            'action' => 'required|in:timeout,ban,unban',
            'duration_minutes' => 'nullable|integer|min:1|max:43200',
            'reason' => 'nullable|string|max:255',
        ]);

        $targetUserId = (int) $validated['user_id'];

        if ($targetUserId === $moderator->id) {
            return response()->json(['message' => 'You cannot moderate yourself.'], 422);
        }
        if (! $this->outranks($moderator, $targetUserId, $channel)) {
            return response()->json(['message' => 'Moderators cannot time out or ban the broadcaster or other moderators.'], 403);
        }

        if ($validated['action'] === 'unban') {
            ChatBan::where('channel_id', $channel->id)
                ->where('user_id', $targetUserId)
                ->delete();
            return response()->json(['message' => 'User unbanned from chat.']);
        }

        $expiresAt = null;
        if ($validated['action'] === 'timeout') {
            $duration = $validated['duration_minutes'] ?? 10;
            $expiresAt = now()->addMinutes($duration);
        }

        ChatBan::updateOrCreate(
            [
                'channel_id' => $channel->id,
                'user_id' => $targetUserId,
            ],
            [
                'banned_by_user_id' => $moderator->id,
                'reason' => $validated['reason'] ?? 'Violating chat rules',
                'expires_at' => $expiresAt,
            ]
        );

        // Delete recent messages by this user in this channel
        ChatMessage::where('channel_id', $channel->id)
            ->where('user_id', $targetUserId)
            ->update([
                'is_deleted' => true,
                'deleted_by_user_id' => $moderator->id,
            ]);

        // Remove the user's messages from every open chat of this channel
        $streamIds = ChatMessage::where('channel_id', $channel->id)
            ->where('user_id', $targetUserId)
            ->distinct()
            ->pluck('stream_id');
        foreach ($streamIds as $sid) {
            Realtime::send(new ChatUserCleared((int) $sid, (int) $targetUserId));
        }

        AuditLog::log('chat_user_moderated', 'user', $targetUserId, [
            'action' => $validated['action'],
            'channel_id' => $channel->id,
            'expires_at' => $expiresAt,
        ], $moderator->id);

        return response()->json([
            'message' => $validated['action'] === 'timeout'
                ? 'User timed out for '.($validated['duration_minutes'] ?? 10).' minutes.'
                : 'User permanently banned from chat.',
        ]);
    }

    /**
     * Owner and platform admins can act on anyone except the owner; channel moderators only on regular viewers.
     */
    private function outranks(User $actor, int $targetUserId, Channel $channel): bool
    {
        if ($targetUserId === (int) $channel->user_id) {
            return $actor->id === (int) $channel->user_id || $actor->isAdmin();
        }

        if ($channel->isOwnedOrAdministeredBy($actor)) {
            return true;
        }

        $target = User::find($targetUserId);

        return $target && ! $target->isAdmin() && ! $channel->moderators()->where('user_id', $targetUserId)->exists();
    }
}
