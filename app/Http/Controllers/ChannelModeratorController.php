<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Channel;
use App\Models\ChatBan;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Streamers choose viewers who can moderate their chat (delete messages, time out and ban viewers).
 * Only the channel owner or a platform admin can add or remove moderators.
 */
class ChannelModeratorController extends Controller
{
    public function store(Request $request, int $channelId): JsonResponse|RedirectResponse
    {
        $channel = Channel::findOrFail($channelId);
        if (! $channel->isOwnedOrAdministeredBy($request->user())) {
            return $this->fail($request, 'Only the channel owner can add moderators.', 403);
        }

        $request->validate([
            'username' => 'required_without:user_id|nullable|string|max:60',
            'user_id' => 'required_without:username|nullable|integer',
        ]);

        $target = $request->filled('user_id')
            ? User::find($request->integer('user_id'))
            : User::where('username', ltrim(strtolower(trim($request->input('username'))), '@'))->first();

        if (! $target) {
            return $this->fail($request, 'No user with that username.', 422);
        }
        if ($target->id === $channel->user_id) {
            return $this->fail($request, 'You are already the broadcaster of this channel.', 422);
        }
        if ($target->is_banned) {
            return $this->fail($request, 'That account is banned from the platform.', 422);
        }

        $channel->moderators()->syncWithoutDetaching([$target->id]);
        // A banned viewer who becomes a moderator would otherwise be unable to chat
        ChatBan::where('channel_id', $channel->id)->where('user_id', $target->id)->delete();

        AuditLog::log('channel_moderator_added', 'channel', $channel->id, ['user_id' => $target->id], $request->user()->id);

        $message = "@{$target->username} is now a moderator.";

        return $request->expectsJson()
            ? response()->json(['message' => $message, 'moderator' => $target->only(['id', 'name', 'username', 'avatar_url'])])
            : back()->with('success', $message);
    }

    public function destroy(Request $request, int $channelId, int $userId): JsonResponse|RedirectResponse
    {
        $channel = Channel::findOrFail($channelId);
        if (! $channel->isOwnedOrAdministeredBy($request->user())) {
            return $this->fail($request, 'Only the channel owner can remove moderators.', 403);
        }

        $channel->moderators()->detach($userId);

        AuditLog::log('channel_moderator_removed', 'channel', $channel->id, ['user_id' => $userId], $request->user()->id);

        return $request->expectsJson()
            ? response()->json(['message' => 'Moderator removed.'])
            : back()->with('success', 'Moderator removed.');
    }

    private function fail(Request $request, string $message, int $status): JsonResponse|RedirectResponse
    {
        return $request->expectsJson()
            ? response()->json(['message' => $message], $status)
            : back()->with('error', $message)->withErrors(['username' => $message]);
    }
}
