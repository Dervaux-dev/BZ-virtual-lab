import type { ErrorRequestHandler, RequestHandler } from 'express'
import { env } from '../config/env'
import { HttpError } from '../lib/errors'

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { message: `Route ${req.method} ${req.originalUrl} not found` } })
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { message: error.message, code: error.code } })
    return
  }

  if (error instanceof Error) {
    console.error('[api] unhandled error:', error.message)
  }

  res.status(500).json({
    error: {
      message: 'Internal server error',
      ...(env.nodeEnv === 'development' && error instanceof Error ? { detail: error.message } : {}),
    },
  })
}
