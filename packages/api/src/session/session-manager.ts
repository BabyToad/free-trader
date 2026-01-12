/**
 * Session Manager - orchestrates multiple game sessions
 * Handles creation, loading, persistence, and cleanup
 */

import { Session } from './session.js';
import { Persistence } from './persistence.js';
import type { SessionMetadata, CreateSessionOptions } from '../types.js';

export class SessionManager {
  private sessions: Map<string, Session> = new Map();
  private persistence: Persistence;
  private activeSessionId: string | null = null;

  constructor(dataDir?: string) {
    this.persistence = new Persistence(dataDir);
  }

  /** Generate a unique session ID */
  private generateId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${timestamp}-${random}`;
  }

  /** Create a new game session */
  createSession(options: CreateSessionOptions = {}): Session {
    const id = this.generateId();
    const name = options.name ?? `Game ${id.substring(0, 6)}`;
    const session = Session.create(id, name, options.seed);

    this.sessions.set(id, session);
    this.activeSessionId = id;

    // Persist immediately
    this.saveSession(id);

    return session;
  }

  /** Load a session by ID (from memory or disk) */
  loadSession(id: string): Session | null {
    // Check memory first
    if (this.sessions.has(id)) {
      this.activeSessionId = id;
      return this.sessions.get(id)!;
    }

    // Try to load from disk
    const serialized = this.persistence.loadSession(id);
    if (!serialized) {
      return null;
    }

    const index = this.persistence.loadIndex();
    const metadata = index.find(s => s.id === id);
    if (!metadata) {
      return null;
    }

    const session = Session.restore(id, serialized, metadata);
    this.sessions.set(id, session);
    this.activeSessionId = id;

    return session;
  }

  /** Get the currently active session */
  getActiveSession(): Session | null {
    if (!this.activeSessionId) {
      return null;
    }
    return this.sessions.get(this.activeSessionId) ?? null;
  }

  /** Set the active session by ID */
  setActiveSession(id: string): boolean {
    if (this.sessions.has(id)) {
      this.activeSessionId = id;
      return true;
    }
    // Try to load it
    const session = this.loadSession(id);
    return session !== null;
  }

  /** Get a session by ID without making it active */
  getSession(id: string): Session | null {
    return this.sessions.get(id) ?? this.loadSession(id);
  }

  /** Save a session to disk */
  saveSession(id: string): boolean {
    const session = this.sessions.get(id);
    if (!session) {
      return false;
    }

    this.persistence.saveSession(id, session.serialize());
    this.persistence.upsertIndex(session.getMetadata());
    return true;
  }

  /** Save all loaded sessions */
  saveAll(): void {
    for (const id of this.sessions.keys()) {
      this.saveSession(id);
    }
  }

  /** Delete a session (memory and disk) */
  deleteSession(id: string): boolean {
    this.sessions.delete(id);
    this.persistence.deleteSession(id);
    this.persistence.removeFromIndex(id);

    if (this.activeSessionId === id) {
      this.activeSessionId = null;
    }

    return true;
  }

  /** List all available sessions */
  listSessions(): SessionMetadata[] {
    return this.persistence.loadIndex();
  }

  /** Unload a session from memory (keeps on disk) */
  unloadSession(id: string): void {
    // Save first
    this.saveSession(id);
    this.sessions.delete(id);

    if (this.activeSessionId === id) {
      this.activeSessionId = null;
    }
  }

  /** Get the data directory path */
  getDataDir(): string {
    return this.persistence.getDataDir();
  }
}
