import { Router } from 'express'
import { authRouter } from './auth'
import { billingRouter } from './billing'
import { catalogRouter } from './catalog'
import { activityRouter, assignmentsRouter, classesRouter } from './classes'
import { experimentsRouter } from './experiments'
import { feedbackRouter } from './feedback'

export const apiRouter = Router()

apiRouter.get('/health', (_req, res) => {
  res.json({ data: { status: 'ok', timestamp: new Date().toISOString() } })
})

apiRouter.use('/auth', authRouter)
apiRouter.use('/billing', billingRouter)
apiRouter.use('/catalog', catalogRouter)
apiRouter.use('/classes', classesRouter)
apiRouter.use('/assignments', assignmentsRouter)
apiRouter.use('/activity', activityRouter)
apiRouter.use('/experiments', experimentsRouter)
apiRouter.use('/feedback', feedbackRouter)
