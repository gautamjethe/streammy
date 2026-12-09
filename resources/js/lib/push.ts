import { api } from '@/lib/http';

/** Browser push notifications (go-live alerts) via the service worker at /sw.js. */

export function pushSupported(): boolean {
    return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration(): Promise<ServiceWorkerRegistration> {
    await navigator.serviceWorker.register('/sw.js');
    return navigator.serviceWorker.ready;
}

/** Is this browser currently subscribed? */
export async function currentSubscription(): Promise<PushSubscription | null> {
    if (!pushSupported()) return null;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Ask for permission, subscribe this browser and save it on the server. */
export async function enablePush(publicKey: string): Promise<void> {
    if (!pushSupported()) throw new Error('This browser does not support push notifications.');

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
        throw new Error('Notifications are blocked. Allow them for this site in your browser settings.');
    }

    const reg = await registration();
    const serverKey = urlBase64ToUint8Array(publicKey);

    // A subscription made with an older VAPID key can't receive our pushes: replace it
    let subscription = await reg.pushManager.getSubscription();
    if (subscription && !sameKey(subscription.options.applicationServerKey, serverKey)) {
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
    }

    if (!subscription) {
        try {
            subscription = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: serverKey as BufferSource,
            });
        } catch (e) {
            throw new Error(describeSubscribeError(e));
        }
    }

    const json = subscription.toJSON();
    const encoding = (PushManager as any).supportedContentEncodings?.includes('aes128gcm') ? 'aes128gcm' : 'aesgcm';
    await api('/api/push-subscriptions', {
        body: { endpoint: json.endpoint, keys: json.keys, contentEncoding: encoding },
    });
}

function sameKey(existing: ArrayBuffer | null | undefined, wanted: Uint8Array): boolean {
    if (!existing) return true; // browser doesn't expose it; assume it's fine
    const a = new Uint8Array(existing);
    return a.length === wanted.length && a.every((v, i) => v === wanted[i]);
}

/** Turn the browser's terse subscribe errors into something a viewer can act on. */
function describeSubscribeError(e: unknown): string {
    const name = e instanceof DOMException ? e.name : '';
    const message = e instanceof Error ? e.message : '';
    if (name === 'AbortError' || /push service/i.test(message)) {
        const isBrave = typeof (navigator as any).brave !== 'undefined';
        return isBrave
            ? 'Brave blocks push by default. Turn on Settings → Privacy and security → "Use Google services for push messaging", restart Brave, then try again.'
            : "Your browser couldn't reach its push service. A VPN, firewall or ad-blocking DNS may be blocking it. Try another network or browser.";
    }
    if (name === 'NotAllowedError') return 'Notifications are blocked. Allow them for this site in your browser settings.';
    if (name === 'InvalidStateError') return 'This browser has an old notification setup. Clear site data for this site and try again.';
    return message || 'Could not turn on notifications in this browser.';
}

/** Unsubscribe this browser and remove it from the server. */
export async function disablePush(): Promise<void> {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await api('/api/push-subscriptions', { method: 'DELETE', body: { endpoint: subscription.endpoint } }).catch(() => {});
    await subscription.unsubscribe();
}
