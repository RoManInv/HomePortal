export interface CreatePhysicalServer {
  serverName: string;
  description?: string | null;
  spec?: string | null;
}

export interface PhysicalServer {
  serverName: string;
  description: string | null;
  spec: string | null;
}

export interface CreateServer {
  serverName: string;
  physicalServerName?: string | null;
  ip: string;
  description?: string | null;
}

export interface Server {
  serverName: string;
  physicalServerName: string | null;
  ip: string;
  description: string | null;
}

export interface CreateServiceEndpoints {
  serverName: string;
  serviceName: string;
  port: number;
  domain?: string | null;
  npmProxied?: boolean | null;
}

export interface ServiceEndpoints {
  serverName: string;
  serviceName: string;
  port: number;
  domain: string | null;
  npmProxied: boolean | null;
}

export interface CreateService {
  serviceId: string;
  serviceName: string;
  description?: string | null;
}

export interface Service {
  serviceId: string;
  serviceName: string;
  description: string | null;
}

export interface ServiceEndpointWithIp {
  serverName: string;
  serviceName: string;
  port: number;
  domain: string | null;
  npmProxied: boolean | null;
  ip: string;
}

export interface ServerWithPhysicalServer {
  serverName: string;
  physicalServerName: string | null;
}

export interface InventoryRepository {
  createPhysicalServer(input: CreatePhysicalServer): Promise<PhysicalServer>;
  createServer(input: CreateServer): Promise<Server>;
  createServiceEndpoints(input: CreateServiceEndpoints): Promise<ServiceEndpoints>;
  createService(input: CreateService): Promise<Service>;
  listServiceEndpointsWithIps(): Promise<ServiceEndpointWithIp[]>;
  listServersWithPhysicalServers(): Promise<ServerWithPhysicalServer[]>;
  listPhysicalServers(): Promise<PhysicalServer[]>;
}