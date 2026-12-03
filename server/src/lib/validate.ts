import type { RequestHandler } from 'express'
import type { ZodTypeAny } from 'zod'
import { HttpError } from './errors'

export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
        .join('; ')
      next(new HttpError(400, message, 'VALIDATION_ERROR'))
      return
    }
    req.body = result.data
    next()
  }
}
