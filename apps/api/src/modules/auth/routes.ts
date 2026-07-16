import type { FastifyInstance, FastifyRequest } from "fastify";
import argon2 from "argon2";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { loginSchema } from "@home-portal/contracts";
import { config } from "../../config.js";
import { privilegeGrants, users } from "../../db/schema.js";

const sessionCookie = "home_portal_session";
type Privilege = "READ" | "WRITE" | "DELETE";

interface AuthenticatedUser {
  privileges: Set<string>;
}

function unauthorizedError() {
  return Object.assign(new Error("Authentication required"), { statusCode: 401 });
}

function forbiddenError(requiredPrivilege: Privilege) {
  return Object.assign(new Error(`${requiredPrivilege} privilege required`), { statusCode: 403 });
}

async function findUserWithPrivileges(database: NodePgDatabase, username: string) {
  return database
    .select({
      password: users.password,
      privilege: privilegeGrants.privilege
    })
    .from(users)
    .innerJoin(privilegeGrants, eq(users.username, privilegeGrants.username))
    .where(eq(privilegeGrants.username, username));
}

async function authenticateRequest(database: NodePgDatabase, request: FastifyRequest): Promise<AuthenticatedUser> {
  const session = request.cookies[sessionCookie];
  const unsignedSession = session ? request.unsignCookie(session) : undefined;
  if (!unsignedSession?.valid || !unsignedSession.value) {
    throw unauthorizedError();
  }

  const userRecords = await findUserWithPrivileges(database, unsignedSession.value);
  if (userRecords.length === 0) {
    throw unauthorizedError();
  }

  return { privileges: new Set(userRecords.map((record) => record.privilege)) };
}

export function requirePrivilege(database: NodePgDatabase, requiredPrivilege: Privilege) {
  return async (request: FastifyRequest) => {
    const user = await authenticateRequest(database, request);
    if (!user.privileges.has(requiredPrivilege)) {
      throw forbiddenError(requiredPrivilege);
    }
  };
}

export async function registerAuthRoutes(app: FastifyInstance, database: NodePgDatabase) {
  app.post("/api/v1/auth/login", async (request, reply) => {
    const credentials = loginSchema.parse(request.body);
    const userRecords = await findUserWithPrivileges(database, credentials.username);
    const passwordHash = userRecords[0]?.password;
    const valid = passwordHash !== undefined && await argon2.verify(passwordHash, credentials.password);

    if (!valid) {
      return reply.code(401).send({ message: "Invalid credentials" });
    }

    reply.setCookie(sessionCookie, credentials.username, {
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