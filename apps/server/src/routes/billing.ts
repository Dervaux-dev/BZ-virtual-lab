import { Router } from 'express'
import { createSchoolCodeSchema, paymentCreateSchema, schoolCodeSchema } from '../lib/schemas'
import { requireAuth, requireSchoolAdmin } from '../middleware/auth'
import { validateBody } from '../lib/validate'
import {
  createMonthlyPayment,
  createSchoolAccessCode,
  deactivateSchoolAccessCode,
  getSchoolAccessCodes,
  applySchoolAccessCode,
  getBillingStatus,
  refreshMonthlyPayment,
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
  requireAuth,
  requireSchoolAdmin,
  validateBody(createSchoolCodeSchema),
  async (req, res) => {
    const code = await createSchoolAccessCode(
      req.user!.schoolName!,
      req.body.expiresAt,
      req.body.maxUses,
    )
    res.status(201).json({ data: code })
  },
)

billingRouter.get('/admin/school-codes', requireAuth, requireSchoolAdmin, async (req, res) => {
  res.json({ data: await getSchoolAccessCodes(req.user!.schoolName!) })
})

billingRouter.post('/admin/school-codes/:id/deactivate', requireAuth, requireSchoolAdmin, async (req, res) => {
  const code = await deactivateSchoolAccessCode(String(req.params.id), req.user!.schoolName!)
  res.json({ data: code })
})
