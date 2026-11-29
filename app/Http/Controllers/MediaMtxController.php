<?php

namespace App\Http\Controllers;

use App\Services\MediaMtxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class MediaMtxController extends Controller
{
    protected MediaMtxService $mediaMtxService;

    public function __construct(MediaMtxService $mediaMtxService)
    {
        $this->mediaMtxService = $mediaMtxService;
    }

    /**
     * MediaMTX HTTP Authentication webhook endpoint.
     * MediaMTX calls POST /api/mediamtx/auth for each connection.
     */
    public function auth(Request $request): JsonResponse
    {
        $payload = $request->all();

        $result = $this->mediaMtxService->authenticate($payload);

        if (! ($result['allowed'] ?? false)) {
            return response()->json([
                'status' => 'error',
                'message' => $result['message'] ?? 'Unauthorized',
            ], $result['status'] ?? 401);
        }

        return response()->json([
            'status' => 'ok',
            'message' => $result['message'] ?? 'Authorized',
        ], 200);
    }

    /**
     * Webhook called when a stream recording completes on VPS 2.
     */
    public function recordingComplete(Request $request): JsonResponse
    {
        // Shared secret (set MEDIAMTX_WEBHOOK_SECRET in .env and in the VPS script)
        $secret = (string) config('services.mediamtx.webhook_secret', '');
        if ($secret !== '' && ! hash_equals($secret, (string) $request->header('X-Webhook-Secret', ''))) {
            return response()->json(['status' => 'error', 'message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'channel' => 'required|string',
            'stream_id' => 'nullable|integer',
            'file_path' => 'required|string',
            'duration_seconds' => 'nullable|numeric',
            'file_size_bytes' => 'nullable|integer',
        ]);

        // MediaMTX path is "{slug}_1080" -> channel slug
        $channelSlug = preg_replace('/_(1080|720|480|360)$/', '', $validated['channel']);

        $recording = $this->mediaMtxService->handleRecordingComplete(
            $channelSlug,
            (int) ($validated['stream_id'] ?? 0),
            $validated['file_path'],
            (int) round($validated['duration_seconds'] ?? 0),
            (int) ($validated['file_size_bytes'] ?? 0)
        );

        // keep=false tells the VPS script to delete the file (recording disabled / unknown stream)
        return response()->json([
            'status' => 'success',
            'keep' => $recording !== null,
            'recording' => $recording,
        ]);
    }
}
