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
  ipAddress: string;
}

export interface ServiceEndpoints {
  serverName: string;
  serviceName: string;
  port: number;
  domain: string | null;
  npmProxied: boolean | null;
  ipAddress: string;
}

export interface ServiceEndpointKey {
  serverName: string;
  serviceName: string;
  port: number;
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
  serviceDisplayName: string;
  serviceDescription: string | null;
  port: number;
  domain: string | null;
  npmProxied: boolean | null;
  ipAddress: string;
}

export interface InventoryRepository {
  createPhysicalServer(input: CreatePhysicalServer): Promise<PhysicalServer>;
  updatePhysicalServer(currentServerName: string, input: CreatePhysicalServer): Promise<PhysicalServer>;
  deletePhysicalServer(serverName: string): Promise<void>;
  createServer(input: CreateServer): Promise<Server>;
  updateServer(currentServerName: string, input: CreateServer): Promise<Server>;
  deleteServer(serverName: string): Promise<void>;
  createServiceEndpoints(input: CreateServiceEndpoints): Promise<ServiceEndpoints>;
  updateServiceEndpoints(currentKey: ServiceEndpointKey, input: CreateServiceEndpoints): Promise<ServiceEndpoints>;
  deleteServiceEndpoints(key: ServiceEndpointKey): Promise<void>;
  createService(input: CreateService): Promise<Service>;
  updateService(currentServiceId: string, input: CreateService): Promise<Service>;
  deleteService(serviceId: string): Promise<void>;
  listServiceEndpointsWithIps(): Promise<ServiceEndpointWithIp[]>;
  listServersWithPhysicalServers(): Promise<Server[]>;
  listPhysicalServers(): Promise<PhysicalServer[]>;
  listServices(): Promise<Service[]>;
}