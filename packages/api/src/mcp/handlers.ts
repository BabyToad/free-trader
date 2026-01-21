/**
 * MCP Tool handlers for Free Trader
 */

import type { Command } from '@free-trader/core';
import { SessionManager } from '../session/index.js';
import type { CreateSessionOptions, ExecuteCommandResult } from '../types.js';

// Parse a command string into a Command object
function parseCommand(cmdString: string): Command | null {
  const parts = cmdString.trim().split(/\s+/);
  const type = parts[0]?.toLowerCase();

  switch (type) {
    case 'buy_ship':
      return {
        type: 'buy_ship',
        classId: parts[1] ?? '',
        name: parts.slice(2).join(' ') || 'My Ship',
      };
    case 'sell_ship':
      return {
        type: 'sell_ship',
        shipId: parts[1] ?? '',
      };
    case 'hire':
      return {
        type: 'hire',
        role: parts[1] as 'captain' | 'pilot' | 'engineer' | 'gunner' | 'medic' | 'cargo_master' | 'general',
        name: parts.slice(2).join(' ') || undefined,
      };
    case 'fire':
      return {
        type: 'fire',
        crewId: parts[1] ?? '',
      };
    case 'buy':
      return {
        type: 'buy',
        commodity: parts[1] ?? '',
        quantity: parseInt(parts[2] ?? '1', 10),
      };
    case 'sell':
      return {
        type: 'sell',
        commodity: parts[1] ?? '',
        quantity: parseInt(parts[2] ?? '1', 10),
      };
    case 'travel':
      return {
        type: 'travel',
        destination: parts[1] ?? '',
      };
    case 'dock':
      return { type: 'dock' };
    case 'undock':
      return { type: 'undock' };
    case 'refuel':
      return {
        type: 'refuel',
        amount: parseInt(parts[1] ?? '100', 10),
      };
    case 'repair':
      return { type: 'repair' };
    case 'wait':
      return {
        type: 'wait',
        hours: parseInt(parts[1] ?? '1', 10),
      };
    case 'pause':
      return { type: 'pause' };
    case 'resume':
      return { type: 'resume' };
    case 'set_speed':
      return {
        type: 'set_speed',
        speed: parseInt(parts[1] ?? '1', 10) as 0 | 1 | 2 | 3,
      };
    case 'jettison':
      return {
        type: 'jettison',
        commodity: parts[1] ?? '',
        quantity: parseInt(parts[2] ?? '1', 10),
      };
    case 'respond_event':
      return {
        type: 'respond_event',
        eventId: parts[1] ?? '',
        choiceId: parts[2] ?? '',
      };
    case 'news':
      return {
        type: 'news',
        count: parts[1] ? parseInt(parts[1], 10) : undefined,
      };
    case 'missions':
    case 'list_missions':
      return { type: 'list_missions' };
    case 'mission_status':
      return { type: 'mission_status' };
    case 'accept_mission':
      return {
        type: 'accept_mission',
        missionId: parts[1] ?? '',
      };
    case 'abandon_mission':
      return {
        type: 'abandon_mission',
        missionId: parts[1] ?? '',
      };
    case 'complete_mission':
      return {
        type: 'complete_mission',
        missionId: parts[1] ?? '',
      };
    case 'list_upgrades':
    case 'upgrades':
      return { type: 'list_upgrades' };
    case 'install_upgrade':
      return {
        type: 'install_upgrade',
        upgradeId: parts[1] ?? '',
      };
    case 'remove_upgrade':
      return {
        type: 'remove_upgrade',
        upgradeId: parts[1] ?? '',
      };
    case 'ship_upgrades':
      return { type: 'ship_upgrades' };
    // Banking commands
    case 'apply_loan':
      return {
        type: 'apply_loan',
        lenderId: parts[1] ?? '',
        productId: parts[2] ?? '',
        amount: parseInt(parts[3] ?? '0', 10),
        termDays: parseInt(parts[4] ?? '0', 10),
      };
    case 'pay_loan':
      return {
        type: 'pay_loan',
        loanId: parts[1] ?? '',
        amount: parts[2] ? parseInt(parts[2], 10) : undefined,
      };
    case 'payoff_loan':
      return {
        type: 'payoff_loan',
        loanId: parts[1] ?? '',
      };
    default:
      return null;
  }
}

// Get a nested value from an object using dot notation
function getByPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  return current;
}

export class ToolHandlers {
  private manager: SessionManager;

  constructor(manager: SessionManager) {
    this.manager = manager;
  }

  async handleNewGame(args: CreateSessionOptions) {
    const session = this.manager.createSession(args);
    const status = session.getStatus();
    const log = session.getLog(5);

    return {
      sessionId: session.id,
      message: 'New game created! You have 10,000 CGC. Buy a ship to begin.',
      status,
      log: log.map(l => l.message),
    };
  }

  async handleListSessions() {
    const sessions = this.manager.listSessions();
    return {
      sessions: sessions.map(s => ({
        id: s.id,
        name: s.name,
        credits: s.credits,
        gameTime: s.gameTime,
        lastAccessed: s.lastAccessedAt,
      })),
      count: sessions.length,
    };
  }

  async handleLoadSession(args: { sessionId: string }) {
    const session = this.manager.loadSession(args.sessionId);
    if (!session) {
      return {
        success: false,
        error: `Session not found: ${args.sessionId}`,
      };
    }

    const status = session.getStatus();
    return {
      success: true,
      message: `Loaded session: ${session.getMetadata().name}`,
      status,
    };
  }

  async handleDeleteSession(args: { sessionId: string }) {
    this.manager.deleteSession(args.sessionId);
    return {
      success: true,
      message: `Session deleted: ${args.sessionId}`,
    };
  }

  async handleExecuteCommand(args: { command: string }): Promise<ExecuteCommandResult> {
    const session = this.manager.getActiveSession();
    if (!session) {
      return {
        success: false,
        message: 'No active session. Create or load a session first.',
        error: 'NO_SESSION',
      };
    }

    const command = parseCommand(args.command);
    if (!command) {
      return {
        success: false,
        message: `Unknown command: ${args.command}`,
        error: 'UNKNOWN_COMMAND',
      };
    }

    const result = session.executeCommand(command);

    // Auto-save after each command
    this.manager.saveSession(session.id);

    return {
      success: result.success,
      message: result.message,
      error: result.error,
      logs: result.logs,
      status: session.getStatus(),
    };
  }

  async handleGetStatus() {
    const session = this.manager.getActiveSession();
    if (!session) {
      return {
        success: false,
        error: 'No active session. Create or load a session first.',
      };
    }

    return {
      success: true,
      status: session.getStatus(),
    };
  }

  async handleGetMarket(args: { locationId?: string }) {
    const session = this.manager.getActiveSession();
    if (!session) {
      return {
        success: false,
        error: 'No active session. Create or load a session first.',
      };
    }

    const market = session.getMarket(args.locationId);
    if (!market) {
      return {
        success: false,
        error: 'No market available. You need to be at a location or specify a valid location ID.',
      };
    }

    return {
      success: true,
      market,
    };
  }

  async handleGetRoutes() {
    const session = this.manager.getActiveSession();
    if (!session) {
      return {
        success: false,
        error: 'No active session. Create or load a session first.',
      };
    }

    const routes = session.getRoutes();
    return {
      success: true,
      routes,
      count: routes.length,
    };
  }

  async handleGetLog(args: { count?: number }) {
    const session = this.manager.getActiveSession();
    if (!session) {
      return {
        success: false,
        error: 'No active session. Create or load a session first.',
      };
    }

    const log = session.getLog(args.count ?? 20);
    return {
      success: true,
      log: log.map(entry => ({
        time: entry.time,
        type: entry.type,
        message: entry.message,
      })),
    };
  }

  async handleQueryState(args: { path: string }) {
    const session = this.manager.getActiveSession();
    if (!session) {
      return {
        success: false,
        error: 'No active session. Create or load a session first.',
      };
    }

    const state = session.getState();
    const value = getByPath(state, args.path);

    if (value === undefined) {
      return {
        success: false,
        error: `Path not found: ${args.path}`,
      };
    }

    return {
      success: true,
      path: args.path,
      value,
    };
  }
}
