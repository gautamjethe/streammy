import { useEffect } from 'react';

/** OBS browser sources: make the page see-through so only the widget shows over the video. */
export function useTransparentBackground(): void {
    useEffect(() => {
        const html = document.documentElement;
        const body = document.body;
        const prev = [html.style.background, body.style.background];
        html.style.background = 'transparent';
        body.style.background = 'transparent';
        return () => {
            html.style.background = prev[0];
            body.style.background = prev[1];
        };
    }, []);
}

/** Overlay options from the URL, e.g. ?fade=30&size=large */
export function overlayParam(name: string): string | null {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get(name);
}
