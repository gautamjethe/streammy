import React, { useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { Channel } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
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
}

export default function StreamSettings({
    channel,
    maskedKey: initialMaskedKey,
    rtmpServerUrl,
    obsPaths,
}: StreamSettingsProps) {
    const [revealedKey, setRevealedKey] = useState<string | null>(null);
    const [passwordModalOpen, setPasswordModalOpen] = useState(false);
    const [regenModalOpen, setRegenModalOpen] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [copiedKey, setCopiedKey] = useState(false);
    const [copiedRtmp, setCopiedRtmp] = useState(false);
    const [copiedObsKey, setCopiedObsKey] = useState(false);

    // Reveal Key Handler
    const handleRevealKey = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setErrorMessage(null);

        try {
            const res = await fetch('/dashboard/reveal-key', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ password: passwordInput }),
            });

            const data = await res.json();
            if (!res.ok) {
                setErrorMessage(data.message || 'Incorrect password.');
            } else {
                setRevealedKey(data.stream_key);
                setPasswordModalOpen(false);
                setPasswordInput('');
            }
        } catch (err) {
            setErrorMessage('Network error revealing key.');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Regenerate Key Handler
    const handleRegenerateKey = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setErrorMessage(null);

        try {
            const res = await fetch('/dashboard/regenerate-key', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ password: passwordInput }),
            });

            const data = await res.json();
            if (!res.ok) {
                setErrorMessage(data.message || 'Incorrect password verification.');
            } else {
                setRevealedKey(data.stream_key);
                setRegenModalOpen(false);
                setPasswordInput('');
            }
        } catch (err) {
            setErrorMessage('Network error regenerating key.');
        } finally {
            setIsSubmitting(false);
        }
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
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Key className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Ingest Credentials</h2>
                            <p className="text-xs text-[#746783]">
                                MediaMTX RTMP ingest credentials. Never share your stream key publicly!
                            </p>
                        </div>
                    </div>

                    {/* OBS Quick-Start Card */}
                    <div className="p-5 rounded-2xl bg-[#F5F0FF] border-2 border-[#C084FC]/50 space-y-4 shadow-sm">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-[#7C3AED]" />
                            <h3 className="font-extrabold text-sm text-[#211533]">
                                OBS Studio Quick-Setup (Required for Live Playback)
                            </h3>
                            <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#7C3AED] text-white">
                                Ready for OBS
                            </span>
                        </div>
                        <p className="text-xs text-[#746783] leading-relaxed">
                            In OBS Studio, go to <strong>Settings &gt; Stream</strong>, select <strong>Custom...</strong>, and paste the exact values below:
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                            {/* 1. OBS Server */}
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-[#211533] uppercase">
                                    1. OBS "Server" field:
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={rtmpServerUrl}
                                        readOnly
                                        className="flex-1 px-3 py-2 text-xs bg-white border border-[#E9DDFB] rounded-xl font-mono text-[#211533]"
                                    />
                                    <button
                                        onClick={() => copyToClipboard(rtmpServerUrl, 'rtmp')}
                                        className="px-3 py-2 bg-white border border-[#E9DDFB] hover:bg-[#EDE3FF] rounded-xl text-xs font-bold text-[#7C3AED] transition shadow-sm"
                                        title="Copy Server URL"
                                    >
                                        {copiedRtmp ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                </div>
                            </div>

                            {/* 2. OBS Stream Key */}
                            <div className="space-y-1">
                                <label className="block text-[11px] font-bold text-[#211533] uppercase">
                                    2. OBS "Stream Key" field (Path + Key):
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={revealedKey ? `${channel.slug}_1080?key=${revealedKey}` : `${channel.slug}_1080?key=${initialMaskedKey}`}
                                        readOnly
                                        className="flex-1 px-3 py-2 text-xs bg-white border border-[#E9DDFB] rounded-xl font-mono text-[#211533]"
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
                                            onClick={() => setPasswordModalOpen(true)}
                                            className="px-3.5 py-2 bg-[#7C3AED] text-white rounded-xl text-xs font-bold shadow hover:bg-[#6D28D9] transition shrink-0"
                                        >
                                            Reveal Key
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="p-3 bg-white/80 rounded-xl border border-[#E9DDFB] text-[11px] text-[#746783] leading-normal flex items-start gap-2">
                            <Info className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                            <span>
                                <strong>Why this format?</strong> MediaMTX serves live HLS playback at <code className="text-[#7C3AED] font-bold">https://stream.nodez.in/{channel.slug}_1080/index.m3u8</code>. Prefixing your stream key with <code className="text-[#7C3AED] font-bold">{channel.slug}_1080?key=</code> tells OBS to publish directly to your channel's 1080p feed so the web player can start streaming immediately.
                            </span>
                        </div>
                    </div>

                    <div className="space-y-4">
                        {/* RTMP Server URL */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                RTMP Server URL (OBS "Server" field)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={rtmpServerUrl}
                                    readOnly
                                    className="flex-1 px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-mono text-[#211533]"
                                />
                                <button
                                    onClick={() => copyToClipboard(rtmpServerUrl, 'rtmp')}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] hover:bg-[#EDE3FF] rounded-xl text-xs font-bold text-[#7C3AED] transition"
                                >
                                    {copiedRtmp ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                                    <span>{copiedRtmp ? 'Copied' : 'Copy'}</span>
                                </button>
                            </div>
                        </div>

                        {/* Stream Key */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Stream Key (OBS "Stream Key" field)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={revealedKey || initialMaskedKey}
                                    readOnly
                                    className="flex-1 px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-mono text-[#211533]"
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
                                        onClick={() => setPasswordModalOpen(true)}
                                        className="flex items-center gap-1.5 px-4 py-2.5 bg-[#F5F0FF] border border-[#E9DDFB] hover:bg-[#EDE3FF] rounded-xl text-xs font-bold text-[#7C3AED] transition"
                                    >
                                        <Eye className="w-4 h-4" />
                                        <span>Reveal Key</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => setRegenModalOpen(true)}
                                    className="p-2.5 bg-[#FAF8FF] border border-[#E9DDFB] hover:bg-[#EF4444]/10 rounded-xl text-[#746783] hover:text-[#EF4444] transition"
                                    title="Regenerate Stream Key"
                                >
                                    <RotateCw className="w-4 h-4" />
                                </button>
                            </div>
                            <p className="text-[11px] text-[#9B91A7] mt-1">
                                Secure hash stored in database. The raw key is never stored in plaintext.
                            </p>
                        </div>
                    </div>
                </div>

                {/* 4 OBS OUTPUTS CONFIGURATION GUIDE */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Tv className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">4-Quality OBS Output Configuration</h2>
                            <p className="text-xs text-[#746783]">
                                StreamVerse supports 4 independent streaming feeds without server transcoding delay.
                            </p>
                        </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F5F0FF] border border-[#E9DDFB] flex items-start gap-3 text-xs text-[#746783] leading-relaxed">
                        <Info className="w-5 h-5 text-[#7C3AED] shrink-0 mt-0.5" />
                        <div>
                            <p className="font-bold text-[#211533]">Broadcaster Notice:</p>
                            <p>
                                Broadcast using OBS Studio with multiple RTMP outputs (or plugins like "Multiple RTMP outputs") pointing to the paths below. All 4 feeds authenticate with your single channel stream key. Publishing 4 simultaneous streams increases your local CPU and upload bandwidth requirements accordingly.
                            </p>
                        </div>
                    </div>

                    {/* Table of 4 qualities */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF8FF] text-[#211533] uppercase font-extrabold border-y border-[#E9DDFB]">
                                <tr>
                                    <th className="py-3 px-4">Quality Tier</th>
                                    <th className="py-3 px-4">Publish Path (Stream Key / URL)</th>
                                    <th className="py-3 px-4">Resolution</th>
                                    <th className="py-3 px-4">Video Bitrate</th>
                                    <th className="py-3 px-4">Audio Bitrate</th>
                                    <th className="py-3 px-4">VOD Recording</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F5F0FF]">
                                {obsPaths.map((p) => (
                                    <tr key={p.quality} className="hover:bg-[#FAF8FF] transition">
                                        <td className="py-3 px-4 font-extrabold text-[#7C3AED]">
                                            {p.quality}
                                        </td>
                                        <td className="py-3 px-4 font-mono font-bold text-[#211533]">
                                            {p.path}
                                        </td>
                                        <td className="py-3 px-4 text-[#746783]">{p.resolution}</td>
                                        <td className="py-3 px-4 text-[#746783]">{p.bitrate}</td>
                                        <td className="py-3 px-4 text-[#746783]">{p.audioBitrate}</td>
                                        <td className="py-3 px-4">
                                            {p.quality === '1080p' ? (
                                                <span className="px-2 py-0.5 rounded bg-[#EDE3FF] text-[#7C3AED] font-bold text-[10px]">
                                                    1080p Recorded
                                                </span>
                                            ) : (
                                                <span className="text-[#9B91A7] text-[10px]">No</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#746783] pt-2">
                        <div className="p-3 bg-[#FAF8FF] rounded-xl border border-[#E9DDFB]">
                            <p className="font-bold text-[#211533]">Video Codec</p>
                            <p>H.264 (AVC) • FPS: 30 / 60</p>
                        </div>
                        <div className="p-3 bg-[#FAF8FF] rounded-xl border border-[#E9DDFB]">
                            <p className="font-bold text-[#211533]">Audio Codec</p>
                            <p>AAC • 128 Kbps per output</p>
                        </div>
                        <div className="p-3 bg-[#FAF8FF] rounded-xl border border-[#E9DDFB]">
                            <p className="font-bold text-[#211533]">Keyframe Interval</p>
                            <p>2 Seconds (Required for HLS chunking)</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal: Reveal Stream Key (Requires Password Verification) */}
            {passwordModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95">
                        <h3 className="font-extrabold text-lg text-[#211533] mb-1">Verify Password to Reveal Key</h3>
                        <p className="text-xs text-[#746783] mb-4">
                            For security reasons, please confirm your current account password to view your unmasked stream key.
                        </p>
                        <form onSubmit={handleRevealKey} className="space-y-4">
                            <input
                                type="password"
                                placeholder="Your account password"
                                value={passwordInput}
                                onChange={(e) => setPasswordInput(e.target.value)}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                                autoFocus
                            />
                            {errorMessage && (
                                <p className="text-[#EF4444] text-xs font-semibold">{errorMessage}</p>
                            )}
                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => (setPasswordModalOpen(false), setPasswordInput(''), setErrorMessage(null))}
                                    className="px-4 py-2 text-xs font-semibold text-[#746783] hover:text-[#211533]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !passwordInput}
                                    className="px-5 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md hover:opacity-95 disabled:opacity-50"
                                >
                                    Verify & Reveal
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Regenerate Stream Key (Warning) */}
            {regenModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl border border-[#EF4444]/30 p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95">
                        <div className="flex items-center gap-2 text-[#EF4444] mb-2 font-bold">
                            <AlertTriangle className="w-5 h-5" />
                            <span>Warning: Invalidate Stream Key</span>
                        </div>
                        <p className="text-xs text-[#746783] mb-4">
                            Regenerating your key will immediately invalidate your existing key. Any active broadcasts will terminate until you update your OBS configuration.
                        </p>
                        <form onSubmit={handleRegenerateKey} className="space-y-4">
                            <input
                                type="password"
                                placeholder="Confirm account password to proceed"
                                value={passwordInput}
                                onChange={(e) => setPasswordInput(e.target.value)}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#EF4444]"
                                required
                            />
                            {errorMessage && (
                                <p className="text-[#EF4444] text-xs font-semibold">{errorMessage}</p>
                            )}
                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => (setRegenModalOpen(false), setPasswordInput(''), setErrorMessage(null))}
                                    className="px-4 py-2 text-xs font-semibold text-[#746783]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !passwordInput}
                                    className="px-5 py-2 bg-[#EF4444] text-white text-xs font-bold rounded-xl shadow-md hover:bg-[#DC2626] disabled:opacity-50"
                                >
                                    Regenerate Key
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
