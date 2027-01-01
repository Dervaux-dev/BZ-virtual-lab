import { Router } from 'express'
import { validateBody } from '../lib/validate'
import { loginSchema, provisionSchoolAdminSchema, provisionTeacherSchema, registerSchema } from '../lib/schemas'
import { requireAuth, requireSchoolAdmin } from '../middleware/auth'
import {
  listTeachers,
  loginUser,
  provisionSchoolAdmin,
  provisionTeacher,
  registerUser,
} from '../services/authService'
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

// School administrators create teacher accounts for their school.
authRouter.post(
  '/teacher',
  requireAuth,
  requireSchoolAdmin,
  validateBody(provisionTeacherSchema),
  async (req, res) => {
    const user = await provisionTeacher(req.body, req.user!.schoolName!)
    res.status(201).json({ data: { user } })
  },
)

// Students and school admins list teachers from their own school.
// Students see this to know who their assigned teacher is.
authRouter.get('/teachers', requireAuth, async (req, res) => {
  const schoolName = req.user!.schoolName
  if (!schoolName) {
    res.json({ data: [] })
    return
  }
  res.json({ data: await listTeachers(schoolName) })
})
