import { Router } from 'express'
import {
  assignmentCreateSchema,
  assignmentSubmitSchema,
  classAddMemberSchema,
  classCreateSchema,
  labRunSchema,
} from '../lib/schemas'
import { validateBody } from '../lib/validate'
import { requireAuth, requireTeacher } from '../middleware/auth'
import {
  addStudentToClass,
  createAssignment,
  createClass,
  getClassDetail,
  listClasses,
  listSchoolStudents,
  listStudentAssignments,
  recordLabRun,
  submitAssignment,
} from '../services/classService'

export const classesRouter = Router()

classesRouter.post(
  '/',
  requireAuth,
  requireTeacher,
  validateBody(classCreateSchema),
  async (req, res) => {
    const teachingClass = await createClass(req.user!, req.body)
    res.status(201).json({ data: teachingClass })
  },
)

classesRouter.get('/', requireAuth, async (req, res) => {
  res.json({ data: await listClasses(req.user!) })
})

// Registered before `/:id` so "students" is not treated as a class id.
classesRouter.get('/students', requireAuth, requireTeacher, async (req, res) => {
  res.json({ data: await listSchoolStudents(req.user!) })
})

classesRouter.get('/:id', requireAuth, requireTeacher, async (req, res) => {
  res.json({ data: await getClassDetail(req.user!, String(req.params.id)) })
})

classesRouter.post(
  '/:id/members',
  requireAuth,
  requireTeacher,
  validateBody(classAddMemberSchema),
  async (req, res) => {
    const detail = await addStudentToClass(
      req.user!,
      String(req.params.id),
      String(req.body.studentId),
    )
    res.status(201).json({ data: detail })
  },
)

classesRouter.post(
  '/:id/assignments',
  requireAuth,
  requireTeacher,
  validateBody(assignmentCreateSchema),
  async (req, res) => {
    const assignment = await createAssignment(req.user!, String(req.params.id), req.body)
    res.status(201).json({ data: assignment })
  },
)

export const assignmentsRouter = Router()

assignmentsRouter.get('/', requireAuth, async (req, res) => {
  res.json({ data: await listStudentAssignments(req.user!) })
})

assignmentsRouter.post(
  '/:id/submit',
  requireAuth,
  validateBody(assignmentSubmitSchema),
  async (req, res) => {
    const submission = await submitAssignment(req.user!, String(req.params.id), req.body.note)
    res.json({ data: submission })
  },
)

export const activityRouter = Router()

activityRouter.post('/runs', requireAuth, validateBody(labRunSchema), async (req, res) => {
  const run = await recordLabRun(req.user!, req.body)
  res.status(201).json({ data: run })
})
