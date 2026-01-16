/**
 * REST API Client for Free Trader
 *
 * Type-safe fetch wrapper with centralized error handling.
 * Configured for both development (proxy) and production builds.
 */

import type {
  ApiError,
  SessionMetadata,
  CreateSessionOptions,
  GameStatusSummary,
  MarketInfo,
  RouteInfo,
  ExecuteCommandResult,
  MapData,
} from './types'
import type { LogEntry } from '@free-trader/core'

// ============================================================================
// CONFIGURATION
// ============================================================================

/**
 * API base URL - uses Vite proxy in development, can be overridden in production
 */
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

// ============================================================================
// ERROR HANDLING
// ============================================================================

/**
 * Parse error response into standardized ApiError shape
 */
function parseError(status: number, body: unknown): ApiError {
  const message =
    typeof body === 'object' && body !== null && 'message' in body
      ? String((body as Record<string, unknown>).message)
      : 'An unexpected error occurred'

  if (status === 404) {
    return { type: 'not_found', message, status }
  }
  if (status === 400) {
    return { type: 'validation', message, status, details: body }
  }
  if (status >= 500) {
    return { type: 'server', message, status }
  }
  return { type: 'unknown', message, status }
}

/**
 * Wrap fetch with error handling
 */
async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path}`

  // Only set Content-Type for requests with a body
  const headers: HeadersInit = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  }

  try {
    const response = await fetch(url, { ...options, headers })

    // Handle non-JSON responses
    const contentType = response.headers.get('content-type')
    const isJson = contentType?.includes('application/json')

    let body: unknown
    if (isJson) {
      body = await response.json()
    } else {
      body = await response.text()
    }

    if (!response.ok) {
      throw parseError(response.status, body)
    }

    return body as T
  } catch (error) {
    // Network errors
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw {
        type: 'network',
        message: 'Unable to connect to game server. Is it running?',
      } as ApiError
    }

    // Re-throw ApiErrors
    if (
      typeof error === 'object' &&
      error !== null &&
      'type' in error &&
      ['network', 'server', 'validation', 'not_found', 'unknown'].includes(
        (error as ApiError).type
      )
    ) {
      throw error
    }

    // Unexpected errors
    throw {
      type: 'unknown',
      message: error instanceof Error ? error.message : 'Unknown error',
    } as ApiError
  }
}

// ============================================================================
// SESSION ENDPOINTS
// ============================================================================

export interface ListSessionsResponse {
  sessions: SessionMetadata[]
}

export interface CreateSessionResponse {
  sessionId: string
  message: string
  status: GameStatusSummary
}

export interface LoadSessionResponse {
  sessionId: string
  metadata: SessionMetadata
  status: GameStatusSummary
}

export interface DeleteSessionResponse {
  success: boolean
  message: string
}

/**
 * List all game sessions
 */
export async function listSessions(): Promise<SessionMetadata[]> {
  const response = await request<ListSessionsResponse>('/games')
  return response.sessions
}

/**
 * Create a new game session
 */
export async function createSession(
  options: CreateSessionOptions = {}
): Promise<CreateSessionResponse> {
  return request<CreateSessionResponse>('/games', {
    method: 'POST',
    body: JSON.stringify(options),
  })
}

/**
 * Load (activate) an existing session
 */
export async function loadSession(
  sessionId: string
): Promise<LoadSessionResponse> {
  return request<LoadSessionResponse>(`/games/${sessionId}`)
}

/**
 * Delete a session permanently
 */
export async function deleteSession(
  sessionId: string
): Promise<DeleteSessionResponse> {
  return request<DeleteSessionResponse>(`/games/${sessionId}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// GAME STATE ENDPOINTS
// ============================================================================

export interface RoutesResponse {
  routes: RouteInfo[]
}

export interface LogResponse {
  log: LogEntry[]
}

/**
 * Get current game status
 * API returns status object directly (not wrapped)
 */
export async function getStatus(sessionId: string): Promise<GameStatusSummary> {
  return request<GameStatusSummary>(`/games/${sessionId}/status`)
}

/**
 * Get market prices at current or specified location
 * API returns market object directly (not wrapped)
 */
export async function getMarket(
  sessionId: string,
  locationId?: string
): Promise<MarketInfo> {
  const query = locationId ? `?location=${locationId}` : ''
  return request<MarketInfo>(`/games/${sessionId}/market${query}`)
}

/**
 * Get available travel routes from current location
 */
export async function getRoutes(sessionId: string): Promise<RouteInfo[]> {
  const response = await request<RoutesResponse>(`/games/${sessionId}/routes`)
  return response.routes
}

/**
 * Get recent game log entries
 */
export async function getLog(
  sessionId: string,
  count: number = 20
): Promise<LogEntry[]> {
  const response = await request<LogResponse>(
    `/games/${sessionId}/log?count=${count}`
  )
  return response.log
}

/**
 * Get map data (all locations, routes, systems)
 */
export async function getMapData(sessionId: string): Promise<MapData> {
  return request<MapData>(`/games/${sessionId}/map`)
}

// ============================================================================
// COMMAND EXECUTION
// ============================================================================

/**
 * Execute a game command
 */
export async function executeCommand(
  sessionId: string,
  command: string
): Promise<ExecuteCommandResult> {
  return request<ExecuteCommandResult>(`/games/${sessionId}/command`, {
    method: 'POST',
    body: JSON.stringify({ command }),
  })
}

// ============================================================================
// STATE QUERIES
// ============================================================================

export interface QueryResponse<T = unknown> {
  success: boolean
  path: string
  value: T
}

/**
 * Query specific state by dot-notation path
 */
export async function queryState<T = unknown>(
  sessionId: string,
  path: string
): Promise<T> {
  const response = await request<QueryResponse<T>>(
    `/games/${sessionId}/state/${path}`
  )
  return response.value
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

export interface HealthResponse {
  status: 'ok'
  service: string
}

/**
 * Check if the API server is running
 */
export async function checkHealth(): Promise<boolean> {
  try {
    const response = await request<HealthResponse>('/health')
    return response.status === 'ok'
  } catch {
    return false
  }
}
