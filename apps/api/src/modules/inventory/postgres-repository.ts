import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { physicalServers, servers, serviceEndpoints, services } from "../../db/schema.js";
import type {
  CreatePhysicalServer,
  CreateServer,
  CreateServiceEndpoints,
  CreateService,
  InventoryRepository,
  PhysicalServer,
  Server,
  ServiceEndpoints,
  Service
} from "./repository.js";

export class PostgresInventoryRepository implements InventoryRepository {
  constructor(private readonly database: NodePgDatabase) {}

  async createPhysicalServer(input: CreatePhysicalServer): Promise<PhysicalServer> {
    const [physicalServer] = await this.database.insert(physicalServers).values({
      serverName: input.serverName,
      description: input.description ?? null,
      spec: input.spec ?? null
    }).returning();

    if (!physicalServer) {
      throw new Error("PostgreSQL did not return the new physical server.");
    }

    return physicalServer;
  }

  async createServer(input: CreateServer): Promise<Server> {
    const [server] = await this.database.insert(servers).values({
      serverName: input.serverName,
      physicalServerName: input.physicalServerName ?? null,
      ip: input.ip
    }).returning();

    if (!server) {
      throw new Error("PostgreSQL did not return the new server.");
    }

    return server;
  }

  async createServiceEndpoints(input: CreateServiceEndpoints): Promise<ServiceEndpoints> {
    const [serviceEndpoint] = await this.database.insert(serviceEndpoints).values({
      serverName: input.serverName,
      serviceName: input.serviceName,
      port: input.port,
      domain: input.domain ?? null,
      npmProxied: input.npmProxied ?? null
    }).returning();

    if (!serviceEndpoint) {
      throw new Error("PostgreSQL did not return the new service endpoint.");
    }

    return serviceEndpoint;
  }

  async createService(input: CreateService): Promise<Service> {
    const [service] = await this.database.insert(services).values({
      serviceId: input.serviceId,
      serviceName: input.serviceName,
      description: input.description ?? null
    }).returning();

    if (!service) {
      throw new Error("PostgreSQL did not return the new service.");
    }

    return service;
  }
}