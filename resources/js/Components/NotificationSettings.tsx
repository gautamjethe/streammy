import React, { useEffect, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Bell, Mail, MonitorSmartphone } from 'lucide-react';
import { PageProps } from '@/types';
import { currentSubscription, disablePush, enablePush, pushSupported } from '@/lib/push';
import { errorMessage } from '@/lib/http';

interface Props {
    notifyLiveEmail: boolean;
    notifyLivePush: boolean;
    pushConfigured: boolean;
}

/** Profile → Notifications: go-live alerts by email and by browser push. */
export default function NotificationSettings({ notifyLiveEmail, notifyLivePush, pushConfigured }: Props) {
    const { webPushPublicKey } = usePage<PageProps>().props;
    const form = useForm({ notify_live_email: notifyLiveEmail, notify_live_push: notifyLivePush });

    const [browserSubscribed, setBrowserSubscribed] = useState(false);
    const [pushBusy, setPushBusy] = useState(false);
    const [pushError, setPushError] = useState<string | null>(null);
    const supported = pushSupported();
    const blocked = supported && Notification.permission === 'denied';

    useEffect(() => {
        currentSubscription().then((s) => setBrowserSubscribed(Boolean(s)));
    }, []);

    const save = (data: Partial<typeof form.data>) => {
        form.transform((current) => ({ ...current, ...data }));
        form.setData({ ...form.data, ...data });
        form.put('/profile/notifications', { preserveScroll: true });
    };

    const toggleBrowser = async () => {
        if (!webPushPublicKey) return;
        setPushBusy(true);
        setPushError(null);
        try {
            if (browserSubscribed) {
                await disablePush();
                setBrowserSubscribed(false);
            } else {
                await enablePush(webPushPublicKey);
                setBrowserSubscribed(true);
                if (!form.data.notify_live_push) save({ notify_live_push: true });
            }
        } catch (e) {
            setPushError(errorMessage(e));
        } finally {
            setPushBusy(false);
        }
    };

    const Toggle = ({ checked, onChange, disabled }: { checked: boolean; onChange: () => void; disabled?: boolean }) => (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={onChange}
            className={`relative w-11 h-6 rounded-full transition shrink-0 disabled:opacity-50 ${checked ? 'bg-[#7C3AED]' : 'bg-[#E9DDFB]'}`}
        >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
        </button>
    );

    return (
        <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                    <Bell className="w-5 h-5" />
                </div>
                <div>
                    <h2 className="text-lg font-extrabold text-[#211533]">Go-Live Alerts</h2>
                    <p className="text-xs text-[#746783]">
                        Get told when a channel you follow starts streaming. Mute a single channel with the bell next to its Follow button.
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-4">
                <Mail className="w-5 h-5 text-[#7C3AED] shrink-0" />
                <div className="flex-1">
                    <p className="text-sm font-bold text-[#211533]">Email</p>
                    <p className="text-xs text-[#746783]">One email each time a followed channel goes live.</p>
                </div>
                <Toggle checked={form.data.notify_live_email} disabled={form.processing} onChange={() => save({ notify_live_email: !form.data.notify_live_email })} />
            </div>

            <div className="flex items-center gap-4">
                <MonitorSmartphone className="w-5 h-5 text-[#7C3AED] shrink-0" />
                <div className="flex-1">
                    <p className="text-sm font-bold text-[#211533]">Browser notifications</p>
                    <p className="text-xs text-[#746783]">Pop-up alerts on every browser where you turn them on, even when the site is closed.</p>
                </div>
                <Toggle checked={form.data.notify_live_push} disabled={form.processing} onChange={() => save({ notify_live_push: !form.data.notify_live_push })} />
            </div>

            {form.data.notify_live_push && (
                <div className="ml-9 p-3 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] text-xs space-y-2">
                    {!pushConfigured || !webPushPublicKey ? (
                        <p className="text-[#746783]">Browser notifications are not set up on this server yet.</p>
                    ) : !supported ? (
                        <p className="text-[#746783]">This browser does not support push notifications.</p>
                    ) : blocked ? (
                        <p className="text-[#EF4444] font-semibold">Notifications are blocked for this site. Allow them in your browser's site settings.</p>
                    ) : (
                        <div className="flex items-center gap-3">
                            <span className="flex-1 text-[#211533] font-semibold">
                                {browserSubscribed ? 'On for this browser.' : 'Not on for this browser yet.'}
                            </span>
                            <button
                                type="button"
                                onClick={toggleBrowser}
                                disabled={pushBusy}
                                className={
                                    browserSubscribed
                                        ? 'px-3 py-1.5 bg-white border border-[#E9DDFB] text-[#746783] rounded-xl font-bold hover:bg-[#F5F0FF] transition'
                                        : 'px-3 py-1.5 bg-gradient-primary text-white rounded-xl font-bold shadow-md hover:opacity-95 disabled:opacity-50 transition'
                                }
                            >
                                {browserSubscribed ? 'Turn off here' : 'Turn on for this browser'}
                            </button>
                        </div>
                    )}
                    {pushError && <p className="text-[#EF4444] font-semibold">{pushError}</p>}
                </div>
            )}
        </div>
    );
}
