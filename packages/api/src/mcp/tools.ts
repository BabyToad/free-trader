/**
 * MCP Tool definitions for Free Trader
 */

export const TOOLS = [
  {
    name: 'freetrader_new_game',
    description: 'Create a new Free Trader game session. Returns the session ID and initial status.',
    inputSchema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Optional name for the session',
        },
        seed: {
          type: 'number',
          description: 'Optional random seed for deterministic gameplay',
        },
      },
    },
  },
  {
    name: 'freetrader_list_sessions',
    description: 'List all available game sessions with their metadata.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'freetrader_load_session',
    description: 'Load and activate an existing game session by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: {
          type: 'string',
          description: 'The session ID to load',
        },
      },
      required: ['sessionId'],
    },
  },
  {
    name: 'freetrader_delete_session',
    description: 'Delete a game session permanently.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: {
          type: 'string',
          description: 'The session ID to delete',
        },
      },
      required: ['sessionId'],
    },
  },
  {
    name: 'freetrader_execute_command',
    description: `Execute a game command on the active session. Available commands:
- buy_ship <classId> <name>: Buy a ship (classes: shuttle, free_merchant, far_trader)
- hire <role> [name]: Hire crew (roles: pilot, engineer, gunner, medic, cargo_master, general)
- buy <commodity> <quantity>: Buy goods at current location
- sell <commodity> <quantity>: Sell goods from cargo
- travel <destination>: Start travel to another location
- dock: Dock at current location
- undock: Undock from current location
- refuel <amount>: Refuel your ship
- wait <hours>: Wait for time to pass`,
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'The command to execute (e.g., "buy spices 10", "travel lazuna")',
        },
      },
      required: ['command'],
    },
  },
  {
    name: 'freetrader_get_status',
    description: 'Get the current game status summary (time, credits, ship info).',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'freetrader_get_market',
    description: 'Get market prices at the current or specified location.',
    inputSchema: {
      type: 'object',
      properties: {
        locationId: {
          type: 'string',
          description: 'Optional location ID. Defaults to current location.',
        },
      },
    },
  },
  {
    name: 'freetrader_get_routes',
    description: 'Get available travel routes from current location.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'freetrader_get_log',
    description: 'Get recent game log entries.',
    inputSchema: {
      type: 'object',
      properties: {
        count: {
          type: 'number',
          description: 'Number of log entries to return (default: 20)',
        },
      },
    },
  },
  {
    name: 'freetrader_query_state',
    description: 'Query specific parts of the game state using a dot-notation path (e.g., "player.credits", "playerShip.cargo").',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Dot-notation path to the state property (e.g., "player.credits")',
        },
      },
      required: ['path'],
    },
  },
] as const;

export type ToolName = typeof TOOLS[number]['name'];
