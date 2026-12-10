import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Code2, Copy, X } from 'lucide-react';

/** iframe snippet for a channel's embeddable player */
export function embedSnippet(embedUrl: string, title: string, muted: boolean, width = 854, height = 480): string {
    const src = muted ? `${embedUrl}?muted=1` : embedUrl;
    return `<iframe src="${src}" width="${width}" height="${height}" style="border:0;max-width:100%;aspect-ratio:16/9;height:auto" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${title.replace(/"/g, '&quot;')}"></iframe>`;
}

const SIZES = [
    { label: '1280 × 720', w: 1280, h: 720 },
    { label: '854 × 480', w: 854, h: 480 },
    { label: '640 × 360', w: 640, h: 360 },
];

/** "Embed" button: opens a modal (a bottom sheet on phones) with the iframe code for this channel's player. */
export default function EmbedCodeButton({ channelSlug, channelName }: { channelSlug: string; channelName: string }) {
    const [open, setOpen] = useState(false);
    const [muted, setMuted] = useState(true);
    const [size, setSize] = useState(1);
    const [copied, setCopied] = useState<'code' | 'link' | null>(null);
    const [showPreview, setShowPreview] = useState(false);
    const titleId = useId();

    const embedUrl = `${window.location.origin}/embed/${encodeURIComponent(channelSlug)}`;
    const { w, h } = SIZES[size];
    const code = embedSnippet(embedUrl, `${channelName} live stream`, muted, w, h);
    const directLink = muted ? `${embedUrl}?muted=1` : embedUrl;

    useEffect(() => {
        if (!open) {
            setShowPreview(false);
            return;
        }
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [open]);

    const copy = async (text: string, what: 'code' | 'link') => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(what);
            setTimeout(() => setCopied(null), 2200);
        } catch {
            window.prompt('Copy this', text);
        }
    };

    const modal = (
        <div
            className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6"
            onClick={() => setOpen(false)}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-[640px] max-h-[92vh] overflow-y-auto bg-[#12141A] border border-[#232733] rounded-t-[18px] sm:rounded-[14px] shadow-2xl"
            >
                {/* Grab handle on phones */}
                <div className="sm:hidden flex justify-center pt-2.5">
                    <span className="w-10 h-1 rounded-full bg-[#2A2F3C]" />
                </div>

                <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-4 sm:pt-5">
                    <div className="min-w-0">
                        <h2 id={titleId} className="text-[17px] font-bold text-[#ECEEF3]">Embed {channelName}</h2>
                        <p className="text-[13px] text-[#8A91A3] mt-0.5">
                            Put this player on any website. It shows the live stream, and an offline card in between.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="shrink-0 w-9 h-9 rounded-[10px] flex items-center justify-center text-[#9AA1B2] hover:bg-[#181B23] hover:text-[#ECEEF3]"
                        aria-label="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="px-5 sm:px-6 py-5 space-y-5">
                    {/* Preview: loads on demand so it doesn't start a second video stream */}
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-[#232733] bg-[#0D0F14]">
                        {showPreview ? (
                            <iframe
                                src={`${embedUrl}?muted=1&preview=1`}
                                title={`${channelName} embed preview`}
                                className="absolute inset-0 w-full h-full border-0"
                                allow="autoplay; fullscreen; picture-in-picture"
                            />
                        ) : (
                            <button
                                type="button"
                                onClick={() => setShowPreview(true)}
                                className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-[#9AA1B2] hover:text-[#ECEEF3] transition group"
                            >
                                <span className="w-12 h-12 rounded-full bg-[#7C3AED] group-hover:bg-[#6D28D9] flex items-center justify-center transition">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                                </span>
                                <span className="text-[13px] font-semibold">Show preview</span>
                            </button>
                        )}
                    </div>

                    {/* Options */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex p-1 rounded-[10px] bg-[#0D0F14] border border-[#232733] w-full sm:w-auto" role="radiogroup" aria-label="Player size">
                            {SIZES.map((s, i) => (
                                <button
                                    key={s.label}
                                    type="button"
                                    role="radio"
                                    aria-checked={size === i}
                                    onClick={() => setSize(i)}
                                    className={`flex-1 sm:flex-none h-8 px-3 rounded-[8px] text-xs font-semibold tabular-nums transition ${
                                        size === i ? 'bg-[#232733] text-[#ECEEF3]' : 'text-[#8A91A3] hover:text-[#ECEEF3]'
                                    }`}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                        <label className="flex items-center gap-2 text-[13px] text-[#9AA1B2] cursor-pointer select-none">
                            <input type="checkbox" checked={muted} onChange={(e) => setMuted(e.target.checked)} className="w-4 h-4 accent-[#7C3AED]" />
                            Start muted
                            <span className="text-[#5A6173] hidden sm:inline">(needed for autoplay)</span>
                        </label>
                    </div>

                    {/* Code */}
                    <div className="space-y-2">
                        <label htmlFor={`${titleId}-code`} className="text-xs font-bold tracking-[0.06em] uppercase text-[#8A91A3]">
                            Embed code
                        </label>
                        <textarea
                            id={`${titleId}-code`}
                            readOnly
                            value={code}
                            onFocus={(e) => e.currentTarget.select()}
                            rows={4}
                            className="w-full text-xs leading-relaxed font-mono p-3 rounded-[10px] bg-[#0D0F14] border border-[#232733] text-[#C9CDD8] resize-none break-all focus:outline-none focus:border-[#7C3AED]"
                        />
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
                        <button
                            type="button"
                            onClick={() => copy(directLink, 'link')}
                            className="h-11 sm:h-10 px-4 rounded-[10px] border border-[#2A2F3C] bg-[#12141A] hover:bg-[#181B23] text-[#ECEEF3] text-sm font-semibold flex items-center justify-center gap-2 transition"
                        >
                            {copied === 'link' ? <Check className="w-4 h-4 text-[#34D399]" /> : <Copy className="w-4 h-4" />}
                            {copied === 'link' ? 'Link copied' : 'Copy player link'}
                        </button>
                        <button
                            type="button"
                            onClick={() => copy(code, 'code')}
                            className="h-11 sm:h-10 px-4 rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-bold flex items-center justify-center gap-2 transition"
                        >
                            {copied === 'code' ? <Check className="w-4 h-4" /> : <Code2 className="w-4 h-4" />}
                            {copied === 'code' ? 'Copied' : 'Copy embed code'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                className="h-10 px-3.5 rounded-[10px] border border-[#2A2F3C] bg-[#12141A] text-[#ECEEF3] hover:bg-[#181B23] font-semibold flex items-center gap-[7px] transition"
            >
                <Code2 className="w-[15px] h-[15px]" />
                Embed
            </button>
            {open && createPortal(modal, document.body)}
        </>
    );
}
