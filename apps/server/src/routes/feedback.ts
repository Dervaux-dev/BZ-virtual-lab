import { Router } from 'express'
import { feedbackCreateSchema } from '../lib/schemas'
import { requireAuth, requireSchoolAdmin } from '../middleware/auth'
import { validateBody } from '../lib/validate'
import {
  createFeedback,
  listFeedback,
  updateFeedbackStatus,
} from '../services/feedbackService'

export const feedbackRouter = Router()

feedbackRouter.post(
  '/',
  requireAuth,
  validateBody(feedbackCreateSchema),
  async (req, res) => {
    const feedback = await createFeedback(req.user!.id, {
      message: req.body.message,
      rating: req.body.rating,
    })
    res.status(201).json({ data: feedback })
  },
)

feedbackRouter.get('/', requireAuth, requireSchoolAdmin, async (_req, res) => {
  res.json({ data: await listFeedback() })
})

feedbackRouter.patch(
  '/:id/status',
  requireAuth,
  requireSchoolAdmin,
  async (req, res) => {
    const { status } = req.body
    if (!status || !['open', 'corrected', 'dismissed'].includes(status)) {
      res.status(400).json({ error: { message: 'Invalid status' } })
      return
    }
    const feedback = await updateFeedbackStatus(String(req.params.id), status as 'open' | 'corrected' | 'dismissed')
    res.json({ data: feedback })
  },
)
