import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	integer,
	pgTable,
	primaryKey,
	unique,
	varchar
} from "drizzle-orm/pg-core";

export const services = pgTable("service", {
	serviceId: varchar("serviceid").primaryKey(),
	serviceName: varchar("servicename").notNull(),
	description: varchar("description")
});

export const users = pgTable("user", {
	username: varchar("username").primaryKey(),
	password: varchar("password").notNull(),
	email: varchar("email").notNull(),
	description: varchar("description")
});

export const privileges = pgTable("priv", {
	privilege: varchar("priv").primaryKey(),
	description: varchar("description")
});

export const privilegeGrants = pgTable("privgrant", {
	username: varchar("username").notNull().references(() => users.username, {
		onDelete: "cascade",
		onUpdate: "cascade"
	}),
	privilege: varchar("priv").notNull().references(() => privileges.privilege, {
		onDelete: "cascade",
		onUpdate: "cascade"
	}),
	grantedBy: varchar("grant_by").references(() => users.username, {
		onDelete: "set null",
		onUpdate: "cascade"
	})
}, (table) => [
	primaryKey({ columns: [table.username, table.privilege], name: "privgrant_pk" })
]);

export const physicalServers = pgTable("physicalserver", {
	serverName: varchar("server_name").primaryKey(),
	description: varchar("description"),
	spec: varchar("spec")
});

export const servers = pgTable("server", {
	serverName: varchar("server_name").primaryKey(),
	physicalServerName: varchar("physical_server_name").references(() => physicalServers.serverName, {
		onDelete: "cascade",
		onUpdate: "cascade"
	}),
	ip: varchar("ip").notNull(),
	description: varchar("description")
}, (table) => [
	unique("server_unique_ip").on(table.ip)
]);

export const serviceEndpoints = pgTable("serveon", {
	serverName: varchar("server_name").notNull().references(() => servers.serverName, {
		onDelete: "cascade",
		onUpdate: "cascade"
	}),
	serviceName: varchar("service_name").notNull().references(() => services.serviceId, {
		onDelete: "cascade",
		onUpdate: "cascade"
	}),
	port: integer("port").notNull(),
	domain: varchar("domain"),
	npmProxied: boolean("npm_proxied"),
	ipAddress: varchar("ipaddr").notNull()
}, (table) => [
	primaryKey({ columns: [table.serverName, table.serviceName, table.port], name: "serveon_pk" }),
	unique("serveon_unique_domain").on(table.domain),
	check("serveon_check", sql`${table.port} >= 1 AND ${table.port} <= 65535`)
]);


