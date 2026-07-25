import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { config } from "./config.js";
import { registerAuthRoutes, requirePrivilege } from "./modules/auth/routes.js";
import { PostgresInventoryRepository } from "./modules/inventory/postgres-repository.js";
import { InventoryService } from "./modules/inventory/service.js";

const app = Fastify({ logger: true });
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const database = drizzle(pool);
const inventory = new InventoryService(new PostgresInventoryRepository(database));

await app.register(cookie, { secret: config.COOKIE_SECRET });
await app.register(cors, { origin: config.FRONTEND_ORIGIN ?? false, credentials: true });
await registerAuthRoutes(app, database);

app.get("/health", async () => ({ status: "ok" }));

app.get("/api/v1/inventory/physical-servers", { preHandler: requirePrivilege(database, "READ") }, async () => {
  return inventory.listPhysicalServers();
});

app.get("/api/v1/inventory/servers", { preHandler: requirePrivilege(database, "READ") }, async () => {
  return inventory.listServersWithPhysicalServers();
});

app.get("/api/v1/inventory/service-endpoints", { preHandler: requirePrivilege(database, "READ") }, async () => {
  return inventory.listServiceEndpointsWithIps();
});

app.get("/api/v1/inventory/services", { preHandler: requirePrivilege(database, "READ") }, async () => {
  return inventory.listServices();
});

app.post("/api/v1/inventory/physical-servers", { preHandler: requirePrivilege(database, "WRITE") }, async (request, reply) => {
  return reply.code(201).send(await inventory.createPhysicalServer(request.body));
});

app.post("/api/v1/inventory/servers", { preHandler: requirePrivilege(database, "WRITE") }, async (request, reply) => {
  return reply.code(201).send(await inventory.createServer(request.body));
});

app.post("/api/v1/inventory/services", { preHandler: requirePrivilege(database, "WRITE") }, async (request, reply) => {
  return reply.code(201).send(await inventory.createService(request.body));
});

app.post("/api/v1/inventory/service-endpoints", { preHandler: requirePrivilege(database, "WRITE") }, async (request, reply) => {
  return reply.code(201).send(await inventory.createServiceEndpoints(request.body));
});

app.put("/api/v1/inventory/service-endpoints/:serverName/:serviceName/:port", { preHandler: requirePrivilege(database, "WRITE") }, async (request) => {
  return inventory.updateServiceEndpoints(request.params, request.body);
});

app.delete("/api/v1/inventory/service-endpoints/:serverName/:serviceName/:port", { preHandler: requirePrivilege(database, "DELETE") }, async (request, reply) => {
  await inventory.deleteServiceEndpoints(request.params, request.body);
  return reply.code(204).send();
});

app.put("/api/v1/inventory/physical-servers/:serverName", { preHandler: requirePrivilege(database, "WRITE") }, async (request) => {
  const { serverName } = request.params as { serverName: string };
  return inventory.updatePhysicalServer(serverName, request.body);
});

app.delete("/api/v1/inventory/physical-servers/:serverName", { preHandler: requirePrivilege(database, "DELETE") }, async (request, reply) => {
  const { serverName } = request.params as { serverName: string };
  await inventory.deletePhysicalServer(serverName, request.body);
  return reply.code(204).send();
});

app.put("/api/v1/inventory/servers/:serverName", { preHandler: requirePrivilege(database, "WRITE") }, async (request) => {
  const { serverName } = request.params as { serverName: string };
  return inventory.updateServer(serverName, request.body);
});

app.delete("/api/v1/inventory/servers/:serverName", { preHandler: requirePrivilege(database, "DELETE") }, async (request, reply) => {
  const { serverName } = request.params as { serverName: string };
  await inventory.deleteServer(serverName, request.body);
  return reply.code(204).send();
});

app.put("/api/v1/inventory/services/:serviceId", { preHandler: requirePrivilege(database, "WRITE") }, async (request) => {
  const { serviceId } = request.params as { serviceId: string };
  return inventory.updateService(serviceId, request.body);
});

app.delete("/api/v1/inventory/services/:serviceId", { preHandler: requirePrivilege(database, "DELETE") }, async (request, reply) => {
  const { serviceId } = request.params as { serviceId: string };
  await inventory.deleteService(serviceId, request.body);
  return reply.code(204).send();
});

const close = async () => {
  await app.close();
  await pool.end();
};

process.once("SIGINT", close);
process.once("SIGTERM", close);

await app.listen({ host: config.HOST, port: config.PORT });