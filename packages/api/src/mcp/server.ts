/**
 * MCP Server factory for Free Trader
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { TOOLS } from './tools.js';
import { ToolHandlers } from './handlers.js';
import { SessionManager } from '../session/index.js';

export function createMcpServer(manager: SessionManager): Server {
  const server = new Server(
    {
      name: 'free-trader',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  const handlers = new ToolHandlers(manager);

  // List available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: TOOLS.map(tool => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      let result: unknown;

      switch (name) {
        case 'freetrader_new_game':
          result = await handlers.handleNewGame(args as { name?: string; seed?: number });
          break;
        case 'freetrader_list_sessions':
          result = await handlers.handleListSessions();
          break;
        case 'freetrader_load_session':
          result = await handlers.handleLoadSession(args as { sessionId: string });
          break;
        case 'freetrader_delete_session':
          result = await handlers.handleDeleteSession(args as { sessionId: string });
          break;
        case 'freetrader_execute_command':
          result = await handlers.handleExecuteCommand(args as { command: string });
          break;
        case 'freetrader_get_status':
          result = await handlers.handleGetStatus();
          break;
        case 'freetrader_get_market':
          result = await handlers.handleGetMarket(args as { locationId?: string });
          break;
        case 'freetrader_get_routes':
          result = await handlers.handleGetRoutes();
          break;
        case 'freetrader_get_log':
          result = await handlers.handleGetLog(args as { count?: number });
          break;
        case 'freetrader_query_state':
          result = await handlers.handleQueryState(args as { path: string });
          break;
        default:
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ error: `Unknown tool: ${name}` }),
              },
            ],
          };
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ error: errorMessage }),
          },
        ],
        isError: true,
      };
    }
  });

  return server;
}

export async function runMcpServer(manager: SessionManager): Promise<void> {
  const server = createMcpServer(manager);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    manager.saveAll();
    await server.close();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    manager.saveAll();
    await server.close();
    process.exit(0);
  });
}
