<?php

namespace App\Http\Controllers;

use App\Events\ChatMessageDeleted;
use App\Events\ChatMessageSent;
use App\Events\ChatUserCleared;
use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChatBan;
use App\Models\ChatMessage;
use App\Models\Stream;
use App\Models\User;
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
            ->with('user:id,name,username,avatar_url')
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

        // Chat is read-only once the broadcast has ended
        if ($stream->hasEnded()) {
            return response()->json([
                'message' => 'This stream has ended. Chat is read-only.',
                'code' => 'stream_ended',
            ], 403);
        }

        // 1. Check if user is banned or timed out
        $activeBan = ChatBan::where('channel_id', $channel->id)
            ->where('user_id', $user->id)
            ->where(function ($q) {
                $q->whereNull('expires_at')
                  ->orWhere('expires_at', '>', now());
            })
            ->first();

        if ($activeBan) {
            $msg = $activeBan->expires_at
                ? "You are timed out until {$activeBan->expires_at->diffForHumans()}."
                : "You are banned from chatting in this channel.";
            return response()->json(['message' => $msg], 403);
        }

        // 2. Check Followers-only mode
        if ($channel->chat_followers_only && $channel->user_id !== $user->id && ! $user->isAdmin()) {
            if (! $channel->isFollowedBy($user)) {
                return response()->json(['message' => 'Chat is in followers-only mode.'], 403);
            }
        }

        // 3. Check Slow mode
        if ($channel->chat_slow_mode > 0 && $channel->user_id !== $user->id && ! $user->isAdmin()) {
            $lastMessage = ChatMessage::where('stream_id', $stream->id)
                ->where('user_id', $user->id)
                ->latest()
                ->first();

            if ($lastMessage && $lastMessage->created_at->diffInSeconds(now()) < $channel->chat_slow_mode) {
                $wait = $channel->chat_slow_mode - $lastMessage->created_at->diffInSeconds(now());
                return response()->json(['message' => "Slow mode is enabled. Wait {$wait}s."], 429);
            }
        }

        $validated = $request->validate([
            'message' => 'required|string|max:500',
        ]);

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
            'message' => strip_tags($validated['message']),
            'badge' => $badge,
        ]);

        $message->load('user:id,name,username,avatar_url');

        // Push to everyone watching (a Reverb outage must never break sending)
        rescue(fn () => broadcast(new ChatMessageSent($message)));

        return response()->json($message, 201);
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

        $message->update([
            'is_deleted' => true,
            'deleted_by_user_id' => $user->id,
        ]);

        AuditLog::log('chat_message_deleted', 'chat_message', $message->id, null, $user->id);

        rescue(fn () => broadcast(new ChatMessageDeleted((int) $message->stream_id, (int) $message->id)));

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

        $targetUserId = $validated['user_id'];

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
            rescue(fn () => broadcast(new ChatUserCleared((int) $sid, (int) $targetUserId)));
        }

        AuditLog::log('chat_user_moderated', 'user', $targetUserId, [
            'action' => $validated['action'],
            'channel_id' => $channel->id,
            'expires_at' => $expiresAt,
        ], $moderator->id);

        return response()->json([
            'message' => $validated['action'] === 'timeout'
                ? "User timed out for {$validated['duration_minutes']} minutes."
                : 'User permanently banned from chat.',
        ]);
    }
}
