import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../src/app.js';

// Vercel invokes this function for every request. The application itself stays
// transport-agnostic; the standalone listener remains in src/server.ts for
// local development and Docker. Swagger is skipped: its UI dependency chain
// (@fastify/swagger-ui → @fastify/static → ESM-only content-disposition) cannot
// be required on the Vercel runtime, and the web app ships a pre-generated
// OpenAPI client, so /docs is not needed in production.
const appPromise = buildApp({ docs: false });

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const app = await appPromise;
  await app.ready();
  app.server.emit('request', request, response);
}