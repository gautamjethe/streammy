import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { AtSign, Bell, CornerUpLeft, Radio, Sparkles, Trash2 } from 'lucide-react';
import { AppNotification, PageProps } from '@/types';
import { getEcho } from '@/echo';
import { api } from '@/lib/http';

interface Page {
    unread_count: number;
    notifications: AppNotification[];
    has_more: boolean;
}

/** Without WebSockets the bell checks for news this often (only while the tab is visible) */
const POLL_MS = 120_000;

const KIND_ICON: Record<string, { icon: typeof Bell; label: string; className: string }> = {
    live: { icon: Radio, label: 'Went live', className: 'bg-[#DC2626]' },
    mention: { icon: AtSign, label: 'Mention', className: 'bg-[#7C3AED]' },
    reply: { icon: CornerUpLeft, label: 'Reply', className: 'bg-[#7C3AED]' },
    redemption: { icon: Sparkles, label: 'Channel points', className: 'bg-[#B45309]' },
};

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

function timeAgo(iso: string | null): string {
    if (!iso) return '';
    const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
    const abs = Math.abs(seconds);
    if (abs < 60) return relative.format(0, 'second');
    if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute');
    if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour');
    if (abs < 86400 * 30) return relative.format(Math.round(seconds / 86400), 'day');
    return new Date(iso).toLocaleDateString();
}

/** Navbar bell: go-live alerts, @mentions, replies and channel points redemptions, with read/unread state. */
export default function NotificationBell() {
    const { auth, reverb } = usePage<PageProps>().props;
    const userId = auth.user?.id;
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<AppNotification[]>([]);
    const [unread, setUnread] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    const load = useCallback(async (pageNo = 1) => {
        setLoading(true);
        try {
            const data = await api<Page>(`/api/notifications?page=${pageNo}`);
            setUnread(data.unread_count);
            setHasMore(data.has_more);
            setPage(pageNo);
            setItems((prev) => {
                if (pageNo === 1) return data.notifications;
                const seen = new Set(prev.map((n) => n.id));
                return [...prev, ...data.notifications.filter((n) => !seen.has(n.id))];
            });
        } catch {
            // keep what we have; the next poll or open tries again
        } finally {
            setLoading(false);
        }
    }, []);

    // First load, then a slow poll as a fallback for when WebSockets are unavailable
    useEffect(() => {
        if (!userId) return;
        load(1);
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') load(1);
        }, POLL_MS);
        return () => clearInterval(timer);
    }, [userId, load]);

    // New notifications arrive instantly on the user's private channel
    useEffect(() => {
        if (!userId) return;
        const echo = getEcho(reverb);
        if (!echo) return;
        const name = `App.Models.User.${userId}`;
        const channel = echo.private(name).listen('.notification.created', (e: { notification: AppNotification; unread_count: number }) => {
            setItems((prev) => (prev.some((n) => n.id === e.notification.id) ? prev : [e.notification, ...prev]));
            setUnread(e.unread_count);
        });
        return () => {
            channel.stopListening('.notification.created');
            echo.leave(name);
        };
    }, [userId, reverb]);

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    if (!userId) return null;

    const markRead = (n: AppNotification) => {
        if (!n.unread) return;
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
        setUnread((c) => Math.max(0, c - 1));
        api(`/api/notifications/${encodeURIComponent(n.id)}/read`, { method: 'POST' }).catch(() => {});
    };

    const markAllRead = () => {
        setItems((prev) => prev.map((x) => ({ ...x, unread: false })));
        setUnread(0);
        api('/api/notifications/mark-all-read', { method: 'POST' }).catch(() => {});
    };

    const clearAll = () => {
        setItems([]);
        setUnread(0);
        setHasMore(false);
        api('/api/notifications', { method: 'DELETE' }).catch(() => {});
    };

    const badge = unread > 99 ? '99+' : String(unread);

    return (
        <div ref={ref} className="sm:relative">
            <button
                type="button"
                onClick={() => {
                    setOpen((o) => !o);
                    if (!open) load(1);
                }}
                className="relative w-10 h-10 rounded-[10px] border border-[#232733] bg-[#12141A] text-[#C9CDD8] hover:text-[#ECEEF3] hover:border-[#2A2F3C] flex items-center justify-center transition"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
                aria-expanded={open}
            >
                <Bell className="w-[17px] h-[17px]" />
                {unread > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-lg bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center">
                        {badge}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute left-3 right-3 top-full mt-2 sm:left-auto sm:right-0 sm:top-auto sm:w-96 bg-[#12141A] rounded-[14px] shadow-2xl border border-[#232733] overflow-hidden z-50">
                    <div className="px-4 py-3 bg-[#0D0F14] border-b border-[#232733] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-[#ECEEF3]">Notifications</span>
                            {unread > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold">{badge} new</span>
                            )}
                        </div>
                        {unread > 0 && (
                            <button onClick={markAllRead} className="text-xs font-semibold text-[#A78BFA] hover:underline">
                                Mark all as read
                            </button>
                        )}
                    </div>

                    <div className="max-h-[420px] overflow-y-auto divide-y divide-[#1C1F28]">
                        {items.length === 0 ? (
                            <div className="p-8 text-center text-xs text-[#8A91A3]">
                                {loading ? 'Loading…' : (
                                    <>
                                        <p className="font-semibold text-[#9AA1B2] mb-1">You're all caught up</p>
                                        <p>Go-live alerts, mentions, replies and reward updates show up here.</p>
                                    </>
                                )}
                            </div>
                        ) : (
                            items.map((n) => {
                                const kind = KIND_ICON[n.kind];
                                const KindIcon = kind?.icon ?? Bell;
                                return (
                                    <Link
                                        key={n.id}
                                        href={n.link}
                                        onClick={() => {
                                            markRead(n);
                                            setOpen(false);
                                        }}
                                        className={`flex items-start gap-3 p-3.5 hover:bg-[#181B23] transition ${n.unread ? 'bg-[#0D0F14]' : 'bg-[#12141A]'}`}
                                    >
                                        <span className="relative shrink-0 mt-0.5">
                                            {n.avatar ? (
                                                <img src={n.avatar} alt="" className="w-9 h-9 rounded-full object-cover" />
                                            ) : (
                                                <span className="w-9 h-9 rounded-full bg-[#2A2140] text-[#A78BFA] flex items-center justify-center">
                                                    <Bell className="w-4 h-4" />
                                                </span>
                                            )}
                                            <span
                                                className={`absolute -bottom-1 -right-1 w-4.5 h-4.5 p-0.5 rounded-full ring-2 ring-[#12141A] text-white flex items-center justify-center ${kind?.className ?? 'bg-[#3A3F4D]'}`}
                                                title={kind?.label}
                                            >
                                                <KindIcon className="w-3 h-3" />
                                            </span>
                                        </span>
                                        <span className="flex-1 min-w-0">
                                            <span className="flex items-start justify-between gap-2">
                                                <span className={`text-xs text-[#ECEEF3] line-clamp-2 ${n.unread ? 'font-bold' : 'font-semibold'}`}>{n.title}</span>
                                                {n.unread && <span className="w-2 h-2 mt-1 rounded-full bg-[#7C3AED] shrink-0" aria-label="Unread" />}
                                            </span>
                                            {n.body && <span className="block text-[11px] text-[#9AA1B2] line-clamp-2 mt-0.5 break-words">{n.body}</span>}
                                            <span className="block text-[10px] text-[#8A91A3] mt-1">{timeAgo(n.created_at)}</span>
                                        </span>
                                    </Link>
                                );
                            })
                        )}
                        {hasMore && (
                            <button
                                onClick={() => load(page + 1)}
                                disabled={loading}
                                className="w-full py-2.5 text-xs font-bold text-[#A78BFA] hover:bg-[#0D0F14] disabled:opacity-50"
                            >
                                {loading ? 'Loading…' : 'Show older'}
                            </button>
                        )}
                    </div>

                    {items.length > 0 && (
                        <div className="px-4 py-2.5 bg-[#0D0F14] border-t border-[#232733] flex items-center justify-between">
                            <Link href="/profile" onClick={() => setOpen(false)} className="text-[11px] font-semibold text-[#9AA1B2] hover:text-[#A78BFA]">
                                Alert settings
                            </Link>
                            <button onClick={clearAll} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9AA1B2] hover:text-[#F87171]">
                                <Trash2 className="w-3 h-3" /> Clear all
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
