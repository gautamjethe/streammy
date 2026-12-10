import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { CheckCircle2, AlertCircle, AlertTriangle, X } from 'lucide-react';

export default function FlashMessage() {
    const { flash } = usePage<PageProps>().props;
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        if (flash?.success || flash?.error || flash?.warning) {
            setVisible(true);
            const timer = setTimeout(() => setVisible(false), 5000);
            return () => clearTimeout(timer);
        }
    }, [flash]);

    if (!visible || (!flash?.success && !flash?.error && !flash?.warning)) {
        return null;
    }

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md animate-in slide-in-from-bottom-5 duration-300">
            {flash.success && (
                <div className="flex items-center gap-3 bg-[#12141A] border border-[#232733] text-[#ECEEF3] px-4 py-3 rounded-xl shadow-lg border-l-4 border-l-[#16A34A]">
                    <CheckCircle2 className="w-5 h-5 text-[#4ADE80] shrink-0" />
                    <p className="text-sm font-medium flex-1">{flash.success}</p>
                    <button onClick={() => setVisible(false)} className="text-[#8A91A3] hover:text-[#ECEEF3]">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}
            {flash.error && (
                <div className="flex items-center gap-3 bg-[#12141A] border border-[#232733] text-[#ECEEF3] px-4 py-3 rounded-xl shadow-lg border-l-4 border-l-[#EF4444]">
                    <AlertCircle className="w-5 h-5 text-[#F87171] shrink-0" />
                    <p className="text-sm font-medium flex-1">{flash.error}</p>
                    <button onClick={() => setVisible(false)} className="text-[#8A91A3] hover:text-[#ECEEF3]">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}
            {flash.warning && (
                <div className="flex items-center gap-3 bg-[#12141A] border border-[#232733] text-[#ECEEF3] px-4 py-3 rounded-xl shadow-lg border-l-4 border-l-[#F59E0B]">
                    <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0" />
                    <p className="text-sm font-medium flex-1">{flash.warning}</p>
                    <button onClick={() => setVisible(false)} className="text-[#8A91A3] hover:text-[#ECEEF3]">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}
        </div>
    );
}
