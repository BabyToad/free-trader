/**
 * Event System - Public Exports
 *
 * Handles event triggers, generation, and effect resolution.
 * See ADR-002 for architecture details.
 */

export * from './triggers.js';
export * from './generators.js';
export * from './processors.js';

// Import defaults to register standard triggers
import './defaults.js';
