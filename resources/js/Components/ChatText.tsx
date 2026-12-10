import React, { Fragment, useMemo } from 'react';
import { Emote } from '@/types';

/** Same rule as the server: @ + 3-30 letters, digits, "-" or "_", not glued to a word before it */
const MENTION = /^@([A-Za-z0-9_-]{3,30})(.*)$/s;

/** Lookup table for a channel's emotes, keyed by their (case-sensitive) code */
export function useEmoteMap(emotes: Emote[] | undefined): Map<string, Emote> {
    return useMemo(() => new Map((emotes ?? []).map((e) => [e.code, e])), [emotes]);
}

/** Does this text @mention the given username? (case-insensitive, whole name only) */
export function mentionsUser(text: string, username: string | undefined | null): boolean {
    if (!username) return false;
    const needle = username.toLowerCase();
    return text.split(/\s+/).some((word) => {
        const m = MENTION.exec(word);
        return m !== null && m[1].toLowerCase() === needle;
    });
}

interface ChatTextProps {
    text: string;
    emotes: Map<string, Emote>;
    /** The signed-in viewer: mentions of them stand out more */
    currentUsername?: string | null;
    /** Emote height in px (chat 28, OBS overlay bigger) */
    emoteSize?: number;
    mentionClassName?: string;
    selfMentionClassName?: string;
}

/**
 * A chat message's text with the channel's emote codes shown as images and @mentions highlighted.
 * Plain text stays text (React escapes it), so nothing a viewer types can become HTML.
 */
export default function ChatText({
    text,
    emotes,
    currentUsername,
    emoteSize = 28,
    mentionClassName = 'font-bold text-[#A78BFA]',
    selfMentionClassName = 'font-bold text-white bg-[#7C3AED] rounded px-1',
}: ChatTextProps) {
    const me = currentUsername?.toLowerCase();
    const parts = text.split(/(\s+)/);

    return (
        <>
            {parts.map((part, i) => {
                if (part === '' || /^\s+$/.test(part)) return <Fragment key={i}>{part}</Fragment>;

                const emote = emotes.get(part);
                if (emote) {
                    return (
                        <img
                            key={i}
                            src={emote.url}
                            alt={emote.code}
                            title={emote.code}
                            loading="lazy"
                            className="inline-block align-middle object-contain -my-1"
                            style={{ height: emoteSize, maxWidth: emoteSize * 3 }}
                        />
                    );
                }

                const mention = MENTION.exec(part);
                if (mention) {
                    const isMe = me !== undefined && mention[1].toLowerCase() === me;
                    return (
                        <Fragment key={i}>
                            <span className={isMe ? selfMentionClassName : mentionClassName}>@{mention[1]}</span>
                            {mention[2]}
                        </Fragment>
                    );
                }

                return <Fragment key={i}>{part}</Fragment>;
            })}
        </>
    );
}
