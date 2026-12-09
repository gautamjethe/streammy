<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\ChannelEmote;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Streamer dashboard: upload and remove the channel's custom chat emotes. */
class EmoteController extends Controller
{
    public function index(Request $request): Response
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');

        return Inertia::render('Dashboard/Emotes', [
            'emotes' => ChannelEmote::forChannel($channel->id),
            'maxEmotes' => ChannelEmote::MAX_PER_CHANNEL,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');

        $data = $request->validate([
            'code' => [
                'required', 'string', 'regex:'.ChannelEmote::CODE_PATTERN,
                Rule::unique('channel_emotes', 'code')->where('channel_id', $channel->id),
            ],
            // Small square-ish images; 28px in chat, 56px on high-density screens
            'image' => 'required|file|mimes:png,gif,webp|max:1024|dimensions:min_width=28,min_height=28,max_width=512,max_height=512',
        ], [
            'code.regex' => 'Use 2-32 letters and numbers only (no spaces or symbols).',
            'code.unique' => 'You already have an emote with that code.',
            'image.mimes' => 'Upload a PNG, GIF or WebP image (transparent backgrounds look best).',
            'image.dimensions' => 'The image must be between 28×28 and 512×512 pixels.',
        ]);

        if ($channel->emotes()->count() >= ChannelEmote::MAX_PER_CHANNEL) {
            return back()->with('error', 'You can have up to '.ChannelEmote::MAX_PER_CHANNEL.' emotes. Remove one first.');
        }

        $file = $request->file('image');
        $path = $file->storeAs('emotes/'.$channel->id, Str::random(20).'.'.$file->extension(), 'public');

        $emote = $channel->emotes()->create(['code' => $data['code'], 'image_path' => $path]);
        AuditLog::log('emote_created', 'channel_emote', $emote->id, ['code' => $emote->code], $request->user()->id);

        return back()->with('success', "Emote {$emote->code} added. Viewers can type it in your chat.");
    }

    public function destroy(Request $request, int $id): RedirectResponse
    {
        $channel = $request->user()->channel ?? abort(404, 'Set up your channel first.');
        $emote = $channel->emotes()->findOrFail($id);

        Storage::disk('public')->delete($emote->image_path);
        $emote->delete();
        AuditLog::log('emote_deleted', 'channel_emote', $id, ['code' => $emote->code], $request->user()->id);

        return back()->with('success', "Emote {$emote->code} removed.");
    }
}
