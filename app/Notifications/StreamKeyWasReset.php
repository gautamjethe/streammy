<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Security email: the stream key was reset (so the owner notices if it wasn't them). */
class StreamKeyWasReset extends Notification
{
    use Queueable;

    public function __construct(public ?string $ip, public int $publishersDisconnected)
    {
    }

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject('Your stream key was reset')
            ->line('The stream key for your channel was just reset. The old key no longer works.')
            ->line('Time: '.now()->toDayDateTimeString().' (UTC)'.($this->ip ? ' · IP address: '.$this->ip : ''));

        if ($this->publishersDisconnected > 0) {
            $mail->line("{$this->publishersDisconnected} connection(s) streaming with the old key were disconnected.");
        }

        return $mail
            ->action('Open stream settings', route('dashboard.settings'))
            ->line('If you did not do this, change your password and turn on two-factor login right away.');
    }
}
