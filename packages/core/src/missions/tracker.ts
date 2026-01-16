/**
 * Mission Tracker
 *
 * Handles mission acceptance, completion, failure, and abandonment.
 */

import type {
  GameState,
  Mission,
  MissionId,
  LogEntry,
} from '../types.js';

/** Maximum number of active missions */
export const MAX_ACTIVE_MISSIONS = 5;

/** Reputation penalty multiplier for abandonment/failure */
const ABANDONMENT_PENALTY = 0.5;
const FAILURE_PENALTY = 0.3;

// ============================================================================
// MISSION ACCEPTANCE
// ============================================================================

/**
 * Accept a mission from the board
 */
export function acceptMission(
  state: GameState,
  missionId: MissionId
): { success: boolean; message: string; logs: LogEntry[] } {
  const logs: LogEntry[] = [];

  // Check active mission limit
  if (state.missions.active.length >= MAX_ACTIVE_MISSIONS) {
    return {
      success: false,
      message: `Cannot accept more than ${MAX_ACTIVE_MISSIONS} active missions.`,
      logs,
    };
  }

  // Find the mission
  const currentLocation = state.playerShip?.locationId;
  if (!currentLocation) {
    return {
      success: false,
      message: 'You need a ship to accept missions.',
      logs,
    };
  }

  const available = state.missions.available[currentLocation] ?? [];
  const missionIndex = available.findIndex(m => m.id === missionId);

  if (missionIndex === -1) {
    return {
      success: false,
      message: 'Mission not available at this location.',
      logs,
    };
  }

  const mission = available[missionIndex];

  // Accept the mission
  mission.status = 'active';
  mission.acceptedAt = state.time;

  // Move from available to active
  state.missions.available[currentLocation].splice(missionIndex, 1);
  state.missions.active.push(mission);

  logs.push({
    time: state.time,
    type: 'event',
    message: `Accepted mission: ${mission.title}`,
    details: { missionId: mission.id, type: mission.type },
  });

  return {
    success: true,
    message: `Mission accepted: ${mission.title}. Deadline: ${formatDeadline(mission.deadline - state.time)} hours.`,
    logs,
  };
}

// ============================================================================
// MISSION COMPLETION
// ============================================================================

/**
 * Complete a mission and grant rewards
 */
export function completeMission(
  state: GameState,
  missionId: MissionId
): { success: boolean; message: string; logs: LogEntry[] } {
  const logs: LogEntry[] = [];

  const missionIndex = state.missions.active.findIndex(m => m.id === missionId);
  if (missionIndex === -1) {
    return {
      success: false,
      message: 'Mission not found in active missions.',
      logs,
    };
  }

  const mission = state.missions.active[missionIndex];

  // Check if player is at destination
  if (mission.destination && state.playerShip?.locationId !== mission.destination) {
    return {
      success: false,
      message: `Must be at ${state.locations[mission.destination]?.name ?? mission.destination} to complete mission.`,
      logs,
    };
  }

  // Check deadline
  if (state.time > mission.deadline) {
    // Mission failed due to deadline
    return failMission(state, missionId, 'deadline');
  }

  // Grant rewards
  state.player.credits += mission.reward.credits;

  // Update reputation
  const rawRepReward = mission.reward?.reputation;
  const reputationGain = (typeof rawRepReward === 'number' && !isNaN(rawRepReward)) ? rawRepReward : 5;
  const repRecord = state.player.reputation.find(r => r.factionId === mission.factionId);
  if (repRecord) {
    repRecord.level = Math.min(100, repRecord.level + reputationGain);
  } else {
    state.player.reputation.push({
      factionId: mission.factionId,
      level: reputationGain,
    });
  }

  // Mark completed
  mission.status = 'completed';
  mission.completedAt = state.time;

  // Move to completed
  state.missions.active.splice(missionIndex, 1);
  state.missions.completed.push(mission);

  logs.push({
    time: state.time,
    type: 'event',
    message: `Mission completed: ${mission.title}. Earned ${mission.reward.credits} credits and ${reputationGain} reputation.`,
    details: {
      missionId: mission.id,
      credits: mission.reward.credits,
      reputation: reputationGain,
    },
  });

  return {
    success: true,
    message: `Mission completed! Earned ${mission.reward.credits} credits and ${reputationGain} reputation with ${state.factions[mission.factionId]?.name ?? mission.factionId}.`,
    logs,
  };
}

// ============================================================================
// MISSION FAILURE
// ============================================================================

/**
 * Fail a mission (deadline passed)
 */
export function failMission(
  state: GameState,
  missionId: MissionId,
  reason: 'deadline' | 'other' = 'other'
): { success: boolean; message: string; logs: LogEntry[] } {
  const logs: LogEntry[] = [];

  const missionIndex = state.missions.active.findIndex(m => m.id === missionId);
  if (missionIndex === -1) {
    return {
      success: false,
      message: 'Mission not found.',
      logs,
    };
  }

  const mission = state.missions.active[missionIndex];

  // Apply reputation penalty
  const rawRepReward = mission.reward?.reputation;
  const reputationReward = (typeof rawRepReward === 'number' && !isNaN(rawRepReward)) ? rawRepReward : 5;
  const penalty = Math.round(reputationReward * FAILURE_PENALTY);
  const repRecord = state.player.reputation.find(r => r.factionId === mission.factionId);
  if (repRecord) {
    repRecord.level = Math.max(-100, repRecord.level - penalty);
  } else {
    state.player.reputation.push({
      factionId: mission.factionId,
      level: -penalty,
    });
  }

  // Mark failed
  mission.status = 'failed';
  mission.completedAt = state.time;

  // Move to completed (as failed)
  state.missions.active.splice(missionIndex, 1);
  state.missions.completed.push(mission);

  const reasonText = reason === 'deadline' ? 'Deadline passed.' : 'Mission failed.';
  logs.push({
    time: state.time,
    type: 'event',
    message: `Mission failed: ${mission.title}. ${reasonText} Lost ${penalty} reputation.`,
    details: { missionId: mission.id, reason, penalty },
  });

  return {
    success: false,
    message: `Mission failed: ${mission.title}. ${reasonText} Lost ${penalty} reputation with ${state.factions[mission.factionId]?.name ?? mission.factionId}.`,
    logs,
  };
}

// ============================================================================
// MISSION ABANDONMENT
// ============================================================================

/**
 * Abandon an active mission
 */
export function abandonMission(
  state: GameState,
  missionId: MissionId
): { success: boolean; message: string; logs: LogEntry[] } {
  const logs: LogEntry[] = [];

  const missionIndex = state.missions.active.findIndex(m => m.id === missionId);
  if (missionIndex === -1) {
    return {
      success: false,
      message: 'Mission not found in active missions.',
      logs,
    };
  }

  const mission = state.missions.active[missionIndex];

  // Apply reputation penalty (worse than failure)
  const rawRepReward = mission.reward?.reputation;
  const reputationReward = (typeof rawRepReward === 'number' && !isNaN(rawRepReward)) ? rawRepReward : 5;
  const penalty = Math.round(reputationReward * ABANDONMENT_PENALTY);
  const repRecord = state.player.reputation.find(r => r.factionId === mission.factionId);
  if (repRecord) {
    repRecord.level = Math.max(-100, repRecord.level - penalty);
  } else {
    state.player.reputation.push({
      factionId: mission.factionId,
      level: -penalty,
    });
  }

  // Mark abandoned
  mission.status = 'abandoned';
  mission.completedAt = state.time;

  // Move to completed (as abandoned)
  state.missions.active.splice(missionIndex, 1);
  state.missions.completed.push(mission);

  logs.push({
    time: state.time,
    type: 'event',
    message: `Mission abandoned: ${mission.title}. Lost ${penalty} reputation.`,
    details: { missionId: mission.id, penalty },
  });

  return {
    success: true,
    message: `Mission abandoned. Lost ${penalty} reputation with ${state.factions[mission.factionId]?.name ?? mission.factionId}.`,
    logs,
  };
}

// ============================================================================
// MISSION TICK PROCESSING
// ============================================================================

/**
 * Process mission deadlines and refresh boards
 */
export function tickMissions(state: GameState): LogEntry[] {
  const logs: LogEntry[] = [];

  // Check for failed missions (deadline passed)
  for (let i = state.missions.active.length - 1; i >= 0; i--) {
    const mission = state.missions.active[i];
    if (state.time > mission.deadline) {
      const result = failMission(state, mission.id, 'deadline');
      logs.push(...result.logs);
    }
  }

  // Remove expired missions from boards
  for (const locationId of Object.keys(state.missions.available)) {
    state.missions.available[locationId] = state.missions.available[locationId].filter(
      m => state.time <= m.expiresFromBoardAt
    );
  }

  return logs;
}

/**
 * Check if player can auto-complete any missions (on dock)
 */
export function checkAutoComplete(state: GameState): LogEntry[] {
  const logs: LogEntry[] = [];
  const currentLocation = state.playerShip?.locationId;
  if (!currentLocation) return logs;

  // Check each active mission
  for (const mission of [...state.missions.active]) {
    if (mission.destination === currentLocation) {
      // Simple missions auto-complete on arrival
      if (mission.type === 'courier' || mission.type === 'passenger_transport') {
        const result = completeMission(state, mission.id);
        logs.push(...result.logs);
      }
      // Cargo missions require having the cargo (handled by player explicitly)
    }
  }

  return logs;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatDeadline(hours: number): string {
  if (hours < 24) {
    return `${hours}`;
  }
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  if (remainingHours === 0) {
    return `${days * 24}`;
  }
  return `${hours}`;
}
