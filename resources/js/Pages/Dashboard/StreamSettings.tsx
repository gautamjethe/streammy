import React, { useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { Channel } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { api, ApiError, errorMessage as describeError } from '@/lib/http';
import {
    Sliders,
    Key,
    Copy,
    Check,
    Eye,
    AlertTriangle,
    RotateCw,
    Server,
    Tv,
    Info,
    Sparkles,
} from 'lucide-react';

interface ObsPathInfo {
    quality: string;
    path: string;
    resolution: string;
    bitrate: string;
    fps: string;
    keyframe: string;
    audioBitrate: string;
    recorded: string;
}

interface StreamSettingsProps {
    channel: Channel;
    maskedKey: string;
    rtmpServerUrl: string;
    obsPaths: ObsPathInfo[];
    identityConfirmed?: boolean;
}

type KeyAction = 'reveal' | 'reset';

export default function StreamSettings({
    channel,
    maskedKey: initialMaskedKey,
    rtmpServerUrl,
    obsPaths,
}: StreamSettingsProps) {
    const [revealedKey, setRevealedKey] = useState<string | null>(null);
    const [maskedKey, setMaskedKey] = useState(initialMaskedKey);
    // Which key action is waiting for the password (and 2FA code) prompt
    const [pendingAction, setPendingAction] = useState<KeyAction | null>(null);
    const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [codeInput, setCodeInput] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [copiedKey, setCopiedKey] = useState(false);
    const [copiedRtmp, setCopiedRtmp] = useState(false);
    const [copiedObsKey, setCopiedObsKey] = useState(false);

    const closePrompt = () => {
        setPendingAction(null);
        setPasswordInput('');
        setCodeInput('');
        setErrorMessage(null);
    };

    /**
     * Reveal (issue a fresh key and show it once) or reset a leaked key.
     * Tries without a prompt first: right after confirming your password the server allows it in one click.
     */
    const runKeyAction = async (action: KeyAction, withCredentials = false) => {
        setIsSubmitting(true);
        setErrorMessage(null);
        try {
            const data = await api<{ stream_key: string; masked_key?: string; message: string }>(
                action === 'reveal' ? '/dashboard/reveal-key' : '/dashboard/regenerate-key',
                { body: withCredentials ? { password: passwordInput, code: codeInput || undefined } : {} },
            );
            setRevealedKey(data.stream_key);
            if (data.masked_key) setMaskedKey(data.masked_key);
            setNotice(data.message);
            closePrompt();
        } catch (e) {
            if (e instanceof ApiError && e.data?.confirmation_required) {
                setNeedsTwoFactor(Boolean(e.data.two_factor_required));
                setPendingAction(action);
                // Only show an error once the user actually typed something
                if (withCredentials) setErrorMessage(e.message);
            } else {
                setErrorMessage(describeError(e));
                if (!withCredentials) setNotice(describeError(e));
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetKey = async () => {
        const ok = await confirmDialog({
            title: 'Reset your stream key?',
            message:
                'The current key stops working right away and anyone streaming with it is disconnected. Use this if your key leaked (for example it was shown on stream). Then paste the new key into OBS.',
            confirmText: 'Reset key',
            cancelText: 'Cancel',
            variant: 'danger',
        });
        if (ok) runKeyAction('reset');
    };

    const copyToClipboard = (text: string, type: 'key' | 'rtmp' | 'obs') => {
        navigator.clipboard.writeText(text);
        if (type === 'key') {
            setCopiedKey(true);
            setTimeout(() => setCopiedKey(false), 3000);
        } else if (type === 'rtmp') {
            setCopiedRtmp(true);
            setTimeout(() => setCopiedRtmp(false), 3000);
        } else if (type === 'obs') {
            setCopiedObsKey(true);
            setTimeout(() => setCopiedObsKey(false), 3000);
        }
    };

    return (
        <DashboardLayout title="Stream & OBS Publishing Settings">
            <Head title="Stream Settings" />

            <div className="space-y-8 max-w-5xl">
                {/* Stream Key & RTMP Server Card */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#1C1F28]">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Key className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">Ingest Credentials</h2>
                            <p className="text-xs text-[#9AA1B2]">
                                MediaMTX RTMP ingest credentials. Never share your stream key publicly!
                            </p>
                        </div>
                    </div>

                    {/* OBS Quick-Start Card */}
                    <div className="p-5 rounded-2xl bg-[#181B23] border-2 border-[#C084FC]/50 space-y-4 shadow-sm">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-[#A78BFA]" />
                            <h3 className="font-bold text-sm text-[#ECEEF3]">
                                OBS Studio Quick-Setup (Required for Live Playback)
                            </h3>
                            <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#7C3AED] text-white">
                                Ready for OBS
                            </span>
                        </div>
                        <p className="text-xs text-[#9AA1B2] leading-relaxed">
                            In OBS Studio, go to <strong>Settings &gt; Stream</strong>, select <strong>Custom...</strong>, and paste the exact values below:
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                            {/* 1. OBS Server */}
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-[#ECEEF3] uppercase">
                                    1. OBS "Server" field:
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={rtmpServerUrl}
                                        readOnly
                                        className="flex-1 px-3 py-2 text-xs bg-[#12141A] border border-[#232733] rounded-xl font-mono text-[#ECEEF3]"
                                    />
                                    <button
                                        onClick={() => copyToClipboard(rtmpServerUrl, 'rtmp')}
                                        className="px-3 py-2 bg-[#12141A] border border-[#232733] hover:bg-[#2A2140] rounded-xl text-xs font-bold text-[#A78BFA] transition shadow-sm"
                                        title="Copy Server URL"
                                    >
                                        {copiedRtmp ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                </div>
                            </div>

                            {/* 2. OBS Stream Key */}
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-[#ECEEF3] uppercase">
                                    2. OBS "Stream Key" field (Path + Key):
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={revealedKey ? `${channel.slug}_1080?key=${revealedKey}` : `${channel.slug}_1080?key=${maskedKey}`}
                                        readOnly
                                        className="flex-1 px-3 py-2 text-xs bg-[#12141A] border border-[#232733] rounded-xl font-mono text-[#ECEEF3]"
                                    />
                                    {revealedKey ? (
                                        <button
                                            onClick={() => copyToClipboard(`${channel.slug}_1080?key=${revealedKey}`, 'obs')}
                                            className="px-3.5 py-2 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow hover:opacity-95 transition shrink-0"
                                        >
                                            {copiedObsKey ? 'Copied!' : 'Copy Key'}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => runKeyAction('reveal')}
                                            className="px-3.5 py-2 bg-[#7C3AED] text-white rounded-xl text-xs font-bold shadow hover:bg-[#6D28D9] transition shrink-0"
                                        >
                                            Reveal Key
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4">
                        {/* RTMP Server URL */}
                        <div>
                            <label className="block text-xs font-bold text-[#ECEEF3] uppercase mb-1">
                                RTMP Server URL (OBS "Server" field)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={rtmpServerUrl}
                                    readOnly
                                    className="flex-1 px-3.5 py-2.5 text-xs bg-[#0D0F14] border border-[#232733] rounded-xl font-mono text-[#ECEEF3]"
                                />
                                <button
                                    onClick={() => copyToClipboard(rtmpServerUrl, 'rtmp')}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-[#0D0F14] border border-[#232733] hover:bg-[#2A2140] rounded-xl text-xs font-bold text-[#A78BFA] transition"
                                >
                                    {copiedRtmp ? <Check className="w-4 h-4 text-[#4ADE80]" /> : <Copy className="w-4 h-4" />}
                                    <span>{copiedRtmp ? 'Copied' : 'Copy'}</span>
                                </button>
                            </div>
                        </div>

                        {/* Stream Key */}
                        <div>
                            <label className="block text-xs font-bold text-[#ECEEF3] uppercase mb-1">
                                Stream Key (OBS "Stream Key" field)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={revealedKey || maskedKey}
                                    readOnly
                                    className="flex-1 px-3.5 py-2.5 text-xs bg-[#0D0F14] border border-[#232733] rounded-xl font-mono text-[#ECEEF3]"
                                />
                                {revealedKey ? (
                                    <button
                                        onClick={() => copyToClipboard(revealedKey, 'key')}
                                        className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow-md hover:opacity-95 transition"
                                    >
                                        {copiedKey ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
                                        <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => runKeyAction('reveal')}
                                        className="flex items-center gap-1.5 px-4 py-2.5 bg-[#181B23] border border-[#232733] hover:bg-[#2A2140] rounded-xl text-xs font-bold text-[#A78BFA] transition"
                                    >
                                        <Eye className="w-4 h-4" />
                                        <span>Reveal Key</span>
                                    </button>
                                )}
                                <button
                                    onClick={resetKey}
                                    disabled={isSubmitting}
                                    className="flex items-center gap-1.5 px-3.5 py-2.5 bg-[#0D0F14] border border-[#232733] hover:bg-[#EF4444]/10 rounded-xl text-xs font-bold text-[#9AA1B2] hover:text-[#F87171] disabled:opacity-50 transition"
                                    title="Reset a leaked stream key"
                                >
                                    <RotateCw className="w-4 h-4" />
                                    <span>Reset key</span>
                                </button>
                            </div>
                            {notice && (
                                <p className="mt-2 px-3 py-2 rounded-xl bg-[#181B23] border border-[#232733] text-[11px] font-semibold text-[#ECEEF3]">
                                    {notice}
                                </p>
                            )}
                            <p className="text-[11px] text-[#8A91A3] mt-1">
                                Only a secure hash of your key is stored. Key leaked (shown on stream, shared by mistake)? Press Reset key:
                                the old key stops working and anyone using it is disconnected.
                            </p>
                        </div>
                    </div>
                </div>

                {/* 4 OBS OUTPUTS CONFIGURATION GUIDE */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#1C1F28]">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Tv className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">4-Quality OBS Output Configuration</h2>
                            <p className="text-xs text-[#9AA1B2]">
                                StreamVerse supports 4 independent streaming feeds without server transcoding delay.
                            </p>
                        </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#181B23] border border-[#232733] flex items-start gap-3 text-xs text-[#9AA1B2] leading-relaxed">
                        <Info className="w-5 h-5 text-[#A78BFA] shrink-0 mt-0.5" />
                        <div>
                            <p className="font-bold text-[#ECEEF3]">Broadcaster Notice:</p>
                            <p>
                                Broadcast using OBS Studio with multiple RTMP outputs (or plugins like "Multiple RTMP outputs") pointing to the paths below. All 4 feeds authenticate with your single channel stream key. Publishing 4 simultaneous streams increases your local CPU and upload bandwidth requirements accordingly.
                            </p>
                        </div>
                    </div>

                    {/* Table of 4 qualities */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#0D0F14] text-[#ECEEF3] uppercase font-bold border-y border-[#232733]">
                                <tr>
                                    <th className="py-3 px-4">Quality Tier</th>
                                    <th className="py-3 px-4">Publish Path (Stream Key / URL)</th>
                                    <th className="py-3 px-4">Resolution</th>
                                    <th className="py-3 px-4">Video Bitrate</th>
                                    <th className="py-3 px-4">Audio Bitrate</th>
                                    <th className="py-3 px-4">VOD Recording</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1C1F28]">
                                {obsPaths.map((p) => (
                                    <tr key={p.quality} className="hover:bg-[#0D0F14] transition">
                                        <td className="py-3 px-4 font-bold text-[#A78BFA]">
                                            {p.quality}
                                        </td>
                                        <td className="py-3 px-4 font-mono font-bold text-[#ECEEF3]">
                                            {p.path}
                                        </td>
                                        <td className="py-3 px-4 text-[#9AA1B2]">{p.resolution}</td>
                                        <td className="py-3 px-4 text-[#9AA1B2]">{p.bitrate}</td>
                                        <td className="py-3 px-4 text-[#9AA1B2]">{p.audioBitrate}</td>
                                        <td className="py-3 px-4">
                                            {p.quality === '1080p' ? (
                                                <span className="px-2 py-0.5 rounded bg-[#2A2140] text-[#A78BFA] font-bold text-[10px]">
                                                    1080p Recorded
                                                </span>
                                            ) : (
                                                <span className="text-[#8A91A3] text-[10px]">No</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#9AA1B2] pt-2">
                        <div className="p-3 bg-[#0D0F14] rounded-xl border border-[#232733]">
                            <p className="font-bold text-[#ECEEF3]">Video Codec</p>
                            <p>H.264 (AVC) • FPS: 30 / 60</p>
                        </div>
                        <div className="p-3 bg-[#0D0F14] rounded-xl border border-[#232733]">
                            <p className="font-bold text-[#ECEEF3]">Audio Codec</p>
                            <p>AAC • 128 Kbps per output</p>
                        </div>
                        <div className="p-3 bg-[#0D0F14] rounded-xl border border-[#232733]">
                            <p className="font-bold text-[#ECEEF3]">Keyframe Interval</p>
                            <p>2 Seconds (Required for HLS chunking)</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Prompt: confirm it's really you (password, plus the 2FA code when two-factor login is on) */}
            {pendingAction && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div
                        className={`bg-[#12141A] rounded-2xl border p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 ${
                            pendingAction === 'reset' ? 'border-[#EF4444]/30' : 'border-[#232733]'
                        }`}
                    >
                        {pendingAction === 'reset' ? (
                            <div className="flex items-center gap-2 text-[#F87171] mb-2 font-bold">
                                <AlertTriangle className="w-5 h-5" />
                                <span>Confirm to reset your stream key</span>
                            </div>
                        ) : (
                            <h3 className="font-bold text-lg text-[#ECEEF3] mb-1">Confirm it's you</h3>
                        )}
                        <p className="text-xs text-[#9AA1B2] mb-4">
                            {pendingAction === 'reset'
                                ? 'The old key stops working immediately and anyone streaming with it is disconnected.'
                                : 'Your key is stored securely, so a fresh key is created and shown once. Update OBS with it.'}{' '}
                            After confirming, key actions are one click for 15 minutes.
                        </p>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                runKeyAction(pendingAction, true);
                            }}
                            className="space-y-3"
                        >
                            <input
                                type="password"
                                placeholder="Your account password"
                                autoComplete="current-password"
                                value={passwordInput}
                                onChange={(e) => setPasswordInput(e.target.value)}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#0D0F14] border border-[#232733] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                                autoFocus
                            />
                            {needsTwoFactor && (
                                <input
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder="6-digit code from your authenticator app"
                                    value={codeInput}
                                    onChange={(e) => setCodeInput(e.target.value.trim())}
                                    className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0D0F14] border border-[#232733] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                            )}
                            {errorMessage && <p className="text-[#F87171] text-xs font-semibold">{errorMessage}</p>}
                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button type="button" onClick={closePrompt} className="px-4 py-2 text-xs font-semibold text-[#9AA1B2] hover:text-[#ECEEF3]">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !passwordInput || (needsTwoFactor && !codeInput)}
                                    className={`px-5 py-2 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 ${
                                        pendingAction === 'reset' ? 'bg-[#DC2626] hover:bg-[#DC2626]' : 'bg-gradient-primary hover:opacity-95'
                                    }`}
                                >
                                    {pendingAction === 'reset' ? 'Reset Key' : 'Show New Key'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
