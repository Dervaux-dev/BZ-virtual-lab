import { Router } from 'express'
import { validateBody } from '../lib/validate'
import { experimentCreateSchema, experimentUpdateSchema } from '../lib/schemas'
import { requireAuth } from '../middleware/auth'
import { requireLabAccess } from '../middleware/requireLabAccess'
import {
  createExperiment,
  deleteExperiment,
  getExperiment,
  listExperiments,
  updateExperiment,
} from '../services/experimentService'

export const experimentsRouter = Router()

experimentsRouter.use(requireAuth, requireLabAccess)

experimentsRouter.get('/', async (req, res) => {
  const experiments = await listExperiments(req.user!.id)
  res.json({ data: experiments })
})

experimentsRouter.post('/', validateBody(experimentCreateSchema), async (req, res) => {
  const experiment = await createExperiment(req.user!.id, req.body)
  res.status(201).json({ data: experiment })
})

experimentsRouter.get('/:id', async (req, res) => {
  const experiment = await getExperiment(String(req.params.id), req.user!.id)
  res.json({ data: experiment })
})

experimentsRouter.patch('/:id', validateBody(experimentUpdateSchema), async (req, res) => {
  const experiment = await updateExperiment(String(req.params.id), req.user!.id, req.body)
  res.json({ data: experiment })
})

experimentsRouter.delete('/:id', async (req, res) => {
  await deleteExperiment(String(req.params.id), req.user!.id)
  res.status(204).send()
})
