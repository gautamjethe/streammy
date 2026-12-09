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
    });
    echoKey = cacheKey;

    return echo;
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
