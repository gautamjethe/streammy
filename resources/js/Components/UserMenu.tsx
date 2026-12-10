import { useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { LogOut, Settings, Shield, Tv, Video } from 'lucide-react';

/** 36px avatar button with the account menu (channel, dashboard, admin, settings, log out). */
export default function UserMenu() {
    const { auth } = usePage<PageProps>().props;
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const user = auth.user;
    if (!user) return null;
    const initial = (user.name || user.username || '?').charAt(0).toUpperCase();
    const item = 'flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[#C9CDD8] hover:text-[#ECEEF3] hover:bg-[#181B23] transition';

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Account menu"
                className="w-9 h-9 rounded-full overflow-hidden bg-[#2A2340] text-[#C4B5FD] font-bold flex items-center justify-center hover:ring-2 hover:ring-[#2A2F3C] transition"
            >
                {user.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> : initial}
            </button>

            {open && (
                <div role="menu" className="absolute right-0 mt-2 w-56 bg-[#12141A] rounded-xl border border-[#232733] shadow-xl shadow-black/40 p-1.5 z-50" onClick={() => setOpen(false)}>
                    <div className="px-3 py-2 mb-1 border-b border-[#1C1F28]">
                        <p className="text-[13px] font-semibold text-[#ECEEF3] truncate">{user.name}</p>
                        <p className="text-xs text-[#8A91A3] truncate">@{user.username}</p>
                    </div>
                    <Link href={`/channel/${user.channel?.slug || user.username}`} className={item} role="menuitem">
                        <Tv className="w-4 h-4" /> My channel
                    </Link>
                    <Link href="/dashboard" className={item} role="menuitem">
                        <Video className="w-4 h-4" /> Creator Studio
                    </Link>
                    {(user.role === 'admin' || user.role === 'super_admin') && (
                        <Link href="/admin" className={item} role="menuitem">
                            <Shield className="w-4 h-4" /> Admin panel
                        </Link>
                    )}
                    <Link href="/profile" className={item} role="menuitem">
                        <Settings className="w-4 h-4" /> Account settings
                    </Link>
                    <div className="mt-1 pt-1 border-t border-[#1C1F28]">
                        <Link href="/logout" method="post" as="button" className={`${item} w-full text-left text-[#F87171] hover:text-[#F87171] hover:bg-[#2A1215]`} role="menuitem">
                            <LogOut className="w-4 h-4" /> Log out
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
