import { Router } from 'express'
import { validateBody } from '../lib/validate'
import { loginSchema, registerSchema } from '../lib/schemas'
import { requireAuth } from '../middleware/auth'
import { loginUser, registerUser } from '../services/authService'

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
