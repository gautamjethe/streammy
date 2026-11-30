<?php

namespace App\Http\Controllers;

use App\Models\AdEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class AdEventController extends Controller
{
    /**
     * The player reports each step of an ad here (request, impression, completion, errors...).
     * Fire-and-forget: it must never get in the way of the stream, so it always answers 204 for valid input.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'event' => ['required', Rule::in(AdEvent::EVENTS)],
            'placement' => ['required', Rule::in(AdEvent::PLACEMENTS)],
            'stream_id' => ['nullable', 'integer', 'exists:streams,id'],
            'error_code' => ['nullable', 'integer', 'between:0,999'],
            'message' => ['nullable', 'string', 'max:255'],
        ]);

        AdEvent::create([
            ...$data,
            'user_id' => Auth::id(),
        ]);

        return response()->json(null, 204);
    }
}
