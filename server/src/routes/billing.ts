import { Router } from 'express'
import { createSchoolCodeSchema, paymentCreateSchema, schoolCodeSchema } from '../lib/schemas'
import { requireAuth } from '../middleware/auth'
import { validateBody } from '../lib/validate'
import {
  createMonthlyPayment,
  createSchoolAccessCode,
  deactivateSchoolAccessCode,
  applySchoolAccessCode,
  getBillingStatus,
  refreshMonthlyPayment,
  verifySchoolAdminKey,
} from '../services/billingService'

export const billingRouter = Router()

billingRouter.get('/status', requireAuth, async (req, res) => {
  res.json({ data: await getBillingStatus(req.user!.id) })
})

billingRouter.post('/school-code', requireAuth, validateBody(schoolCodeSchema), async (req, res) => {
  await applySchoolAccessCode(req.user!.id, req.body.code)
  res.json({ data: await getBillingStatus(req.user!.id) })
})

billingRouter.post('/payments', requireAuth, validateBody(paymentCreateSchema), async (req, res) => {
  const result = await createMonthlyPayment(req.user!.id, req.body.provider, req.body.phone)
  res.status(result.initiation === 'submitted' ? 201 : 200).json({ data: result })
})

billingRouter.get('/payments/:id', requireAuth, async (req, res) => {
  res.json({ data: await refreshMonthlyPayment(req.user!.id, String(req.params.id)) })
})

billingRouter.post(
  '/admin/school-codes',
  validateBody(createSchoolCodeSchema),
  async (req, res) => {
    verifySchoolAdminKey(req.get('X-School-Admin-Key'))
    const code = await createSchoolAccessCode(req.body.schoolName)
    res.status(201).json({ data: code })
  },
)

billingRouter.post('/admin/school-codes/:id/deactivate', async (req, res) => {
  verifySchoolAdminKey(req.get('X-School-Admin-Key'))
  const code = await deactivateSchoolAccessCode(String(req.params.id))
  res.json({ data: code })
})
