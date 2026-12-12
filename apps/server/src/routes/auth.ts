import { Router } from 'express'
import { validateBody } from '../lib/validate'
import { loginSchema, provisionSchoolAdminSchema, registerSchema } from '../lib/schemas'
import { requireAuth } from '../middleware/auth'
import { loginUser, provisionSchoolAdmin, registerUser } from '../services/authService'
import { verifySchoolAdminKey } from '../services/billingService'

export const authRouter = Router()

authRouter.post('/register', validateBody(registerSchema), async (req, res) => {
  const result = await registerUser(req.body)
  res.status(201).json({ data: result })
})

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  const result = await loginUser(req.body)
  res.json({ data: result })
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ data: { user: req.user } })
})

authRouter.post('/admin/school', validateBody(provisionSchoolAdminSchema), async (req, res) => {
  verifySchoolAdminKey(req.get('X-School-Admin-Key'))
  const result = await provisionSchoolAdmin(req.body)
  res.status(201).json({ data: result })
})
