import { Router } from 'express'
import { itemTypes, itemsForSubject, subjects } from '../data/catalog'
import { HttpError } from '../lib/errors'
import { isSubject } from '../services/experimentService'

export const catalogRouter = Router()

catalogRouter.get('/subjects', (_req, res) => {
  res.json({ data: subjects })
})

catalogRouter.get('/items', (req, res) => {
  const subject = req.query.subject

  if (subject === undefined) {
    res.json({ data: itemTypes })
    return
  }

  if (typeof subject !== 'string' || !isSubject(subject)) {
    throw new HttpError(400, 'Unknown subject. Use chemistry, biology or physics.', 'INVALID_SUBJECT')
  }

  res.json({ data: itemsForSubject(subject) })
})
