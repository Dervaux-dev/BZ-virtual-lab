import { app } from './app'
import { env, isSupabaseConfigured } from './config/env'

app.listen(env.port, () => {
  const mode = isSupabaseConfigured() ? 'supabase' : 'in-memory (dev only)'
  console.log(`[api] BZ Virtual Lab backend listening on http://localhost:${env.port}`)
  console.log(`[api] storage: ${mode}`)
})
