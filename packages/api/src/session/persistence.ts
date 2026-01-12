/**
 * Disk persistence utilities for game sessions
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import type { SessionMetadata } from '../types.js';

const DEFAULT_DATA_DIR = path.join(os.homedir(), '.free-trader');

export class Persistence {
  private dataDir: string;
  private sessionsDir: string;
  private indexPath: string;

  constructor(dataDir?: string) {
    this.dataDir = dataDir ?? process.env.FREE_TRADER_DATA_DIR ?? DEFAULT_DATA_DIR;
    this.sessionsDir = path.join(this.dataDir, 'sessions');
    this.indexPath = path.join(this.dataDir, 'sessions.index.json');
    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.sessionsDir)) {
      fs.mkdirSync(this.sessionsDir, { recursive: true });
    }
  }

  /** Get path to a session file */
  getSessionPath(id: string): string {
    return path.join(this.sessionsDir, `${id}.json`);
  }

  /** Save session data to disk */
  saveSession(id: string, data: string): void {
    const filePath = this.getSessionPath(id);
    fs.writeFileSync(filePath, data, 'utf-8');
  }

  /** Load session data from disk */
  loadSession(id: string): string | null {
    const filePath = this.getSessionPath(id);
    if (!fs.existsSync(filePath)) {
      return null;
    }
    return fs.readFileSync(filePath, 'utf-8');
  }

  /** Delete session file from disk */
  deleteSession(id: string): boolean {
    const filePath = this.getSessionPath(id);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  }

  /** Check if session exists on disk */
  sessionExists(id: string): boolean {
    return fs.existsSync(this.getSessionPath(id));
  }

  /** Load session index */
  loadIndex(): SessionMetadata[] {
    if (!fs.existsSync(this.indexPath)) {
      return [];
    }
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  /** Save session index */
  saveIndex(sessions: SessionMetadata[]): void {
    fs.writeFileSync(this.indexPath, JSON.stringify(sessions, null, 2), 'utf-8');
  }

  /** Add or update session in index */
  upsertIndex(metadata: SessionMetadata): void {
    const sessions = this.loadIndex();
    const index = sessions.findIndex((s) => s.id === metadata.id);
    if (index >= 0) {
      sessions[index] = metadata;
    } else {
      sessions.push(metadata);
    }
    this.saveIndex(sessions);
  }

  /** Remove session from index */
  removeFromIndex(id: string): void {
    const sessions = this.loadIndex();
    const filtered = sessions.filter((s) => s.id !== id);
    this.saveIndex(filtered);
  }

  /** Get data directory path */
  getDataDir(): string {
    return this.dataDir;
  }
}
