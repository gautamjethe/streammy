export interface User {
    id: number;
    name: string;
    username: string;
    email: string;
    email_verified_at: string | null;
    avatar_url: string | null;
    banner_url: string | null;
    bio: string | null;
    role: 'super_admin' | 'admin' | 'moderator' | 'streamer' | 'viewer';
    is_suspended: boolean;
    is_banned: boolean;
    created_at: string;
    channel?: Channel;
    two_factor_enabled?: boolean;
    notify_live_email?: boolean;
    notify_live_push?: boolean;
}

export interface Channel {
    id: number;
    user_id: number;
    name: string;
    slug: string;
    title: string | null;
    description: string | null;
    avatar_url: string | null;
    banner_url: string | null;
    is_live: boolean;
    is_verified?: boolean;
    stream_key?: string;
    followers_count: number;
    social_links: {
        twitter?: string;
        discord?: string;
        youtube?: string;
        instagram?: string;
    } | null;
    user?: User;
    current_stream?: Stream;
    schedules?: ChannelSchedule[];
    chat_slow_mode?: number;
    chat_followers_only?: boolean;
    chat_emotes_only?: boolean;
    points_enabled?: boolean;
    points_name?: string;
    points_per_interval?: number;
}

export interface Category {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    thumbnail_url: string | null;
    is_featured: boolean;
    is_visible: boolean;
    live_channels_count?: number;
    total_viewers?: number;
}

export interface ChannelSchedule {
    id: number;
    channel_id: number;
    day_of_week: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
    start_time: string;
    end_time: string;
    title: string | null;
    category_id: number | null;
    is_active: boolean;
    category?: Category;
}

export interface Stream {
    id: number;
    unique_id: string;
    channel_id: number;
    category_id: number | null;
    title: string;
    description: string | null;
    thumbnail_url: string | null;
    language: string;
    tags: string[];
    visibility: 'public' | 'unlisted' | 'private';
    is_live: boolean;
    recording_enabled: boolean;
    current_viewers: number;
    peak_viewers: number;
    total_views: number;
    started_at: string | null;
    ended_at: string | null;
    scheduled_for: string | null;
    is_scheduled: boolean;
    channel?: Channel;
    category?: Category;
    created_at?: string;
    /** Set on "You might like" streams */
    recommendation_reason?: string;
}

export interface Recording {
    id: number;
    unique_id: string;
    stream_id: number;
    channel_id: number;
    title: string;
    description: string | null;
    thumbnail_url: string | null;
    video_url: string;
    duration_seconds: number;
    file_size_bytes: number;
    status: 'recording' | 'processing' | 'ready' | 'failed';
    visibility: 'public' | 'private';
    views_count: number;
    created_at: string;
    channel?: Channel;
}

export interface ChatMessage {
    id: number;
    stream_id: number;
    user_id: number;
    message: string;
    badge: 'broadcaster' | 'moderator' | 'subscriber' | 'viewer';
    /** Bought with channel points ("Highlight my message") */
    is_highlighted?: boolean;
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string | null;
    };
    created_at: string;
    reply_to_id?: number | null;
    /** Summary of the message this one replies to; message is null when that one was deleted */
    reply_to?: ChatReplyContext | null;
}

export interface ChatReplyContext {
    id: number;
    user_id: number;
    username: string | null;
    message: string | null;
}

/** A channel's custom chat emote */
export interface Emote {
    id: number;
    code: string;
    url: string;
}

/** Entry in the navbar notification centre */
export interface AppNotification {
    id: string;
    kind: 'live' | 'mention' | 'reply' | 'redemption' | 'system' | string;
    title: string;
    body: string | null;
    avatar: string | null;
    link: string;
    created_at: string | null;
    unread: boolean;
}

export type PageProps<T extends Record<string, unknown> = Record<string, unknown>> = T & {
    auth: {
        user: User | null;
    };
    flash: {
        success?: string;
        error?: string;
        warning?: string;
    };
    appName: string;
    /** Public VAPID key for browser push; null when push is not configured on the server */
    webPushPublicKey?: string | null;
    /** Laravel Reverb (WebSocket) settings; null when WebSockets are not configured */
    reverb?: {
        key: string;
        host: string | null;
        port: number | string | null;
        scheme: string | null;
    } | null;
    streamingConfig: {
        rtmpHost: string;
        rtmpPort: number;
        hlsBaseUrl: string;
    };
};

export interface PollState {
    id: number;
    question: string;
    status: 'active' | 'ended';
    ends_at: string;
    options: { id: number; label: string; votes: number }[];
    total_votes: number;
}

export interface PredictionState {
    id: number;
    title: string;
    status: 'active' | 'locked' | 'resolved' | 'cancelled';
    locks_at: string;
    winning_outcome_id: number | null;
    outcomes: { id: number; label: string; total_points: number; users_count: number }[];
    total_points: number;
}

export interface ChannelRewardItem {
    id: number;
    title: string;
    description: string | null;
    cost: number;
    type: 'custom' | 'highlight_message';
    requires_input: boolean;
    input_prompt: string | null;
    cooldown_seconds: number;
    color: string;
    is_enabled?: boolean;
    pending_count?: number;
}

export interface InteractionState {
    poll: PollState | null;
    my_vote: number | null;
    prediction: PredictionState | null;
    my_entry: { prediction_outcome_id: number; points: number; payout: number } | null;
    points: { enabled: boolean; name: string; balance: number };
    rewards: ChannelRewardItem[];
    can_manage: boolean;
}
