import type { RequestHandler } from 'express'
import { HttpError } from '../lib/errors'
import { toPublicUser, verifyToken } from '../services/authService'
import { getStore } from '../store'

export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      throw new HttpError(401, 'Missing bearer token', 'UNAUTHORIZED')
    }

    const userId = verifyToken(header.slice('Bearer '.length).trim())
    if (!userId) throw new HttpError(401, 'Invalid token', 'UNAUTHORIZED')

    const user = await getStore().users.findById(userId)
    if (!user) throw new HttpError(401, 'Account no longer exists', 'UNAUTHORIZED')

    req.user = toPublicUser(user)
    next()
  } catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, 'Invalid or expired token', 'UNAUTHORIZED'))
  }
}

export const requireTeacher: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'teacher') {
    next(new HttpError(403, 'Teacher access required', 'FORBIDDEN'))
    return
  }
  next()
}

export const requireSchoolAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'admin' || !req.user.schoolName) {
    next(new HttpError(403, 'School administrator access required', 'FORBIDDEN'))
    return
  }
  next()
}
