import React, { useEffect, useRef, useState } from 'react';
import { Check, Code2, Copy, X } from 'lucide-react';

/** iframe snippet for a channel's embeddable player */
export function embedSnippet(embedUrl: string, title: string, muted: boolean): string {
    const src = muted ? `${embedUrl}?muted=1` : embedUrl;
    return `<iframe src="${src}" width="854" height="480" style="border:0;max-width:100%;aspect-ratio:16/9;height:auto" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${title.replace(/"/g, '&quot;')}"></iframe>`;
}

/** "Embed" button: shows the iframe code that puts this channel's player on another website. */
export default function EmbedCodeButton({ channelSlug, channelName }: { channelSlug: string; channelName: string }) {
    const [open, setOpen] = useState(false);
    const [muted, setMuted] = useState(true);
    const [copied, setCopied] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    const embedUrl = `${window.location.origin}/embed/${encodeURIComponent(channelSlug)}`;
    const code = embedSnippet(embedUrl, `${channelName} live stream`, muted);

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

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            window.prompt('Copy the embed code', code);
        }
    };

    return (
        <div ref={ref} className="relative">
            <button
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-white border border-[#E9DDFB] hover:bg-[#F5F0FF] rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold text-[#746783] hover:text-[#7C3AED] transition shadow-sm"
            >
                <Code2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Embed</span>
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-2 w-[min(92vw,380px)] bg-white rounded-2xl border border-[#E9DDFB] shadow-2xl p-4 z-40 space-y-3">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-extrabold text-[#211533]">Embed this channel</p>
                        <button onClick={() => setOpen(false)} className="p-1 text-[#9B91A7] hover:text-[#211533]" aria-label="Close">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <p className="text-xs text-[#746783]">
                        Paste this into any website. It always shows {channelName}'s live stream, and an offline card in between.
                    </p>
                    <textarea
                        readOnly
                        value={code}
                        onFocus={(e) => e.currentTarget.select()}
                        rows={4}
                        aria-label="Embed code"
                        className="w-full text-[11px] font-mono p-2.5 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] text-[#211533] resize-none"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#746783]">
                        <input type="checkbox" checked={muted} onChange={(e) => setMuted(e.target.checked)} className="accent-[#7C3AED]" />
                        Start muted (browsers only autoplay muted video)
                    </label>
                    <button
                        onClick={copy}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition"
                    >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy embed code'}
                    </button>
                </div>
            )}
        </div>
    );
}
