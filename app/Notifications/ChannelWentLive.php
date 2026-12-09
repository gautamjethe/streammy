<?php

namespace App\Notifications;

use App\Models\Stream;
use App\Models\User;
use App\Notifications\Channels\WebPushChannel;
use App\Services\WebPushSender;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\URL;

/** "<channel> is live" alert for a follower, by email and/or browser push. */
class ChannelWentLive extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Stream $stream)
    {
    }

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        // Always listed in the notification centre; email and push follow the user's preferences
        $channels = ['database'];

        if ($notifiable->notify_live_email && $notifiable->hasVerifiedEmail()) {
            $channels[] = 'mail';
        }

        if ($notifiable->notify_live_push && WebPushSender::isConfigured() && $notifiable->pushSubscriptions()->exists()) {
            $channels[] = WebPushChannel::class;
        }

        return $channels;
    }

    /** The broadcast may have ended while the alert waited in the queue: don't send stale alerts. */
    public function shouldSend(User $notifiable, string $channel): bool
    {
        return (bool) $this->stream->fresh()?->is_live;
    }

    public function toMail(User $notifiable): MailMessage
    {
        $this->stream->loadMissing('channel', 'category');
        $channelName = $this->stream->channel?->name ?? 'A channel you follow';

        $mail = (new MailMessage)
            ->subject("{$channelName} is live: {$this->stream->title}")
            ->greeting("{$channelName} just went live!")
            ->line($this->stream->title);

        if ($this->stream->category) {
            $mail->line('Playing: '.$this->stream->category->name);
        }

        return $mail
            ->action('Watch now', $this->watchUrl())
            ->line('You get this email because you follow '.$channelName.'.')
            ->line('[Turn off go-live emails]('.URL::signedRoute('notifications.unsubscribe', ['user' => $notifiable->id]).')');
    }

    /** Notification centre entry. @return array<string, mixed> */
    public function toArray(User $notifiable): array
    {
        $this->stream->loadMissing('channel');

        return [
            'kind' => 'live',
            'title' => ($this->stream->channel?->name ?? 'A channel you follow').' went live',
            'body' => $this->stream->title,
            'avatar' => $this->stream->channel?->avatar_url,
            'link' => '/stream/'.$this->stream->unique_id,
        ];
    }

    /** @return array<string, mixed> */
    public function toWebPush(User $notifiable): array
    {
        $this->stream->loadMissing('channel');

        return [
            'title' => ($this->stream->channel?->name ?? 'A channel you follow').' is live!',
            'body' => $this->stream->title,
            'icon' => $this->stream->channel?->avatar_url ?: url('/favicon.svg'),
            'url' => $this->watchUrl(),
            'tag' => 'live-'.$this->stream->channel_id,
        ];
    }

    private function watchUrl(): string
    {
        return url('/stream/'.$this->stream->unique_id);
    }
}
