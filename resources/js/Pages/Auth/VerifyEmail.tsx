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
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title="Verify your email - StreamVerse" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full px-4 py-10 flex items-center justify-center">
                <div className="w-full max-w-md bg-white rounded-3xl border border-[#E9DDFB] shadow-2xl shadow-purple-500/10 p-8 sm:p-10 text-center space-y-6">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-[#EDE3FF] text-[#7C3AED] flex items-center justify-center">
                        <MailCheck className="w-8 h-8" />
                    </div>

                    <div className="space-y-2">
                        <h1 className="text-2xl font-black tracking-tight text-[#211533]">Verify your email</h1>
                        <p className="text-sm text-[#746783] leading-relaxed">
                            We sent a verification link to{' '}
                            <strong className="text-[#211533] break-all">{email}</strong>. Click the link in that
                            email to activate your account. You need a verified email to go live and to chat.
                        </p>
                        <p className="text-xs text-[#9B91A7]">Can't find it? Check your spam folder.</p>
                    </div>

                    <form onSubmit={resend}>
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3 px-6 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-purple-500/25 hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Send className="w-4 h-4" />
                            <span>{processing ? 'Sending...' : 'Resend verification email'}</span>
                        </button>
                    </form>

                    <div className="flex items-center justify-between pt-4 border-t border-[#F5F0FF] text-xs">
                        <Link href="/dashboard" className="font-bold text-[#7C3AED] hover:underline flex items-center gap-1">
                            I've verified, continue <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="font-semibold text-[#746783] hover:text-[#211533] flex items-center gap-1"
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
