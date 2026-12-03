import { app } from './app'
import { env, isSupabaseConfigured } from './config/env'

app.listen(env.port, '0.0.0.0', () => {
  const mode = isSupabaseConfigured() ? 'supabase' : 'in-memory (dev only)'
  console.log(`[api] BZ Virtual Lab backend listening on 0.0.0.0:${env.port}`)
  console.log(`[api] Android emulator clients can use http://10.0.2.2:${env.port}/api`)
  console.log(`[api] storage: ${mode}`)
})
