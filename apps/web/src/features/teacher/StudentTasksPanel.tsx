import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '../../lib/api'
import type { StudentAssignment, TeachingClass } from '../../lib/api'
import { useSession } from '../../store/session'

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )
}

/**
 * Tasks assigned by a teacher. A student only sees this panel after the school
 * has assigned them to a class; students can no longer join a class by code.
 */
export function StudentTasksPanel() {
  const { t } = useTranslation()
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const [classes, setClasses] = useState<TeachingClass[]>([])
  const [assignments, setAssignments] = useState<StudentAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const canUse = !isGuest && user?.role === 'student'

  const load = async (): Promise<void> => {
    const [nextClasses, nextAssignments] = await Promise.all([
      api.listClasses(),
      api.listAssignments(),
    ])
    setClasses(nextClasses)
    setAssignments(nextAssignments)
  }

  useEffect(() => {
    if (!canUse) {
      setLoading(false)
      return
    }
    let active = true
    void (async () => {
      try {
        const [nextClasses, nextAssignments] = await Promise.all([
          api.listClasses(),
          api.listAssignments(),
        ])
        if (!active) return
        setClasses(nextClasses)
        setAssignments(nextAssignments)
      } catch {
        // Non-fatal: the panel is supplementary.
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [canUse])

  if (!canUse) return null
  // Wait until we know whether the student was assigned; show nothing until then.
  if (loading) return null
  // Only students assigned to a class by their teacher see teacher tasks.
  if (classes.length === 0) return null

  const handleSubmit = async (assignmentId: string): Promise<void> => {
    setSubmittingId(assignmentId)
    setError('')
    setNotice('')
    try {
      await api.submitAssignment(assignmentId, '')
      setNotice(t('teacher.taskSubmitted'))
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('teacher.submitError'))
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <section className="mt-10 rounded-xl border border-[#e0e3fb] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">{t('teacher.studentTasksKicker')}</p>
          <h2 className="mt-1 text-2xl font-bold text-[#172554]">{t('teacher.studentTasksTitle')}</h2>
          <p className="mt-1 text-sm text-[#6470a3]">{t('teacher.studentTasksHint')}</p>
        </div>
      </div>

      {error && <p className="mt-4 rounded-md border border-[#f0c9c9] bg-[#fdecec] px-4 py-3 text-sm text-[#a12d2d]">{error}</p>}
      {notice && <p className="mt-4 rounded-md border border-[#c7d2fe] bg-[#eef2ff] px-4 py-3 text-sm text-[#3730a3]">{notice}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {classes.map((teachingClass) => (
          <span key={teachingClass.id} className="rounded-full bg-[#f4f5ff] px-3 py-1 text-xs font-semibold text-[#4c559b]">
            {teachingClass.name} · {t(`subjects.${teachingClass.subject}`)} · {teachingClass.teacherName}
          </span>
        ))}
      </div>

      <div className="mt-6">
        <h3 className="text-base font-semibold text-[#172554]">{t('teacher.myAssignments')}</h3>
        {assignments.length === 0 ? (
          <p className="mt-2 text-sm text-[#6470a3]">{t('teacher.noAssignments')}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {assignments.map((assignment) => {
              const done = Boolean(assignment.submittedAt)
              return (
                <li key={assignment.id} className="rounded-lg border border-[#e0e3fb] px-4 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#6268d9]">{t(`subjects.${assignment.subject}`)}</span>
                        <span className="text-xs text-[#7b86ab]">{assignment.className}</span>
                      </div>
                      <h4 className="mt-1 font-semibold text-[#172554]">{assignment.title}</h4>
                      {assignment.instructions && <p className="mt-1 text-sm text-[#6470a3]">{assignment.instructions}</p>}
                      <p className="mt-2 text-xs text-[#7b86ab]">{t('teacher.due')}: {formatDate(assignment.dueAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {done ? (
                        <span className="rounded-full bg-[#e8f7ee] px-3 py-1 text-xs font-semibold text-[#1f7a45]">
                          {t('teacher.done')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={submittingId === assignment.id}
                          onClick={() => void handleSubmit(assignment.id)}
                          className="rounded-lg bg-[#6268d9] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5359c4] disabled:opacity-50"
                        >
                          {submittingId === assignment.id ? t('common.loading') : t('teacher.markDone')}
                        </button>
                      )}
                    </div>
                  </div>
                  {!done && (
                    <p className="mt-2 text-xs text-[#7b86ab]">{t('teacher.submitNeedsRun')}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
