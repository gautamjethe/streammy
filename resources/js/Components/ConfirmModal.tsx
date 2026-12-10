import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';

export interface ConfirmOptions {
    title: string;
    message?: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    // "danger" = red confirm button (destructive actions), "primary" = purple theme button
    variant?: 'danger' | 'primary';
}

interface PendingConfirm extends ConfirmOptions {
    resolve: (confirmed: boolean) => void;
}

let openConfirm: ((pending: PendingConfirm) => void) | null = null;

/**
 * Themed replacement for window.confirm().
 *
 *   if (await confirmDialog({ title: 'End stream?', variant: 'danger' })) { ... }
 *
 * Resolves true when the user confirms, false when they cancel / close / press Esc.
 */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
    return new Promise((resolve) => {
        if (!openConfirm) {
            console.warn('ConfirmHost is not mounted; treating the confirmation as cancelled.');
            resolve(false);
            return;
        }
        openConfirm({ ...options, resolve });
    });
}

/** Mount once at the app root (see app.tsx). Renders the modal for confirmDialog(). */
export function ConfirmHost() {
    const [pending, setPending] = useState<PendingConfirm | null>(null);
    const confirmButtonRef = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
        openConfirm = (next) => {
            // A newer request replaces an unanswered one (counts as cancelled)
            setPending((prev) => {
                prev?.resolve(false);
                return next;
            });
        };
        return () => {
            openConfirm = null;
        };
    }, []);

    const close = useCallback(
        (result: boolean) => {
            setPending((prev) => {
                prev?.resolve(result);
                return null;
            });
        },
        [],
    );

    // Esc cancels, focus the confirm button when opened
    useEffect(() => {
        if (!pending) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                close(false);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        confirmButtonRef.current?.focus();

        return () => document.removeEventListener('keydown', onKeyDown);
    }, [pending, close]);

    if (!pending) return null;

    const isDanger = (pending.variant ?? 'primary') === 'danger';

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) close(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
        >
            <div className="relative w-full max-w-sm bg-[#12141A] rounded-2xl border border-[#232733] shadow-2xl p-6 text-center">
                <button
                    type="button"
                    onClick={() => close(false)}
                    className="absolute top-3 right-3 p-1.5 rounded-full text-[#8A91A3] hover:text-[#ECEEF3] hover:bg-[#181B23] transition"
                    aria-label="Close"
                >
                    <X className="w-4 h-4" />
                </button>

                <div
                    className={`mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center ${
                        isDanger ? 'bg-[#2A1215] text-[#F87171]' : 'bg-[#2A2140] text-[#A78BFA]'
                    }`}
                >
                    {isDanger ? <AlertTriangle className="w-7 h-7" /> : <Info className="w-7 h-7" />}
                </div>

                <h3 id="confirm-modal-title" className="font-bold text-lg text-[#ECEEF3]">
                    {pending.title}
                </h3>
                {pending.message && (
                    <p className="mt-1.5 text-sm text-[#9AA1B2] leading-relaxed">{pending.message}</p>
                )}

                <div className="mt-6 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => close(false)}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-[#181B23] hover:bg-[#2A2140] text-[#ECEEF3] text-sm font-bold transition"
                    >
                        {pending.cancelText ?? 'Cancel'}
                    </button>
                    <button
                        ref={confirmButtonRef}
                        type="button"
                        onClick={() => close(true)}
                        className={`flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-bold shadow-md transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                            isDanger
                                ? 'bg-[#DC2626] hover:bg-[#B91C1C] focus:ring-[#EF4444]'
                                : 'bg-[#7C3AED] hover:bg-[#6D28D9] focus:ring-[#7C3AED]'
                        }`}
                    >
                        {pending.confirmText ?? 'Confirm'}
                    </button>
                </div>
            </div>
        </div>
    );
}
