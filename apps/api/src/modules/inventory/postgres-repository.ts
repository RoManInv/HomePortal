import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { physicalServers, servers, serviceEndpoints, services } from "../../db/schema.js";
import type {
  CreatePhysicalServer,
  CreateServer,
  CreateServiceEndpoints,
  CreateService,
  ServiceEndpointKey,
  InventoryRepository,
  PhysicalServer,
  Server,
  ServiceEndpoints,
  Service,
  ServiceEndpointWithIp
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

  async updatePhysicalServer(currentServerName: string, input: CreatePhysicalServer): Promise<PhysicalServer> {
    const [physicalServer] = await this.database.update(physicalServers).set({
      serverName: input.serverName,
      description: input.description ?? null,
      spec: input.spec ?? null
    }).where(eq(physicalServers.serverName, currentServerName)).returning();

    if (!physicalServer) {
      throw new Error("Physical server not found.");
    }

    return physicalServer;
  }

  async deletePhysicalServer(serverName: string): Promise<void> {
    const deleted = await this.database.delete(physicalServers).where(eq(physicalServers.serverName, serverName)).returning();
    if (deleted.length === 0) {
      throw new Error("Physical server not found.");
    }
  }

  async createServer(input: CreateServer): Promise<Server> {
    const [server] = await this.database.insert(servers).values({
      serverName: input.serverName,
      physicalServerName: input.physicalServerName ?? null,
      ip: input.ip,
      description: input.description ?? null
    }).returning();

    if (!server) {
      throw new Error("PostgreSQL did not return the new server.");
    }

    return server;
  }

  async updateServer(currentServerName: string, input: CreateServer): Promise<Server> {
    const [server] = await this.database.update(servers).set({
      serverName: input.serverName,
      physicalServerName: input.physicalServerName ?? null,
      ip: input.ip,
      description: input.description ?? null
    }).where(eq(servers.serverName, currentServerName)).returning();

    if (!server) {
      throw new Error("Server not found.");
    }

    return server;
  }

  async deleteServer(serverName: string): Promise<void> {
    const deleted = await this.database.delete(servers).where(eq(servers.serverName, serverName)).returning();
    if (deleted.length === 0) {
      throw new Error("Server not found.");
    }
  }

  async createServiceEndpoints(input: CreateServiceEndpoints): Promise<ServiceEndpoints> {
    const [serviceEndpoint] = await this.database.insert(serviceEndpoints).values({
      serverName: input.serverName,
      serviceName: input.serviceName,
      port: input.port,
      domain: input.domain ?? null,
      npmProxied: input.npmProxied ?? null,
      ipAddress: input.ipAddress
    }).returning();

    if (!serviceEndpoint) {
      throw new Error("PostgreSQL did not return the new service endpoint.");
    }

    return serviceEndpoint;
  }

  async updateServiceEndpoints(currentKey: ServiceEndpointKey, input: CreateServiceEndpoints): Promise<ServiceEndpoints> {
    const [serviceEndpoint] = await this.database.update(serviceEndpoints).set({
      serverName: input.serverName,
      serviceName: input.serviceName,
      port: input.port,
      domain: input.domain ?? null,
      npmProxied: input.npmProxied ?? null,
      ipAddress: input.ipAddress
    }).where(and(
      eq(serviceEndpoints.serverName, currentKey.serverName),
      eq(serviceEndpoints.serviceName, currentKey.serviceName),
      eq(serviceEndpoints.port, currentKey.port)
    )).returning();

    if (!serviceEndpoint) {
      throw new Error("Service endpoint not found.");
    }

    return serviceEndpoint;
  }

  async deleteServiceEndpoints(key: ServiceEndpointKey): Promise<void> {
    const deleted = await this.database.delete(serviceEndpoints).where(and(
      eq(serviceEndpoints.serverName, key.serverName),
      eq(serviceEndpoints.serviceName, key.serviceName),
      eq(serviceEndpoints.port, key.port)
    )).returning();
    if (deleted.length === 0) {
      throw new Error("Service endpoint not found.");
    }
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

  async updateService(currentServiceId: string, input: CreateService): Promise<Service> {
    const [service] = await this.database.update(services).set({
      serviceId: input.serviceId,
      serviceName: input.serviceName,
      description: input.description ?? null
    }).where(eq(services.serviceId, currentServiceId)).returning();

    if (!service) {
      throw new Error("Service not found.");
    }

    return service;
  }

  async deleteService(serviceId: string): Promise<void> {
    const deleted = await this.database.delete(services).where(eq(services.serviceId, serviceId)).returning();
    if (deleted.length === 0) {
      throw new Error("Service not found.");
    }
  }

  async listServiceEndpointsWithIps(): Promise<ServiceEndpointWithIp[]> {
    return this.database
      .select({
        serverName: serviceEndpoints.serverName,
        serviceName: serviceEndpoints.serviceName,
        serviceDisplayName: services.serviceName,
        serviceDescription: services.description,
        port: serviceEndpoints.port,
        domain: serviceEndpoints.domain,
        npmProxied: serviceEndpoints.npmProxied,
        ipAddress: serviceEndpoints.ipAddress
      })
      .from(serviceEndpoints)
      .innerJoin(services, eq(serviceEndpoints.serviceName, services.serviceId))
      .innerJoin(servers, eq(serviceEndpoints.serverName, servers.serverName));
  }

  async listServersWithPhysicalServers(): Promise<Server[]> {
    return this.database
      .select({
        serverName: servers.serverName,
        physicalServerName: servers.physicalServerName,
        ip: servers.ip,
        description: servers.description
      })
      .from(servers)
      .leftJoin(physicalServers, eq(servers.physicalServerName, physicalServers.serverName));
  }

  async listPhysicalServers(): Promise<PhysicalServer[]> {
    return this.database.select().from(physicalServers);
  }

  async listServices(): Promise<Service[]> {
    return this.database.select().from(services);
  }
}