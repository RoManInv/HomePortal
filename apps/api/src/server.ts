import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { config } from "./config.js";
import { registerAuthRoutes, requireAuthenticated } from "./modules/auth/routes.js";
import { PostgresInventoryRepository } from "./modules/inventory/postgres-repository.js";
import { InventoryService } from "./modules/inventory/service.js";

const app = Fastify({ logger: true });
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const inventory = new InventoryService(new PostgresInventoryRepository(drizzle(pool)));

await app.register(cookie, { secret: config.COOKIE_SECRET });
await app.register(cors, { origin: config.FRONTEND_ORIGIN ?? false, credentials: true });
await registerAuthRoutes(app);

app.get("/health", async () => ({ status: "ok" }));

app.get("/api/v1/inventory/physical-servers", { preHandler: requireAuthenticated }, async () => {
  return inventory.listPhysicalServers();
});

app.get("/api/v1/inventory/servers", { preHandler: requireAuthenticated }, async () => {
  return inventory.listServersWithPhysicalServers();
});

app.get("/api/v1/inventory/service-endpoints", { preHandler: requireAuthenticated }, async () => {
  return inventory.listServiceEndpointsWithIps();
});

app.post("/api/v1/inventory/physical-servers", { preHandler: requireAuthenticated }, async (request, reply) => {
  return reply.code(201).send(await inventory.createPhysicalServer(request.body));
});

app.post("/api/v1/inventory/servers", { preHandler: requireAuthenticated }, async (request, reply) => {
  return reply.code(201).send(await inventory.createServer(request.body));
});

app.post("/api/v1/inventory/services", { preHandler: requireAuthenticated }, async (request, reply) => {
  return reply.code(201).send(await inventory.createService(request.body));
});

app.post("/api/v1/inventory/service-endpoints", { preHandler: requireAuthenticated }, async (request, reply) => {
  return reply.code(201).send(await inventory.createServiceEndpoints(request.body));
});

const close = async () => {
  await app.close();
  await pool.end();
};

process.once("SIGINT", close);
process.once("SIGTERM", close);

await app.listen({ host: config.HOST, port: config.PORT });