import cors from 'cors'
import express from 'express'
import { env } from './config/env'
import { errorHandler, notFoundHandler } from './middleware/errorHandler'
import { apiRouter } from './routes'

export const app = express()

const allowedOrigins = [
  ...env.corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  'http://localhost:5173',
  'http://localhost:8081',
  'https://bz-virtual-lab-rwanda.vercel.app',
]

app.use(
  cors({
    origin: allowedOrigins.includes('*') ? true : allowedOrigins,
    credentials: true,
  }),
)

app.use(express.json({ limit: '2mb' }))

app.use('/api', apiRouter)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
