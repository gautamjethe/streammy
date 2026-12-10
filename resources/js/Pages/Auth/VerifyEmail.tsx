import React from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import { MailCheck, Send, LogOut, ArrowRight } from 'lucide-react';

interface VerifyEmailProps {
    email: string;
}

export default function VerifyEmail({ email }: VerifyEmailProps) {
    const { post, processing } = useForm({});

    const resend = (e: React.FormEvent) => {
        e.preventDefault();
        post('/email/verification-notification');
    };

    return (
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title="Verify your email - StreamVerse" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full px-4 py-10 flex items-center justify-center">
                <div className="w-full max-w-md bg-[#12141A] rounded-[14px] border border-[#232733] shadow-2xl p-8 sm:p-10 text-center space-y-6">
                    <div className="w-16 h-16 mx-auto rounded-[14px] bg-[#2A2140] text-[#A78BFA] flex items-center justify-center">
                        <MailCheck className="w-8 h-8" />
                    </div>

                    <div className="space-y-2">
                        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">Verify your email</h1>
                        <p className="text-sm text-[#9AA1B2] leading-relaxed">
                            We sent a verification link to{' '}
                            <strong className="text-[#ECEEF3] break-all">{email}</strong>. Click the link in that
                            email to activate your account. You need a verified email to go live and to chat.
                        </p>
                        <p className="text-xs text-[#8A91A3]">Can't find it? Check your spam folder.</p>
                    </div>

                    <form onSubmit={resend}>
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3 px-6 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Send className="w-4 h-4" />
                            <span>{processing ? 'Sending...' : 'Resend verification email'}</span>
                        </button>
                    </form>

                    <div className="flex items-center justify-between pt-4 border-t border-[#1C1F28] text-xs">
                        <Link href="/dashboard" className="font-bold text-[#A78BFA] hover:underline flex items-center gap-1">
                            I've verified, continue <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="font-semibold text-[#9AA1B2] hover:text-[#ECEEF3] flex items-center gap-1"
                        >
                            <LogOut className="w-3.5 h-3.5" /> Log out
                        </button>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
