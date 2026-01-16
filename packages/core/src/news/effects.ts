/**
 * News Effects Processor
 *
 * Applies and removes news effects from the game state.
 */

import type {
  GameState,
  NewsHeadline,
  LogEntry,
} from '../types.js';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Maximum headlines to keep in history */
const MAX_HEADLINES = 100;

/** Maximum active effects */
const MAX_ACTIVE_EFFECTS = 50;

// ============================================================================
// EFFECT APPLICATION
// ============================================================================

/**
 * Apply effects from newly generated headlines
 */
export function applyNewsEffects(
  state: GameState,
  headlines: NewsHeadline[]
): LogEntry[] {
  const logs: LogEntry[] = [];

  for (const headline of headlines) {
    // Add headline to state
    state.news.headlines.push(headline);

    // Add effects to active effects
    for (const effect of headline.effects) {
      state.news.activeEffects.push(effect);
    }

    // Log the news
    logs.push({
      time: state.time,
      type: 'event',
      message: `NEWS: ${headline.title}`,
      details: { newsId: headline.id, type: headline.type },
    });
  }

  // Trim headlines to max
  if (state.news.headlines.length > MAX_HEADLINES) {
    state.news.headlines = state.news.headlines.slice(-MAX_HEADLINES);
  }

  // Trim active effects to max
  if (state.news.activeEffects.length > MAX_ACTIVE_EFFECTS) {
    // Keep the newest effects
    state.news.activeEffects = state.news.activeEffects.slice(-MAX_ACTIVE_EFFECTS);
  }

  return logs;
}

/**
 * Remove expired effects
 */
export function tickNewsEffects(state: GameState): LogEntry[] {
  const logs: LogEntry[] = [];

  // Handle missing news state (old sessions)
  if (!state.news || !state.news.activeEffects) {
    return logs;
  }

  // Remove expired effects
  const expiredCount = state.news.activeEffects.filter(
    e => state.time > e.expiresAt
  ).length;

  state.news.activeEffects = state.news.activeEffects.filter(
    e => state.time <= e.expiresAt
  );

  if (expiredCount > 0) {
    logs.push({
      time: state.time,
      type: 'system',
      message: `${expiredCount} news effect(s) have expired.`,
      details: { expiredCount },
    });
  }

  return logs;
}

/**
 * Get price modifier for a commodity at a location from active news effects
 */
export function getNewsPriceModifier(
  state: GameState,
  locationId: string,
  commodityId: string
): number {
  let modifier = 1.0;

  // Handle missing news state (old sessions)
  if (!state.news || !state.news.activeEffects) {
    return modifier;
  }

  for (const effect of state.news.activeEffects) {
    if (effect.type === 'price_modifier') {
      // Target format: "locationId:commodityId"
      const [effectLocation, effectCommodity] = effect.target.split(':');

      if (effectLocation === locationId && effectCommodity === commodityId) {
        modifier *= effect.value;
      }
    }
  }

  return modifier;
}

/**
 * Get hazard modifier for a route from active news effects
 */
export function getNewsRouteHazardModifier(
  state: GameState,
  from: string,
  to: string
): number {
  let modifier = 0;

  // Handle missing news state (old sessions)
  if (!state.news || !state.news.activeEffects) {
    return modifier;
  }

  const routeIds = [
    `${from}-${to}`,
    `${to}-${from}`,
  ];

  for (const effect of state.news.activeEffects) {
    if (effect.type === 'route_hazard' && effect.routeId) {
      if (routeIds.includes(effect.routeId)) {
        modifier += effect.value;
      }
    }
  }

  return modifier;
}

/**
 * Get recent headlines formatted for display
 */
export function formatRecentNews(
  state: GameState,
  count: number = 10
): string {
  // Handle missing news state (old sessions)
  if (!state.news || !state.news.headlines) {
    return 'No recent news.';
  }

  const recent = state.news.headlines.slice(-count).reverse();

  if (recent.length === 0) {
    return 'No recent news.';
  }

  const lines: string[] = ['=== SECTOR NEWS ===', ''];

  for (const headline of recent) {
    const age = state.time - headline.publishedAt;
    const ageText = age < 24
      ? `${age}h ago`
      : `${Math.floor(age / 24)}d ago`;

    lines.push(`[${headline.type.toUpperCase()}] ${headline.title}`);
    lines.push(`  ${headline.description}`);
    lines.push(`  (${ageText})`);
    lines.push('');
  }

  return lines.join('\n');
}
