import { z } from "zod";
import type {
	CreatePhysicalServer,
	CreateServer,
	CreateService,
	CreateServiceEndpoints,
	ServiceEndpointKey,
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
	npmProxied: z.boolean().nullable().optional(),
	ipAddress: z.string().trim().ip()
});

const recordNameSchema = z.string().trim().min(1);
const deleteConfirmationSchema = z.object({
	confirmation: recordNameSchema
});
const serviceEndpointKeySchema = z.object({
	serverName: recordNameSchema,
	serviceName: recordNameSchema,
	port: z.coerce.number().int().min(1).max(65535)
});

function requireMatchingConfirmation(recordName: string, input: unknown) {
	const confirmation = deleteConfirmationSchema.parse(input).confirmation;
	if (confirmation !== recordName) {
		throw Object.assign(new Error("Confirmation must match the record name."), { statusCode: 400 });
	}
}

export class InventoryService {
	constructor(private readonly repository: InventoryRepository) {}

	createPhysicalServer(input: unknown) {
		return this.repository.createPhysicalServer(createPhysicalServerSchema.parse(input) as CreatePhysicalServer);
	}

	updatePhysicalServer(currentServerName: string, input: unknown) {
		return this.repository.updatePhysicalServer(recordNameSchema.parse(currentServerName), createPhysicalServerSchema.parse(input) as CreatePhysicalServer);
	}

	deletePhysicalServer(serverName: string, input: unknown) {
		const recordName = recordNameSchema.parse(serverName);
		requireMatchingConfirmation(recordName, input);
		return this.repository.deletePhysicalServer(recordName);
	}

	createServer(input: unknown) {
		return this.repository.createServer(createServerSchema.parse(input) as CreateServer);
	}

	updateServer(currentServerName: string, input: unknown) {
		return this.repository.updateServer(recordNameSchema.parse(currentServerName), createServerSchema.parse(input) as CreateServer);
	}

	deleteServer(serverName: string, input: unknown) {
		const recordName = recordNameSchema.parse(serverName);
		requireMatchingConfirmation(recordName, input);
		return this.repository.deleteServer(recordName);
	}

	createService(input: unknown) {
		return this.repository.createService(createServiceSchema.parse(input) as CreateService);
	}

	updateService(currentServiceId: string, input: unknown) {
		return this.repository.updateService(recordNameSchema.parse(currentServiceId), createServiceSchema.parse(input) as CreateService);
	}

	deleteService(serviceId: string, input: unknown) {
		const recordName = recordNameSchema.parse(serviceId);
		requireMatchingConfirmation(recordName, input);
		return this.repository.deleteService(recordName);
	}

	createServiceEndpoints(input: unknown) {
		return this.repository.createServiceEndpoints(
			createServiceEndpointsSchema.parse(input) as CreateServiceEndpoints
		);
	}

	updateServiceEndpoints(currentKey: unknown, input: unknown) {
		return this.repository.updateServiceEndpoints(
			serviceEndpointKeySchema.parse(currentKey) as ServiceEndpointKey,
			createServiceEndpointsSchema.parse(input) as CreateServiceEndpoints
		);
	}

	deleteServiceEndpoints(key: unknown, input: unknown) {
		const endpointKey = serviceEndpointKeySchema.parse(key) as ServiceEndpointKey;
		requireMatchingConfirmation(`${endpointKey.serverName}/${endpointKey.serviceName}:${endpointKey.port}`, input);
		return this.repository.deleteServiceEndpoints(endpointKey);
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

	listServices() {
		return this.repository.listServices();
	}
}