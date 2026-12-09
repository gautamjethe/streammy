<?php

namespace App\Http\Controllers;

use App\Services\NotificationCentre;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The bell in the navbar: go-live alerts, mentions, replies and channel points redemptions. */
class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['unread_count' => 0, 'notifications' => [], 'has_more' => false]);
        }

        $page = $user->notifications()->latest()->simplePaginate(NotificationCentre::PAGE_SIZE);

        return response()->json([
            'unread_count' => NotificationCentre::unreadCount($user),
            'notifications' => collect($page->items())->map(fn ($n) => NotificationCentre::present($n))->values(),
            'has_more' => $page->hasMorePages(),
        ]);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $request->user()->unreadNotifications()->whereKey($id)->update(['read_at' => now()]);

        return response()->json(['unread_count' => NotificationCentre::unreadCount($request->user())]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->json(['unread_count' => 0]);
    }

    public function destroyAll(Request $request): JsonResponse
    {
        $request->user()->notifications()->delete();

        return response()->json(['unread_count' => 0]);
    }
}
