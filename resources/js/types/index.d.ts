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
    user: {
        id: number;
        name: string;
        username: string;
        avatar_url: string | null;
    };
    created_at: string;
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
