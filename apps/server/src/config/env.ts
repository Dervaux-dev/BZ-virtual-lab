import 'dotenv/config'

const storage = (process.env.STORAGE ?? '').trim().toLowerCase()
const parsedTrialDays = Number(process.env.TRIAL_DAYS ?? 30)

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  storage,
  supabaseUrl: (process.env.SUPABASE_URL ?? '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim(),
  schoolAdminApiKey: (process.env.SCHOOL_ADMIN_API_KEY ?? '').trim(),
  trialDays: Number.isFinite(parsedTrialDays) ? Math.max(0, Math.floor(parsedTrialDays)) : 30,
  mtnMomoBaseUrl: (process.env.MTN_MOMO_BASE_URL ?? 'https://sandbox.momodeveloper.mtn.com').trim(),
  mtnMomoTargetEnvironment: (process.env.MTN_MOMO_TARGET_ENVIRONMENT ?? 'sandbox').trim(),
  mtnMomoSubscriptionKey: (process.env.MTN_MOMO_SUBSCRIPTION_KEY ?? '').trim(),
  mtnMomoApiUser: (process.env.MTN_MOMO_API_USER ?? '').trim(),
  mtnMomoApiKey: (process.env.MTN_MOMO_API_KEY ?? '').trim(),
  airtelMoneyBaseUrl: (process.env.AIRTEL_MONEY_BASE_URL ?? 'https://openapiuat.airtel.africa').trim(),
  airtelMoneyClientId: (process.env.AIRTEL_MONEY_CLIENT_ID ?? '').trim(),
  airtelMoneyClientSecret: (process.env.AIRTEL_MONEY_CLIENT_SECRET ?? '').trim(),
}

export function isSupabaseConfigured(): boolean {
  if (env.storage === 'memory') return false
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey)
}

export function isProduction(): boolean {
  return env.nodeEnv === 'production'
}
