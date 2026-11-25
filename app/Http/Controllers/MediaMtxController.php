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
        $validated = $request->validate([
            'channel' => 'required|string',
            'stream_id' => 'required|integer',
            'file_path' => 'nullable|string',
            'duration_seconds' => 'nullable|integer',
            'file_size_bytes' => 'nullable|integer',
        ]);

        $recording = $this->mediaMtxService->handleRecordingComplete(
            $validated['channel'],
            $validated['stream_id'],
            $validated['file_path'] ?? "/var/lib/mediamtx/recordings/{$validated['channel']}/{$validated['stream_id']}/stream.mp4",
            $validated['duration_seconds'] ?? 0,
            $validated['file_size_bytes'] ?? 0
        );

        return response()->json([
            'status' => 'success',
            'recording' => $recording,
        ]);
    }
}
