import { z } from "zod";
import type {
	CreatePhysicalServer,
	CreateServer,
	CreateService,
	CreateServiceEndpoints,
	InventoryRepository
} from "./repository.js";

const nullableText = z.string().trim().min(1).nullable().optional();

const createPhysicalServerSchema = z.object({
	serverName: z.string().trim().min(1),
	description: nullableText,
	spec: nullableText
});

const createServerSchema = z.object({
	serverName: z.string().trim().min(1),
	physicalServerName: nullableText,
	ip: z.string().trim().ip(),
	description: nullableText
});

const createServiceSchema = z.object({
	serviceId: z.string().trim().min(1),
	serviceName: z.string().trim().min(1),
	description: nullableText
});

const createServiceEndpointsSchema = z.object({
	serverName: z.string().trim().min(1),
	serviceName: z.string().trim().min(1),
	port: z.number().int().min(1).max(65535),
	domain: nullableText,
	npmProxied: z.boolean().nullable().optional()
});

export class InventoryService {
	constructor(private readonly repository: InventoryRepository) {}

	createPhysicalServer(input: unknown) {
		return this.repository.createPhysicalServer(createPhysicalServerSchema.parse(input) as CreatePhysicalServer);
	}

	createServer(input: unknown) {
		return this.repository.createServer(createServerSchema.parse(input) as CreateServer);
	}

	createService(input: unknown) {
		return this.repository.createService(createServiceSchema.parse(input) as CreateService);
	}

	createServiceEndpoints(input: unknown) {
		return this.repository.createServiceEndpoints(
			createServiceEndpointsSchema.parse(input) as CreateServiceEndpoints
		);
	}

	listPhysicalServers() {
		return this.repository.listPhysicalServers();
	}

	listServersWithPhysicalServers() {
		return this.repository.listServersWithPhysicalServers();
	}

	listServiceEndpointsWithIps() {
		return this.repository.listServiceEndpointsWithIps();
	}
}