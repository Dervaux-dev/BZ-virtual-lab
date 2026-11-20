import 'dotenv/config'

const storage = (process.env.STORAGE ?? '').trim().toLowerCase()

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  storage,
  supabaseUrl: (process.env.SUPABASE_URL ?? '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim(),
}

export function isSupabaseConfigured(): boolean {
  if (env.storage === 'memory') return false
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey)
}

export function isProduction(): boolean {
  return env.nodeEnv === 'production'
}
