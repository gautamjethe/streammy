import React, { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { api } from '@/lib/http';

interface Props {
    channelSlug: string;
    enabled: boolean;
    onChange: (enabled: boolean) => void;
}

/** Bell next to "Following": turn this channel's go-live alerts on or off. */
export default function FollowBell({ channelSlug, enabled, onChange }: Props) {
    const [busy, setBusy] = useState(false);

    const toggle = async () => {
        setBusy(true);
        try {
            const data = await api<{ notifications_enabled: boolean }>(`/channel/${channelSlug}/notifications`, { body: {} });
            onChange(data.notifications_enabled);
        } catch {
            // leave it as it was
        } finally {
            setBusy(false);
        }
    };

    return (
        <button
            type="button"
            onClick={toggle}
            disabled={busy}
            aria-pressed={enabled}
            title={enabled ? 'Go-live alerts are on. Click to mute this channel.' : 'Go-live alerts are off. Click to get notified.'}
            className={`flex items-center justify-center w-10 h-10 rounded-[10px] border transition disabled:opacity-50 ${
                enabled
                    ? 'bg-[#2A2140] border-[#7C3AED]/50 text-[#C4B5FD] hover:bg-[#33284D]'
                    : 'bg-[#181B23] border-[#2A2F3C] text-[#9AA1B2] hover:text-[#ECEEF3]'
            }`}
        >
            {enabled ? <Bell className="w-4 h-4 fill-[#C4B5FD]" /> : <BellOff className="w-4 h-4" />}
        </button>
    );
}
