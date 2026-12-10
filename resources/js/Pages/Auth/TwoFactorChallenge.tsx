import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import { ShieldCheck } from 'lucide-react';

/** Login step 2: the code from the authenticator app, or a recovery code. */
export default function TwoFactorChallenge() {
    const [useRecovery, setUseRecovery] = useState(false);
    const form = useForm({ code: '', recovery_code: '' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => (useRecovery ? { recovery_code: data.recovery_code } : { code: data.code }));
        form.post('/two-factor-challenge', { onError: () => form.reset() });
    };

    const error = useRecovery ? form.errors.recovery_code : form.errors.code;

    return (
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title="Two-factor login" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full px-4 py-10 flex items-center justify-center">
                <form
                    onSubmit={submit}
                    className="w-full max-w-md bg-[#12141A] rounded-[14px] border border-[#232733] shadow-2xl p-8 sm:p-10 space-y-6"
                >
                    <div className="text-center space-y-3">
                        <div className="w-16 h-16 mx-auto rounded-[14px] bg-[#2A2140] text-[#A78BFA] flex items-center justify-center">
                            <ShieldCheck className="w-8 h-8" />
                        </div>
                        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">Two-factor login</h1>
                        <p className="text-sm text-[#9AA1B2]">
                            {useRecovery
                                ? 'Enter one of the recovery codes you saved when you turned on two-factor login.'
                                : 'Open your authenticator app and enter the 6-digit code for this account.'}
                        </p>
                    </div>

                    {useRecovery ? (
                        <input
                            key="recovery"
                            autoFocus
                            autoComplete="off"
                            placeholder="xxxxx-xxxxx"
                            value={form.data.recovery_code}
                            onChange={(e) => form.setData('recovery_code', e.target.value)}
                            className="w-full px-4 py-3 text-center text-lg font-mono bg-[#0D0F14] border border-[#232733] rounded-[14px] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                    ) : (
                        <input
                            key="code"
                            autoFocus
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            placeholder="000000"
                            value={form.data.code}
                            onChange={(e) => form.setData('code', e.target.value.replace(/\D/g, ''))}
                            className="w-full px-4 py-3 text-center text-2xl tracking-[0.5em] font-mono bg-[#0D0F14] border border-[#232733] rounded-[14px] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                    )}

                    {error && <p className="text-xs font-semibold text-[#F87171] text-center">{error}</p>}

                    <button
                        type="submit"
                        disabled={form.processing || (useRecovery ? !form.data.recovery_code : form.data.code.length !== 6)}
                        className="w-full py-3 bg-gradient-primary text-white rounded-[14px] text-sm font-bold shadow-lg hover:opacity-95 disabled:opacity-50 transition"
                    >
                        Log in
                    </button>

                    <div className="flex items-center justify-between text-xs">
                        <button type="button" onClick={() => setUseRecovery(!useRecovery)} className="font-bold text-[#A78BFA] hover:underline">
                            {useRecovery ? 'Use the code from my app' : 'Lost your phone? Use a recovery code'}
                        </button>
                        <Link href="/login" className="text-[#9AA1B2] hover:underline">
                            Start over
                        </Link>
                    </div>
                </form>
            </main>

            <Footer />
        </div>
    );
}
