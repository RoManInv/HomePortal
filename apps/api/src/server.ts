import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { createHostSchema } from "@home-portal/contracts";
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

app.get("/api/v1/inventory/summary", { preHandler: requireAuthenticated }, async () => {
  return inventory.getSummary();
});

app.get("/api/v1/inventory/hosts", { preHandler: requireAuthenticated }, async () => {
  return inventory.listHosts();
});

app.post("/api/v1/inventory/hosts", { preHandler: requireAuthenticated }, async (request, reply) => {
  const host = await inventory.createHost(createHostSchema.parse(request.body));
  return reply.code(201).send(host);
});

const close = async () => {
  await app.close();
  await pool.end();
};

process.once("SIGINT", close);
process.once("SIGTERM", close);

await app.listen({ host: config.HOST, port: config.PORT });