import { Router } from 'express'
import { authRouter } from './auth'
import { catalogRouter } from './catalog'
import { experimentsRouter } from './experiments'

export const apiRouter = Router()

apiRouter.get('/health', (_req, res) => {
  res.json({ data: { status: 'ok', timestamp: new Date().toISOString() } })
})

apiRouter.use('/auth', authRouter)
apiRouter.use('/catalog', catalogRouter)
apiRouter.use('/experiments', experimentsRouter)
