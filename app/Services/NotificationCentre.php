<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;

/** Shapes database notifications for the bell, and counts what's unread. */
class NotificationCentre
{
    public const PAGE_SIZE = 20;

    /** Notifications older than this are pruned by the scheduler. */
    public const KEEP_DAYS = 60;

    /** @return array<string, mixed> */
    public static function present(DatabaseNotification $n): array
    {
        $data = $n->data;

        return [
            'id' => $n->id,
            'kind' => $data['kind'] ?? 'system',
            'title' => $data['title'] ?? 'Notification',
            'body' => $data['body'] ?? null,
            'avatar' => $data['avatar'] ?? null,
            'link' => $data['link'] ?? '/',
            'created_at' => $n->created_at?->toIso8601String(),
            'unread' => $n->read_at === null,
        ];
    }

    public static function unreadCount(User $user): int
    {
        return $user->unreadNotifications()->count();
    }
}
