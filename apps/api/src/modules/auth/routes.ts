import type { FastifyInstance, FastifyRequest } from "fastify";
import argon2 from "argon2";
import { loginSchema } from "@home-portal/contracts";
import { config } from "../../config.js";

const sessionCookie = "home_portal_session";

export async function requireAuthenticated(request: FastifyRequest) {
  const session = request.cookies[sessionCookie];
  if (!session || !request.unsignCookie(session).valid || request.unsignCookie(session).value !== config.ADMIN_USERNAME) {
    const error = new Error("Authentication required");
    Object.assign(error, { statusCode: 401 });
    throw error;
  }
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post("/api/v1/auth/login", async (request, reply) => {
    const credentials = loginSchema.parse(request.body);
    const valid = credentials.username === config.ADMIN_USERNAME
      && await argon2.verify(config.ADMIN_PASSWORD_HASH, credentials.password);

    if (!valid) {
      return reply.code(401).send({ message: "Invalid credentials" });
    }

    reply.setCookie(sessionCookie, config.ADMIN_USERNAME, {
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      secure: config.COOKIE_SECURE,
      signed: true
    });
    return reply.code(204).send();
  });

  app.post("/api/v1/auth/logout", async (_request, reply) => {
    reply.clearCookie(sessionCookie, { path: "/" });
    return reply.code(204).send();
  });
}