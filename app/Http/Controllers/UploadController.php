<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UploadController extends Controller
{
    /**
     * Handle single image upload with progress tracking support.
     * Supports profile avatars, channel banners, stream thumbnails, etc.
     */
    public function uploadImage(Request $request): JsonResponse
    {
        $request->validate([
            'image' => 'required|image|mimes:jpeg,png,jpg,webp,gif|max:10240', // max 10MB
            'type' => 'nullable|string|in:avatar,banner,thumbnail,general',
        ]);

        $file = $request->file('image');
        $extension = $file->getClientOriginalExtension() ?: 'png';
        $filename = Str::random(24) . '.' . $extension;

        // Ensure storage/app/public/uploads exists
        $path = $file->storeAs('uploads', $filename, 'public');

        // Generate public web URL
        $url = asset('storage/' . $path);

        return response()->json([
            'success' => true,
            'url' => $url,
            'path' => $path,
            'filename' => $filename,
        ]);
    }
}
