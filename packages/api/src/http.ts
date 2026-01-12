#!/usr/bin/env node
/**
 * Free Trader HTTP Server Entry Point
 *
 * Run with: node dist/http.js
 * Or via npm: npm run start:http
 */

import Fastify from 'fastify';
import { SessionManager } from './session/index.js';

async function main() {
  const manager = new SessionManager();
  const fastify = Fastify({ logger: true });

  // Health check
  fastify.get('/health', async () => {
    return { status: 'ok', service: 'free-trader' };
  });

  // List sessions
  fastify.get('/games', async () => {
    return { sessions: manager.listSessions() };
  });

  // Create session
  fastify.post('/games', async (request) => {
    const { name, seed } = request.body as { name?: string; seed?: number };
    const session = manager.createSession({ name, seed });
    return {
      sessionId: session.id,
      status: session.getStatus(),
    };
  });

  // Get session
  fastify.get('/games/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const session = manager.getSession(id);
    if (!session) {
      reply.status(404);
      return { error: 'Session not found' };
    }
    return {
      sessionId: id,
      metadata: session.getMetadata(),
      status: session.getStatus(),
    };
  });

  // Delete session
  fastify.delete('/games/:id', async (request) => {
    const { id } = request.params as { id: string };
    manager.deleteSession(id);
    return { success: true };
  });

  // Execute command
  fastify.post('/games/:id/command', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { command } = request.body as { command: string };

    const session = manager.getSession(id);
    if (!session) {
      reply.status(404);
      return { error: 'Session not found' };
    }

    // Import handler to parse and execute
    const { ToolHandlers } = await import('./mcp/handlers.js');
    const handlers = new ToolHandlers(manager);
    manager.setActiveSession(id);

    return handlers.handleExecuteCommand({ command });
  });

  // Get status
  fastify.get('/games/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const session = manager.getSession(id);
    if (!session) {
      reply.status(404);
      return { error: 'Session not found' };
    }
    return session.getStatus();
  });

  // Get market
  fastify.get('/games/:id/market', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { location } = request.query as { location?: string };
    const session = manager.getSession(id);
    if (!session) {
      reply.status(404);
      return { error: 'Session not found' };
    }
    return session.getMarket(location);
  });

  // Get routes
  fastify.get('/games/:id/routes', async (request, reply) => {
    const { id } = request.params as { id: string };
    const session = manager.getSession(id);
    if (!session) {
      reply.status(404);
      return { error: 'Session not found' };
    }
    return { routes: session.getRoutes() };
  });

  // Get log
  fastify.get('/games/:id/log', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { count } = request.query as { count?: string };
    const session = manager.getSession(id);
    if (!session) {
      reply.status(404);
      return { error: 'Session not found' };
    }
    return { log: session.getLog(count ? parseInt(count, 10) : 20) };
  });

  // Start server
  const port = parseInt(process.env.PORT ?? '3000', 10);
  const host = process.env.HOST ?? '0.0.0.0';

  try {
    await fastify.listen({ port, host });
    console.log(`Free Trader API listening on http://${host}:${port}`);
    console.log(`Data directory: ${manager.getDataDir()}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();
