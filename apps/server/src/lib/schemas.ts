import { z } from 'zod'

export const subjectSchema = z.enum(['chemistry', 'biology', 'physics'])

const itemSchema = z.object({
  id: z.string().min(1),
  typeId: z.string().min(1),
  label: z.string().max(120).default(''),
  position: z.object({ x: z.number(), y: z.number() }),
  rotation: z.number().default(0),
  props: z.record(z.unknown()).default({}),
})

const connectionSchema = z.object({
  id: z.string().min(1),
  from: z.object({ itemId: z.string().min(1), portId: z.string().min(1) }),
  to: z.object({ itemId: z.string().min(1), portId: z.string().min(1) }),
  kind: z.string().min(1),
})

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(160),
  password: z.string().min(6).max(128),
  schoolCode: z.string().trim().min(1).max(40).optional(),
})

export const paymentCreateSchema = z.object({
  provider: z.enum(['mtn', 'airtel']),
  phone: z.string().trim().min(9).max(16),
})

export const createSchoolCodeSchema = z.object({
  schoolName: z.string().trim().min(2).max(120).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  maxUses: z.number().int().min(1).max(100000).nullable().optional(),
})

export const provisionSchoolAdminSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  schoolName: z.string().trim().min(2).max(120),
})

export const schoolCodeSchema = z.object({
  code: z.string().trim().min(1).max(40),
})

export const loginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(128),
})

export const experimentCreateSchema = z.object({
  name: z.string().min(1).max(120),
  subject: subjectSchema,
  items: z.array(itemSchema).max(500).default([]),
  connections: z.array(connectionSchema).max(500).default([]),
})

export const experimentUpdateSchema = experimentCreateSchema.partial()

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ExperimentCreateInput = z.infer<typeof experimentCreateSchema>
export type ExperimentUpdateInput = z.infer<typeof experimentUpdateSchema>
