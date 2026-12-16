const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

interface ApiErrorResponse {
    error?: {
        code?: string
        message?: string
        details?: string[]
    }
}

export class ApiError extends Error {
    constructor(public readonly status: number, message: string) {
        super(message)
    }
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: () => void) {
    unauthorizedHandler = handler
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${BASE_URL}${endpoint}`
    const token = sessionStorage.getItem('task-scheduler-token')
    const headers = new Headers(options.headers)
    if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
    }
    if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`)
    }

    let response: Response
    try {
        response = await fetch(url, { ...options, headers })
    } catch {
        throw new ApiError(0, 'Server nicht erreichbar. Bitte Verbindung prüfen.')
    }

    if (!response.ok) {
        let errorMessage = ''
        try {
            const errorJson: ApiErrorResponse = await response.json()
            if (errorJson.error?.message) {
                errorMessage = errorJson.error.message
                if (errorJson.error.details?.length) {
                    errorMessage += `: ${errorJson.error.details.join(', ')}`
                }
            }
        } catch {
        }

        if (response.status === 401 && !endpoint.startsWith('/auth/')) {
            unauthorizedHandler?.()
            if (!errorMessage) {
                errorMessage = 'Sitzung abgelaufen. Bitte melde dich erneut an.'
            }
        } else if (response.status === 403 && !errorMessage) {
            errorMessage = 'Keine Berechtigung für diese Aktion.'
        }

        throw new ApiError(response.status, errorMessage || `HTTP Error ${response.status}`)
    }

    if (response.status === 204) {
        return {} as T
    }

    const json = await response.json()
    return json.data !== undefined ? json.data : json
}

export const apiClient = {
    get: <T>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
    post: <T>(endpoint: string, body: unknown) => request<T>(endpoint, { method: 'POST', body: JSON.stringify(body) }),
    patch: <T>(endpoint: string, body: unknown) => request<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' })
}