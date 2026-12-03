import { env } from '../config/env'
import { HttpError } from '../lib/errors'
import type { PaymentAttempt, PaymentProvider } from '../store/types'

export type ProviderPaymentStatus = 'pending' | 'successful' | 'failed'

export class GatewayRejectedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GatewayRejectedError'
  }
}

export class GatewayUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GatewayUnavailableError'
  }
}

interface TokenCache {
  value: string
  expiresAt: number
}

const tokens = new Map<PaymentProvider, TokenCache>()

function isConfigured(provider: PaymentProvider): boolean {
  if (provider === 'mtn') {
    return Boolean(
      env.mtnMomoSubscriptionKey && env.mtnMomoApiUser && env.mtnMomoApiKey,
    )
  }
  return Boolean(env.airtelMoneyClientId && env.airtelMoneyClientSecret)
}

export function assertProviderConfigured(provider: PaymentProvider): void {
  if (!isConfigured(provider)) {
    throw new HttpError(503, `${provider === 'mtn' ? 'MTN MoMo' : 'Airtel Money'} is not configured`, 'PAYMENT_PROVIDER_UNAVAILABLE')
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new Error('Unexpected response format')
    }
    return body as Record<string, unknown>
  } catch {
    throw new GatewayUnavailableError('The payment provider returned an unreadable response')
  }
}

async function providerRequest(
  url: string,
  init: RequestInit,
  operation: 'initiate' | 'status',
): Promise<Record<string, unknown>> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)
  let response: Response
  try {
    response = await fetch(url, { ...init, signal: controller.signal })
  } catch {
    throw new GatewayUnavailableError('Could not reach the payment provider')
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok) {
    if (operation === 'initiate' && response.status >= 400 && response.status < 500) {
      throw new GatewayRejectedError('The payment provider rejected the payment request')
    }
    throw new GatewayUnavailableError('The payment provider could not process the request')
  }
  if (response.status === 202 || response.status === 204) return {}
  return readJson(response)
}

async function bearerToken(provider: PaymentProvider): Promise<string> {
  const cached = tokens.get(provider)
  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.value

  let url: string
  let headers: Record<string, string>
  let body: Record<string, string>
  if (provider === 'mtn') {
    const credentials = Buffer.from(`${env.mtnMomoApiUser}:${env.mtnMomoApiKey}`).toString('base64')
    url = `${env.mtnMomoBaseUrl.replace(/\/+$/, '')}/collection/token/`
    headers = {
      Authorization: `Basic ${credentials}`,
      'Ocp-Apim-Subscription-Key': env.mtnMomoSubscriptionKey,
      'Content-Type': 'application/json',
    }
    body = {}
  } else {
    url = `${env.airtelMoneyBaseUrl.replace(/\/+$/, '')}/auth/oauth2/token`
    headers = { 'Content-Type': 'application/json', Accept: 'application/json' }
    body = {
      client_id: env.airtelMoneyClientId,
      client_secret: env.airtelMoneyClientSecret,
      grant_type: 'client_credentials',
      scope: 'payments',
      country: 'RW',
      currency: 'RWF',
    }
  }

  const response = await providerRequest(
    url,
    { method: 'POST', headers, body: JSON.stringify(body) },
    'initiate',
  )
  const token = response.access_token
  if (typeof token !== 'string' || token.length === 0) {
    throw new GatewayUnavailableError('The payment provider did not return an access token')
  }
  const expiresIn = typeof response.expires_in === 'number' ? response.expires_in : 300
  tokens.set(provider, { value: token, expiresAt: Date.now() + expiresIn * 1000 })
  return token
}

export function normalizeRwandaPhone(phone: string): string {
  const digits = phone.replace(/[\s()+-]/g, '').replace(/^00/, '')
  const international = digits.startsWith('0') ? `250${digits.slice(1)}` : digits
  if (!/^2507\d{8}$/.test(international)) {
    throw new HttpError(400, 'Enter a valid Rwandan mobile number', 'INVALID_PHONE_NUMBER')
  }
  return international
}

export async function initiatePayment(payment: PaymentAttempt): Promise<void> {
  assertProviderConfigured(payment.provider)
  const phone = normalizeRwandaPhone(payment.phone)
  const token = await bearerToken(payment.provider)

  if (payment.provider === 'mtn') {
    const url = `${env.mtnMomoBaseUrl.replace(/\/+$/, '')}/collection/v1_0/requesttopay`
    await providerRequest(
      url,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Reference-Id': payment.id,
          'X-Target-Environment': env.mtnMomoTargetEnvironment,
          'Ocp-Apim-Subscription-Key': env.mtnMomoSubscriptionKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: '1000',
          currency: 'RWF',
          externalId: payment.id,
          payer: { partyIdType: 'MSISDN', partyId: phone },
          payerMessage: 'BZ Virtual Lab monthly subscription',
          payeeNote: 'BZ Virtual Lab monthly subscription',
        }),
      },
      'initiate',
    )
    return
  }

  const url = `${env.airtelMoneyBaseUrl.replace(/\/+$/, '')}/merchant/v1/payments/`
  await providerRequest(
    url,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Country': 'RW',
        'X-Currency': 'RWF',
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        reference: 'BZ Virtual Lab monthly subscription',
        subscriber: { country: 'RW', currency: 'RWF', msisdn: phone },
        transaction: { amount: 1000, country: 'RW', currency: 'RWF', id: payment.id },
      }),
    },
    'initiate',
  )
}

function parseStatus(value: unknown): ProviderPaymentStatus {
  if (typeof value !== 'string') return 'pending'
  const status = value.toUpperCase()
  if (status === 'SUCCESSFUL' || status === 'TS') return 'successful'
  if (status === 'FAILED' || status === 'TF') return 'failed'
  return 'pending'
}

export async function getProviderPaymentStatus(
  payment: PaymentAttempt,
): Promise<ProviderPaymentStatus> {
  assertProviderConfigured(payment.provider)
  const token = await bearerToken(payment.provider)

  if (payment.provider === 'mtn') {
    const url = `${env.mtnMomoBaseUrl.replace(/\/+$/, '')}/collection/v1_0/requesttopay/${encodeURIComponent(payment.id)}`
    const response = await providerRequest(
      url,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Target-Environment': env.mtnMomoTargetEnvironment,
          'Ocp-Apim-Subscription-Key': env.mtnMomoSubscriptionKey,
        },
      },
      'status',
    )
    return parseStatus(response.status)
  }

  const url = `${env.airtelMoneyBaseUrl.replace(/\/+$/, '')}/standard/v1/payments/${encodeURIComponent(payment.id)}`
  const response = await providerRequest(
    url,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Country': 'RW',
        'X-Currency': 'RWF',
        Accept: 'application/json',
      },
    },
    'status',
  )
  const data = response.data
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return 'pending'
  const transaction = (data as Record<string, unknown>).transaction
  if (typeof transaction !== 'object' || transaction === null || Array.isArray(transaction)) {
    return 'pending'
  }
  return parseStatus((transaction as Record<string, unknown>).status)
}
