/** Error from a JSON endpoint, with Laravel's message and per-field validation errors. */
export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public data: Record<string, any> = {},
    ) {
        super(message);
    }

    /** First validation message for a field, if any. */
    field(name: string): string | undefined {
        return this.data?.errors?.[name]?.[0];
    }
}

function csrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

/**
 * fetch() for this app's JSON endpoints: sends the CSRF token and session cookie, parses the JSON
 * and throws ApiError (with Laravel's message) for any non-2xx response.
 */
export async function api<T = any>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
    const response = await fetch(url, {
        method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const firstError = data?.errors ? (Object.values(data.errors)[0] as string[] | undefined)?.[0] : undefined;
        throw new ApiError(firstError || data?.message || 'Something went wrong. Please try again.', response.status, data);
    }

    return data as T;
}

export function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
