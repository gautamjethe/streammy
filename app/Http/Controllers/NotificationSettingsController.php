<?php

namespace App\Http\Controllers;

use App\Models\Channel;
use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** Go-live alert preferences, browser push subscriptions and the per-channel bell. */
class NotificationSettingsController extends Controller
{
    public function updatePreferences(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'notify_live_email' => 'required|boolean',
            'notify_live_push' => 'required|boolean',
        ]);

        $request->user()->update($validated);

        return back()->with('success', 'Notification settings saved.');
    }

    /** Save the subscription the browser created with PushManager.subscribe(). */
    public function storePushSubscription(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string', 'max:500', 'url:https'],
            'keys.p256dh' => 'required|string|max:255',
            'keys.auth' => 'required|string|max:255',
            'contentEncoding' => 'nullable|in:aesgcm,aes128gcm',
        ]);

        // One row per browser. If another account used this browser before, it now belongs to this one.
        PushSubscription::updateOrCreate(
            ['endpoint_hash' => PushSubscription::hashEndpoint($validated['endpoint'])],
            [
                'user_id' => $request->user()->id,
                'endpoint' => $validated['endpoint'],
                'public_key' => $validated['keys']['p256dh'],
                'auth_token' => $validated['keys']['auth'],
                'content_encoding' => $validated['contentEncoding'] ?? 'aes128gcm',
            ]
        );

        return response()->json(['subscribed' => true]);
    }

    public function destroyPushSubscription(Request $request): JsonResponse
    {
        $validated = $request->validate(['endpoint' => 'required|string|max:500']);

        PushSubscription::where('user_id', $request->user()->id)
            ->where('endpoint_hash', PushSubscription::hashEndpoint($validated['endpoint']))
            ->delete();

        return response()->json(['subscribed' => false]);
    }

    /** Bell next to the Follow button: mute or unmute one channel's go-live alerts. */
    public function toggleChannelAlerts(Request $request, string $username): JsonResponse
    {
        $channel = Channel::where('slug', $username)->firstOrFail();
        $user = $request->user();

        $follow = $channel->followers()->where('user_id', $user->id)->first();
        if (! $follow) {
            return response()->json(['message' => 'Follow this channel to get go-live alerts.'], 422);
        }

        $enabled = ! $follow->pivot->notifications_enabled;
        $channel->followers()->updateExistingPivot($user->id, ['notifications_enabled' => $enabled]);

        return response()->json(['notifications_enabled' => $enabled]);
    }

    /** One-click link in every go-live email (signed URL, works without logging in). */
    public function unsubscribe(User $user): RedirectResponse
    {
        $user->update(['notify_live_email' => false]);

        return redirect()->route('home')->with('success', 'You will no longer get go-live emails. You can turn them back on in your profile.');
    }
}
