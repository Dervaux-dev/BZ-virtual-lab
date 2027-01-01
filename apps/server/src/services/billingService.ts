import { randomBytes, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env'
import { HttpError } from '../lib/errors'
import { getStore } from '../store'
import { PendingPaymentExistsError } from '../store/types'
import type { PaymentAttempt, PaymentProvider, SchoolAccessCode } from '../store/types'
import {
  assertProviderConfigured,
  GatewayRejectedError,
  GatewayUnavailableError,
  getProviderPaymentStatus,
  initiatePayment,
  normalizeRwandaPhone,
} from './paymentProviders'

export interface PublicPayment {
  id: string
  provider: PaymentProvider
  status: PaymentAttempt['status']
  createdAt: string
}

function toPublicPayment(payment: PaymentAttempt): PublicPayment {
  return {
    id: payment.id,
    provider: payment.provider,
    status: payment.status,
    createdAt: payment.createdAt,
  }
}

export async function getBillingStatus(userId: string) {
  const store = getStore()
  const access = await store.access.getStatus(userId)
  const now = new Date()
  const paidUntil = access.paidUntil && new Date(access.paidUntil) > now
    ? access.paidUntil
    : null
  const trialEndsAt = access.trialEndsAt && new Date(access.trialEndsAt) > now
    ? access.trialEndsAt
    : null
  const onTrial = Boolean(trialEndsAt)
  const trialDaysRemaining = trialEndsAt
    ? Math.max(1, Math.ceil((new Date(trialEndsAt).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
    : 0
  const pendingPayment = await store.payments.findPending(userId)

  return {
    hasAccess: Boolean(access.schoolName || paidUntil || onTrial),
    method: access.schoolName
      ? 'school' as const
      : paidUntil
        ? 'subscription' as const
        : onTrial
          ? 'trial' as const
          : null,
    schoolName: access.schoolName,
    paidUntil,
    trialEndsAt,
    onTrial,
    trialDaysRemaining,
    pendingPayment: pendingPayment ? toPublicPayment(pendingPayment) : null,
  }
}

export async function createSchoolAccessCode(
  schoolName: string,
  expiresAt?: string | null,
  maxUses?: number | null,
): Promise<SchoolAccessCode> {
  const code = `BZ-${randomBytes(12).toString('hex').toUpperCase()}`
  return getStore().schoolCodes.create(schoolName.trim(), code, { expiresAt, maxUses })
}

export async function getSchoolAccessCodes(schoolName: string): Promise<SchoolAccessCode[]> {
  return getStore().schoolCodes.listBySchool(schoolName)
}

export async function deactivateSchoolAccessCode(
  id: string,
  schoolName: string,
): Promise<SchoolAccessCode> {
  const code = await getStore().schoolCodes.deactivate(id)
  if (!code) throw new HttpError(404, 'School access code not found', 'NOT_FOUND')
  if (code.schoolName !== schoolName) {
    throw new HttpError(403, 'You cannot manage another school’s access code', 'FORBIDDEN')
  }
  return code
}

export async function applySchoolAccessCode(userId: string, value: string): Promise<void> {
  const store = getStore()
  if (await store.payments.findPending(userId)) {
    throw new HttpError(
      409,
      'Check or resolve the pending payment before applying a school access code',
      'PAYMENT_PENDING',
    )
  }
  const code = await store.schoolCodes.findActiveByCode(value.trim().toUpperCase())
  if (!code) throw new HttpError(400, 'The school access code is invalid or inactive', 'INVALID_SCHOOL_CODE')
  await store.access.assignSchoolCode(userId, code.id)
  await store.users.setSchoolName(userId, code.schoolName)
}

export function verifySchoolAdminKey(suppliedKey: string | undefined): void {
  if (!env.schoolAdminApiKey) {
    throw new HttpError(503, 'School code administration is not configured', 'ADMIN_API_UNAVAILABLE')
  }
  if (!suppliedKey) {
    throw new HttpError(401, 'Missing school administrator key', 'UNAUTHORIZED')
  }

  const expected = Buffer.from(env.schoolAdminApiKey)
  const supplied = Buffer.from(suppliedKey)
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    throw new HttpError(401, 'Invalid school administrator key', 'UNAUTHORIZED')
  }
}

export async function createMonthlyPayment(
  userId: string,
  provider: PaymentProvider,
  phone: string,
) {
  const status = await getBillingStatus(userId)
  if (status.hasAccess) {
    throw new HttpError(409, 'Your account already has access', 'ACCESS_ALREADY_ACTIVE')
  }

  const existing = status.pendingPayment
  if (existing) {
    return {
      payment: existing,
      initiation: 'existing' as const,
      message: 'A payment request is already pending. Check its status before starting another.',
    }
  }

  assertProviderConfigured(provider)
  const normalizedPhone = normalizeRwandaPhone(phone)
  let payment: PaymentAttempt
  try {
    payment = await getStore().payments.create(userId, provider, normalizedPhone)
  } catch (error) {
    if (!(error instanceof PendingPaymentExistsError)) throw error
    const pending = await getStore().payments.findPending(userId)
    if (!pending) throw error
    return {
      payment: toPublicPayment(pending),
      initiation: 'existing' as const,
      message: 'A payment request is already pending. Check its status before starting another.',
    }
  }

  try {
    await initiatePayment(payment)
    return {
      payment: toPublicPayment(payment),
      initiation: 'submitted' as const,
      message: 'Approve the payment request on your phone, then check its status here.',
    }
  } catch (error) {
    if (error instanceof GatewayRejectedError) {
      await getStore().payments.markFailed(payment.id)
      return {
        payment: { ...toPublicPayment(payment), status: 'failed' as const },
        initiation: 'rejected' as const,
        message: error.message,
      }
    }
    if (error instanceof GatewayUnavailableError) {
      return {
        payment: toPublicPayment(payment),
        initiation: 'unknown' as const,
        message: 'The request could not be confirmed. Check this payment status before trying again.',
      }
    }
    throw error
  }
}

export async function refreshMonthlyPayment(userId: string, id: string) {
  const store = getStore()
  const payment = await store.payments.findById(id, userId)
  if (!payment) throw new HttpError(404, 'Payment not found', 'NOT_FOUND')
  if (payment.status !== 'pending') {
    return { payment: toPublicPayment(payment), paidUntil: null }
  }

  let providerStatus: Awaited<ReturnType<typeof getProviderPaymentStatus>>
  try {
    providerStatus = await getProviderPaymentStatus(payment)
  } catch (error) {
    if (error instanceof GatewayUnavailableError || error instanceof GatewayRejectedError) {
      throw new HttpError(503, error.message, 'PAYMENT_STATUS_UNAVAILABLE')
    }
    throw error
  }

  if (providerStatus === 'failed') {
    await store.payments.markFailed(payment.id)
    return {
      payment: { ...toPublicPayment(payment), status: 'failed' as const },
      paidUntil: null,
    }
  }
  if (providerStatus === 'successful') {
    const completion = await store.payments.complete(payment.id)
    if (!completion) {
      throw new HttpError(409, 'Payment can no longer be completed', 'PAYMENT_NOT_COMPLETABLE')
    }
    return {
      payment: toPublicPayment(completion.payment),
      paidUntil: completion.paidUntil,
    }
  }
  return { payment: toPublicPayment(payment), paidUntil: null }
}
