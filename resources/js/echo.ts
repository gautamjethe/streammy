import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

export interface ReverbClientConfig {
    key: string;
    host?: string | null;
    port?: number | string | null;
    scheme?: string | null;
}

let echo: Echo<'reverb'> | null = null;
let echoKey = '';
const channelRefs = new Map<string, number>();

/**
 * One shared Laravel Echo (Reverb) connection for the whole page.
 * Host / port / scheme come from the server at runtime, so the same build works on any domain.
 * When they are not set, the website's own origin is used (the web server proxies wss://site/app to Reverb).
 */
export function getEcho(config?: ReverbClientConfig | null): Echo<'reverb'> | null {
    if (!config?.key || typeof window === 'undefined') return null;

    const cacheKey = JSON.stringify(config);
    if (echo && echoKey === cacheKey) return echo;

    const scheme = config.scheme || (window.location.protocol === 'https:' ? 'https' : 'http');
    const host = config.host || window.location.hostname;
    const defaultPort = scheme === 'https' ? 443 : 80;
    const port = Number(config.port || (config.host ? defaultPort : window.location.port) || defaultPort);

    (window as any).Pusher = Pusher;
    // Debug switch for connection problems: run localStorage.setItem('debugEcho', '1') in the console and reload
    try {
        Pusher.logToConsole = window.localStorage.getItem('debugEcho') === '1';
    } catch {
        // storage blocked: leave logging off
    }

    echo?.disconnect();
    channelRefs.clear();
    echo = new Echo({
        broadcaster: 'reverb',
        key: config.key,
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS: scheme === 'https',
        enabledTransports: ['ws', 'wss'],
        // Private channels (the user's own notifications). Reads the CSRF token at the moment of
        // authorising, so it is never stale after logging in or out without a full page load.
        authorizer: (channel: { name: string }) => ({
            authorize: (socketId: string, callback: (error: Error | null, data: any) => void) => {
                fetch('/broadcasting/auth', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        ...csrfHeaders(),
                    },
                    body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
                })
                    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Channel auth failed (${r.status})`))))
                    .then((data) => callback(null, data))
                    .catch((error) => callback(error, null));
            },
        }),
    });
    echoKey = cacheKey;

    return echo;
}

function csrfHeaders(): Record<string, string> {
    const cookie = document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='));
    if (cookie) return { 'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) };
    return { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '' };
}

/** Subscribe to a public channel. Several components can share it; call leaveChannel() when done. */
export function joinChannel(instance: Echo<'reverb'>, name: string) {
    channelRefs.set(name, (channelRefs.get(name) ?? 0) + 1);
    return instance.channel(name);
}

/** Unsubscribe from the channel once the last component using it is gone. */
export function leaveChannel(instance: Echo<'reverb'>, name: string) {
    const remaining = (channelRefs.get(name) ?? 1) - 1;
    if (remaining <= 0) {
        channelRefs.delete(name);
        instance.leave(name);
    } else {
        channelRefs.set(name, remaining);
    }
}
