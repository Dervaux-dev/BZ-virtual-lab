import bcrypt from 'bcryptjs'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { env } from '../config/env'
import { HttpError } from '../lib/errors'
import type { LoginInput, ProvisionTeacherInput, RegisterInput } from '../lib/schemas'
import { getStore } from '../store'
import type { StoredUser, User } from '../types/domain'

export function toPublicUser(user: StoredUser): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    subjects: user.subjects,
    schoolName: user.schoolName,
    createdAt: user.createdAt,
  }
}

export function signToken(user: StoredUser): string {
  return jwt.sign({ sub: user.id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  })
}

export function verifyToken(token: string): string | null {
  const payload = jwt.verify(token, env.jwtSecret)
  if (typeof payload === 'string') return null
  return typeof payload.sub === 'string' ? payload.sub : null
}

export async function registerUser(input: RegisterInput): Promise<{ user: User; token: string }> {
  const store = getStore()
  const email = input.email.toLowerCase()

  const existing = await store.users.findByEmail(email)
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists', 'EMAIL_TAKEN')
  }

  const schoolCode = input.schoolCode
    ? await store.schoolCodes.findActiveByCode(input.schoolCode.trim().toUpperCase())
    : null
  if (input.schoolCode && !schoolCode) {
    throw new HttpError(400, 'The school access code is invalid or inactive', 'INVALID_SCHOOL_CODE')
  }

  const passwordHash = await bcrypt.hash(input.password, 10)
  const user = await store.users.create({
    name: input.name.trim(),
    email,
    passwordHash,
    role: 'student',
    subjects: [],
    schoolName: schoolCode?.schoolName,
    schoolCodeId: schoolCode?.id ?? null,
  })

  if (!schoolCode && env.trialDays > 0) {
    const trialEndsAt = new Date(Date.now() + env.trialDays * 24 * 60 * 60 * 1000).toISOString()
    await store.access.startTrial(user.id, trialEndsAt)
  }

  return { user: toPublicUser(user), token: signToken(user) }
}

export async function provisionSchoolAdmin(
  input: { name: string; email: string; password: string; schoolName: string },
): Promise<{ user: User; token: string }> {
  const store = getStore()
  const email = input.email.toLowerCase()
  if (await store.users.findByEmail(email)) {
    throw new HttpError(409, 'An account with this email already exists', 'EMAIL_TAKEN')
  }
  const passwordHash = await bcrypt.hash(input.password, 10)
  const user = await store.users.create({
    name: input.name.trim(),
    email,
    passwordHash,
    role: 'admin',
    subjects: [],
    schoolName: input.schoolName.trim(),
  })
  return { user: toPublicUser(user), token: signToken(user) }
}

export async function loginUser(input: LoginInput): Promise<{ user: User; token: string }> {
  const store = getStore()
  const user = await store.users.findByEmail(input.email.toLowerCase())

  const validPassword = user ? await bcrypt.compare(input.password, user.passwordHash) : false
  if (!user || !validPassword) {
    throw new HttpError(401, 'Invalid email or password', 'INVALID_CREDENTIALS')
  }

  return { user: toPublicUser(user), token: signToken(user) }
}

export async function provisionTeacher(
  input: ProvisionTeacherInput,
  schoolName: string,
): Promise<User> {
  const store = getStore()
  const email = input.email.toLowerCase()
  if (await store.users.findByEmail(email)) {
    throw new HttpError(409, 'An account with this email already exists', 'EMAIL_TAKEN')
  }
  const passwordHash = await bcrypt.hash(input.password, 10)
  const user = await store.users.create({
    name: input.name.trim(),
    email,
    passwordHash,
    role: 'teacher',
    subjects: input.subjects,
    schoolName: schoolName.trim(),
  })
  return toPublicUser(user)
}

export async function listTeachers(schoolName: string): Promise<User[]> {
  const teachers = await getStore().users.listBySchool(schoolName, 'teacher')
  return teachers.map(toPublicUser)
}
