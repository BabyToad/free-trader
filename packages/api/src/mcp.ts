#!/usr/bin/env node
/**
 * Free Trader MCP Server Entry Point
 *
 * Run with: node dist/mcp.js
 * Or via npm: npm run start:mcp
 */

import { SessionManager } from './session/index.js';
import { runMcpServer } from './mcp/index.js';

async function main() {
  // Initialize session manager
  const manager = new SessionManager();

  // Log to stderr (stdout is reserved for MCP protocol)
  console.error(`Free Trader MCP Server starting...`);
  console.error(`Data directory: ${manager.getDataDir()}`);

  // Run the MCP server
  await runMcpServer(manager);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
