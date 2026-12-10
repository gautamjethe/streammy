import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { ShieldCheck, ShieldAlert, Copy, Check, Download, KeyRound } from 'lucide-react';
import { api, errorMessage } from '@/lib/http';

interface Props {
    enabled: boolean;
    recoveryCodesLeft: number | null;
}

type Step = 'idle' | 'password' | 'scan' | 'codes' | 'disable' | 'regenerate';

const inputClass =
    'w-full px-3 py-2.5 text-sm bg-[#0D0F14] border border-[#232733] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED]';
const primaryButton =
    'px-4 py-2 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50 transition';
const secondaryButton =
    'px-4 py-2 bg-[#12141A] border border-[#232733] text-[#9AA1B2] rounded-xl text-xs font-bold hover:bg-[#181B23] transition';

/** Profile → Security: authenticator-app two-factor login with recovery codes. */
export default function TwoFactorSettings({ enabled, recoveryCodesLeft }: Props) {
    const [step, setStep] = useState<Step>('idle');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [useRecovery, setUseRecovery] = useState(false);
    const [qr, setQr] = useState<{ svg: string; secret: string } | null>(null);
    const [codes, setCodes] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const reset = () => {
        setStep('idle');
        setPassword('');
        setCode('');
        setUseRecovery(false);
        setQr(null);
        setError(null);
    };

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try {
            await action();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const startSetup = () =>
        run(async () => {
            const data = await api<{ qr_svg: string; secret: string }>('/profile/two-factor', { body: { password } });
            setQr({ svg: data.qr_svg, secret: data.secret });
            setPassword('');
            setStep('scan');
        });

    const confirmSetup = () =>
        run(async () => {
            const data = await api<{ recovery_codes: string[] }>('/profile/two-factor/confirm', { body: { code } });
            setCodes(data.recovery_codes);
            setCode('');
            setStep('codes');
        });

    const regenerate = () =>
        run(async () => {
            const data = await api<{ recovery_codes: string[] }>('/profile/two-factor/recovery-codes', { body: { password } });
            setCodes(data.recovery_codes);
            setPassword('');
            setStep('codes');
        });

    const disable = () =>
        run(async () => {
            await api('/profile/two-factor', {
                method: 'DELETE',
                body: useRecovery ? { password, recovery_code: code } : { password, code },
            });
            reset();
            router.reload();
        });

    const finish = () => {
        setCodes([]);
        reset();
        router.reload();
    };

    const codesText = codes.join('\n');
    const copyCodes = async () => {
        await navigator.clipboard.writeText(codesText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    const downloadCodes = () => {
        const blob = new Blob([`Recovery codes (each works once):\n\n${codesText}\n`], { type: 'text/plain' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'recovery-codes.txt';
        link.click();
        URL.revokeObjectURL(link.href);
    };

    return (
        <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 md:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-[#1C1F28]">
                <div className={`p-2.5 rounded-xl ${enabled ? 'bg-[#0F2A1C] text-[#4ADE80]' : 'bg-[#2A2140] text-[#A78BFA]'}`}>
                    {enabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                </div>
                <div className="flex-1">
                    <h2 className="text-lg font-bold text-[#ECEEF3]">Two-Factor Login</h2>
                    <p className="text-xs text-[#9AA1B2]">
                        Ask for a code from an authenticator app (Google Authenticator, Authy, 1Password...) when you log in.
                    </p>
                </div>
                <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        enabled ? 'bg-[#0F2A1C] text-[#4ADE80]' : 'bg-[#181B23] text-[#9AA1B2]'
                    }`}
                >
                    {enabled ? 'On' : 'Off'}
                </span>
            </div>

            {error && (
                <div className="px-3 py-2 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#F87171] text-xs font-semibold">
                    {error}
                </div>
            )}

            {step === 'idle' && (
                <div className="flex flex-wrap items-center gap-3">
                    {enabled ? (
                        <>
                            <p className="text-xs text-[#9AA1B2] flex-1 min-w-[200px]">
                                {recoveryCodesLeft !== null && (
                                    <>
                                        <span className={recoveryCodesLeft <= 2 ? 'text-[#F87171] font-bold' : 'font-semibold text-[#ECEEF3]'}>
                                            {recoveryCodesLeft} recovery codes left.
                                        </span>{' '}
                                    </>
                                )}
                                Use one if you lose your phone.
                            </p>
                            <button type="button" className={secondaryButton} onClick={() => setStep('regenerate')}>
                                New recovery codes
                            </button>
                            <button
                                type="button"
                                className="px-4 py-2 bg-[#12141A] border border-[#EF4444]/40 text-[#F87171] rounded-xl text-xs font-bold hover:bg-[#2A1215] transition"
                                onClick={() => setStep('disable')}
                            >
                                Turn off
                            </button>
                        </>
                    ) : (
                        <button type="button" className={primaryButton} onClick={() => setStep('password')}>
                            Turn on two-factor login
                        </button>
                    )}
                </div>
            )}

            {(step === 'password' || step === 'regenerate') && (
                <form
                    className="space-y-3 max-w-sm"
                    onSubmit={(e) => {
                        e.preventDefault();
                        step === 'password' ? startSetup() : regenerate();
                    }}
                >
                    <label className="block text-xs font-bold text-[#ECEEF3]">Confirm your password</label>
                    <input type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                    {step === 'regenerate' && <p className="text-[11px] text-[#9AA1B2]">Your old recovery codes will stop working.</p>}
                    <div className="flex gap-2">
                        <button type="submit" disabled={busy || !password} className={primaryButton}>
                            Continue
                        </button>
                        <button type="button" onClick={reset} className={secondaryButton}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {step === 'scan' && qr && (
                <form
                    className="grid md:grid-cols-[auto,1fr] gap-6 items-start"
                    onSubmit={(e) => {
                        e.preventDefault();
                        confirmSetup();
                    }}
                >
                    <div className="p-3 bg-[#12141A] border border-[#232733] rounded-2xl w-fit" dangerouslySetInnerHTML={{ __html: qr.svg }} />
                    <div className="space-y-3">
                        <ol className="text-xs text-[#ECEEF3] space-y-1.5 list-decimal list-inside">
                            <li>Open your authenticator app and scan this QR code.</li>
                            <li>Can't scan? Enter this key instead:</li>
                        </ol>
                        <code className="block px-3 py-2 rounded-xl bg-[#0D0F14] border border-[#232733] text-xs font-mono break-all select-all">
                            {qr.secret.replace(/(.{4})/g, '$1 ').trim()}
                        </code>
                        <label className="block text-xs font-bold text-[#ECEEF3] pt-1">Type the 6-digit code the app shows</label>
                        <input
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            autoFocus
                            maxLength={6}
                            value={code}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                            className={`${inputClass} max-w-[10rem] tracking-[0.3em] font-mono`}
                        />
                        <div className="flex gap-2">
                            <button type="submit" disabled={busy || code.length !== 6} className={primaryButton}>
                                Turn on
                            </button>
                            <button type="button" onClick={reset} className={secondaryButton}>
                                Cancel
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {step === 'codes' && (
                <div className="space-y-3">
                    <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#2A2010] border border-[#F59E0B]/30 text-xs text-[#FCD34D]">
                        <KeyRound className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                            <strong>Save these recovery codes now.</strong> They are shown only once. Each code lets you log in one time if
                            you lose your phone.
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 max-w-sm p-4 rounded-2xl bg-[#0D0F14] border border-[#232733] font-mono text-sm">
                        {codes.map((c) => (
                            <span key={c}>{c}</span>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={copyCodes} className={`${secondaryButton} inline-flex items-center gap-1.5`}>
                            {copied ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                            {copied ? 'Copied' : 'Copy'}
                        </button>
                        <button type="button" onClick={downloadCodes} className={`${secondaryButton} inline-flex items-center gap-1.5`}>
                            <Download className="w-3.5 h-3.5" />
                            Download
                        </button>
                        <button type="button" onClick={finish} className={primaryButton}>
                            I saved them
                        </button>
                    </div>
                </div>
            )}

            {step === 'disable' && (
                <form
                    className="space-y-3 max-w-sm"
                    onSubmit={(e) => {
                        e.preventDefault();
                        disable();
                    }}
                >
                    <label className="block text-xs font-bold text-[#ECEEF3]">Password</label>
                    <input type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
                    <label className="block text-xs font-bold text-[#ECEEF3]">
                        {useRecovery ? 'Recovery code' : '6-digit code from your app'}
                    </label>
                    <input
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        autoComplete="one-time-code"
                        className={`${inputClass} font-mono`}
                    />
                    <button type="button" onClick={() => setUseRecovery(!useRecovery)} className="text-[11px] font-bold text-[#A78BFA] hover:underline">
                        {useRecovery ? 'Use a code from the app instead' : 'Lost your phone? Use a recovery code'}
                    </button>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={busy || !password || !code}
                            className="px-4 py-2 bg-[#DC2626] text-white rounded-xl text-xs font-bold hover:bg-[#B91C1C] disabled:opacity-50 transition"
                        >
                            Turn off two-factor login
                        </button>
                        <button type="button" onClick={reset} className={secondaryButton}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}
