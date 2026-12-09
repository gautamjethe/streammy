import { router } from '@inertiajs/react';

/**
 * Where did the viewer come from? Used for the streamer's "traffic sources" analytics.
 * Inertia navigations don't change document.referrer, so the previous in-app path is tracked here.
 */
const PREV_KEY = 'sv_prev_path';
const CURRENT_KEY = 'sv_current_path';

export function trackNavigation(): void {
    router.on('navigate', (event) => {
        const path = new URL(event.detail.page.url, window.location.origin).pathname;
        const current = sessionStorage.getItem(CURRENT_KEY);
        if (current !== path) {
            if (current) sessionStorage.setItem(PREV_KEY, current);
            sessionStorage.setItem(CURRENT_KEY, path);
        }
    });
}

function classifyInternalPath(path: string): string {
    if (path === '/' || path === '') return 'home';
    if (path.startsWith('/browse')) return 'browse';
    if (path.startsWith('/following')) return 'following';
    if (path.startsWith('/categor')) return 'category';
    if (path.startsWith('/channel/')) return 'channel';
    if (path.startsWith('/videos/')) return 'video';
    if (path.startsWith('/stream/') || path.startsWith('/watch/')) return 'stream';
    if (path.startsWith('/search')) return 'search';
    return 'direct';
}

/** e.g. "home", "browse", "notification", "external:twitter.com" or "direct". */
export function currentTrafficSource(): string {
    const params = new URLSearchParams(window.location.search);
    if (params.get('ref') === 'notification') return 'notification';

    const previous = sessionStorage.getItem(PREV_KEY);
    if (previous) return classifyInternalPath(previous);

    if (document.referrer) {
        try {
            const referrer = new URL(document.referrer);
            if (referrer.origin !== window.location.origin) {
                return `external:${referrer.hostname.toLowerCase()}`;
            }
            return classifyInternalPath(referrer.pathname);
        } catch {
            // unreadable referrer
        }
    }

    return 'direct';
}
