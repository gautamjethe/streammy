import './bootstrap';
import '../css/app.css';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import { ConfirmHost } from '@/Components/ConfirmModal';
import { trackNavigation } from '@/lib/trafficSource';

trackNavigation();

const appName = window.document.getElementsByTagName('title')[0]?.innerText || 'StreamVerse';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => {
        const pages = import.meta.glob('./Pages/**/*.tsx', { eager: true });
        const page = pages[`./Pages/${name}.tsx`];
        if (!page) {
            throw new Error(`Page ./Pages/${name}.tsx not found.`);
        }
        return page;
    },
    setup({ el, App, props }) {
        const root = createRoot(el);
        root.render(
            <>
                <App {...props} />
                <ConfirmHost />
            </>,
        );
    },
    progress: {
        color: '#A78BFA',
        showSpinner: true,
    },
});
