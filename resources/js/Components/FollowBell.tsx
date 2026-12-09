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
            className={`flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl border transition shadow-sm disabled:opacity-50 ${
                enabled
                    ? 'bg-[#EDE3FF] border-[#E9DDFB] text-[#7C3AED] hover:bg-[#E9DDFB]'
                    : 'bg-white border-[#E9DDFB] text-[#9B91A7] hover:text-[#7C3AED]'
            }`}
        >
            {enabled ? <Bell className="w-4 h-4 fill-[#7C3AED]" /> : <BellOff className="w-4 h-4" />}
        </button>
    );
}
