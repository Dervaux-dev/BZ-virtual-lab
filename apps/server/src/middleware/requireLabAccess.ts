import type { RequestHandler } from 'express'
import { HttpError } from '../lib/errors'
import { getStore } from '../store'

export const requireLabAccess: RequestHandler = async (req, _res, next) => {
  try {
    const access = await getStore().access.getStatus(req.user!.id)
    const hasSchoolAccess = Boolean(access.schoolName)
    const hasPaidAccess = Boolean(access.paidUntil && new Date(access.paidUntil) > new Date())
    const hasTrialAccess = Boolean(access.trialEndsAt && new Date(access.trialEndsAt) > new Date())
    if (!hasSchoolAccess && !hasPaidAccess && !hasTrialAccess) {
      throw new HttpError(402, 'A school code or active monthly subscription is required', 'SUBSCRIPTION_REQUIRED')
    }
    next()
  } catch (error) {
    next(error)
  }
}
