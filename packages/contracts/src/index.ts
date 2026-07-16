import { z } from "zod";

export const hostSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const createHostSchema = hostSchema.pick({
  name: true,
  description: true
}).extend({
  description: z.string().max(500).optional()
});

export const inventorySummarySchema = z.object({
  hosts: z.number().int().nonnegative(),
  domains: z.number().int().nonnegative(),
  addresses: z.number().int().nonnegative(),
  endpoints: z.number().int().nonnegative()
});

export const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(256)
});

export type Host = z.infer<typeof hostSchema>;
export type CreateHost = z.infer<typeof createHostSchema>;
export type InventorySummary = z.infer<typeof inventorySummarySchema>;