import { HttpError } from '../lib/errors'
import { getStore } from '../store'
import type { Feedback, FeedbackStatus } from '../store/types'

export async function createFeedback(
  userId: string,
  input: { message: string; rating: number },
): Promise<Feedback> {
  return getStore().feedback.create(userId, input)
}

export async function listFeedback(): Promise<Feedback[]> {
  return getStore().feedback.list()
}

export async function updateFeedbackStatus(
  id: string,
  status: FeedbackStatus,
): Promise<Feedback> {
  const feedback = await getStore().feedback.updateStatus(id, status)
  if (!feedback) throw new HttpError(404, 'Feedback not found', 'NOT_FOUND')
  return feedback
}
