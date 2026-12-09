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
    const subscription =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        }));

    const json = subscription.toJSON();
    const encoding = (PushManager as any).supportedContentEncodings?.includes('aes128gcm') ? 'aes128gcm' : 'aesgcm';
    await api('/api/push-subscriptions', {
        body: { endpoint: json.endpoint, keys: json.keys, contentEncoding: encoding },
    });
}

/** Unsubscribe this browser and remove it from the server. */
export async function disablePush(): Promise<void> {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await api('/api/push-subscriptions', { method: 'DELETE', body: { endpoint: subscription.endpoint } }).catch(() => {});
    await subscription.unsubscribe();
}
