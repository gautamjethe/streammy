<?php

namespace App\Providers;

use App\Support\Realtime;
use App\Events\UserNotificationCreated;
use App\Models\User;
use App\Services\NotificationCentre;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Notifications\Events\NotificationSent;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Every new notification-centre entry is pushed live to the user's open tabs (bell updates at once)
        Event::listen(NotificationSent::class, function (NotificationSent $event) {
            if ($event->channel !== 'database' || ! $event->notifiable instanceof User || ! $event->response instanceof DatabaseNotification) {
                return;
            }

            $user = $event->notifiable;
            Realtime::send(new UserNotificationCreated(
                $user->id,
                NotificationCentre::present($event->response),
                NotificationCentre::unreadCount($user),
            ), report: false);
        });
    }
}
