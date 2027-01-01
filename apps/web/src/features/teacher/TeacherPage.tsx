import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { api, ApiError } from '../../lib/api'
import type { ClassDetail, StudentAccount, TeachingClass } from '../../lib/api'
import type { Subject } from '../../lib/types'
import { useSession } from '../../store/session'

const SUBJECTS: Subject[] = ['chemistry', 'biology', 'physics']

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )
}

function formatDateInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function TeacherPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useSession((state) => state.user)
  const logout = useSession((state) => state.logout)

  const [classes, setClasses] = useState<TeachingClass[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<ClassDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [className, setClassName] = useState('')
  const [classSubject, setClassSubject] = useState<Subject>('chemistry')
  const [creatingClass, setCreatingClass] = useState(false)

  const [schoolStudents, setSchoolStudents] = useState<StudentAccount[]>([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [addingStudent, setAddingStudent] = useState(false)

  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [creatingAssignment, setCreatingAssignment] = useState(false)

  const availableStudents = useMemo(() => {
    const memberIds = new Set(detail?.members.map((member) => member.studentId) ?? [])
    return schoolStudents.filter((student) => !memberIds.has(student.id))
  }, [schoolStudents, detail])

  const loadClasses = async (preferredId?: string | null): Promise<void> => {
    const data = await api.listClasses()
    setClasses(data)
    const nextId = preferredId ?? selectedId ?? data[0]?.id ?? null
    setSelectedId(nextId)
    if (nextId) {
      setDetailLoading(true)
      try {
        setDetail(await api.getClassDetail(nextId))
      } finally {
        setDetailLoading(false)
      }
    } else {
      setDetail(null)
    }
  }

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const [data, students] = await Promise.all([
          api.listClasses(),
          api.listSchoolStudents().catch(() => [] as StudentAccount[]),
        ])
        if (!active) return
        setSchoolStudents(students)
        setClasses(data)
        const first = data[0]?.id ?? null
        setSelectedId(first)
        if (first) {
          setDetailLoading(true)
          const d = await api.getClassDetail(first)
          if (!active) return
          setDetail(d)
        }
      } catch (err) {
        if (!active) return
        setError(err instanceof ApiError ? err.message : t('teacher.loadError'))
      } finally {
        if (active) {
          setLoading(false)
          setDetailLoading(false)
        }
      }
    })()
    return () => {
      active = false
    }
  }, [t])

  const openClass = async (id: string): Promise<void> => {
    setSelectedId(id)
    setSelectedStudentId('')
    setDetailLoading(true)
    setError('')
    try {
      setDetail(await api.getClassDetail(id))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('teacher.loadError'))
    } finally {
      setDetailLoading(false)
    }
  }

  const handleCreateClass = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    setCreatingClass(true)
    setError('')
    setNotice('')
    try {
      const created = await api.createClass({ name: className.trim(), subject: classSubject })
      setClassName('')
      setNotice(t('teacher.classCreated'))
      await loadClasses(created.id)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('teacher.loadError'))
    } finally {
      setCreatingClass(false)
    }
  }

  const handleAddStudent = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!selectedId || !selectedStudentId) return
    const student = schoolStudents.find((candidate) => candidate.id === selectedStudentId)
    setAddingStudent(true)
    setError('')
    setNotice('')
    try {
      setDetail(await api.addStudentToClass(selectedId, selectedStudentId))
      setSelectedStudentId('')
      setNotice(t('teacher.studentAdded', { name: student?.name ?? '' }))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('teacher.addStudentError'))
    } finally {
      setAddingStudent(false)
    }
  }

  const handleCreateAssignment = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (!selectedId) return
    setCreatingAssignment(true)
    setError('')
    setNotice('')
    try {
      await api.createAssignment(selectedId, {
        title: title.trim(),
        instructions: instructions.trim(),
        dueAt: formatDateInput(dueAt),
      })
      setTitle('')
      setInstructions('')
      setDueAt('')
      setNotice(t('teacher.assignmentCreated'))
      setDetail(await api.getClassDetail(selectedId))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('teacher.loadError'))
    } finally {
      setCreatingAssignment(false)
    }
  }

  const submissionFor = (assignmentId: string, studentId: string) =>
    detail?.submissions.find(
      (submission) => submission.assignmentId === assignmentId && submission.studentId === studentId,
    )

  return (
    <div className="min-h-screen bg-[#f4f5ff]">
      <header className="border-b border-[#e1e4fb] bg-white px-6 py-4 text-[#172554]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.22em] text-[#6268d9]">{t('app.name')}</p>
            <p className="text-xs text-[#6470a3]">{t('teacher.subtitle')}</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher />
            <span className="text-sm text-[#6470a3]">{user?.name}</span>
            <button
              type="button"
              onClick={() => navigate('/subjects')}
              className="rounded-lg border border-[#cbd2f7] px-3 py-1 text-xs font-semibold text-[#6268d9] hover:bg-[#f4f5ff]"
            >
              {t('teacher.backToSubjects')}
            </button>
            <button
              type="button"
              onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}
              className="rounded-lg border border-[#cbd2f7] px-3 py-1 text-xs font-semibold text-[#6268d9] hover:bg-[#f4f5ff]"
            >
              {t('common.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="text-3xl font-bold text-[#172554]">{t('teacher.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#6470a3]">{t('teacher.description')}</p>

        {error && <p className="mt-4 rounded-md border border-[#f0c9c9] bg-[#fdecec] px-4 py-3 text-sm text-[#a12d2d]">{error}</p>}
        {notice && <p className="mt-4 rounded-md border border-[#c7d2fe] bg-[#eef2ff] px-4 py-3 text-sm text-[#3730a3]">{notice}</p>}

        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <section className="space-y-6">
            <div className="rounded-xl border border-[#e0e3fb] bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-[#172554]">{t('teacher.createClass')}</h2>
              <form className="mt-4 space-y-3" onSubmit={handleCreateClass}>
                <label className="block text-sm font-medium text-[#172554]">
                  <span className="mb-1 block">{t('teacher.className')}</span>
                  <input
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
                    placeholder={t('teacher.classNamePlaceholder')}
                  />
                </label>
                <label className="block text-sm font-medium text-[#172554]">
                  <span className="mb-1 block">{t('teacher.subject')}</span>
                  <select
                    value={classSubject}
                    onChange={(e) => setClassSubject(e.target.value as Subject)}
                    className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
                  >
                    {SUBJECTS.map((subject) => (
                      <option key={subject} value={subject}>{t(`subjects.${subject}`)}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={creatingClass}
                  className="w-full rounded-lg bg-[#6268d9] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5359c4] disabled:opacity-50"
                >
                  {creatingClass ? t('common.loading') : t('teacher.createClassAction')}
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-[#e0e3fb] bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-[#172554]">{t('teacher.yourClasses')}</h2>
              {loading ? (
                <p className="mt-3 text-sm text-[#6470a3]">{t('common.loading')}</p>
              ) : classes.length === 0 ? (
                <p className="mt-3 text-sm text-[#6470a3]">{t('teacher.noClasses')}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {classes.map((teachingClass) => (
                    <li key={teachingClass.id}>
                      <button
                        type="button"
                        onClick={() => void openClass(teachingClass.id)}
                        className={`w-full rounded-lg border px-3 py-3 text-left ${selectedId === teachingClass.id ? 'border-[#6268d9] bg-[#f4f5ff]' : 'border-[#e0e3fb] bg-white hover:bg-[#fafaff]'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#172554]">{teachingClass.name}</span>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6268d9]">{t(`subjects.${teachingClass.subject}`)}</span>
                        </div>
                        <div className="mt-1 text-xs text-[#6470a3]">{teachingClass.teacherName}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="space-y-6">
            {!detail && !detailLoading ? (
              <div className="rounded-xl border border-dashed border-[#cbd2f7] bg-white p-8 text-sm text-[#6470a3]">
                {t('teacher.selectClass')}
              </div>
            ) : detailLoading || !detail ? (
              <div className="rounded-xl border border-[#e0e3fb] bg-white p-8 text-sm text-[#6470a3]">{t('common.loading')}</div>
            ) : (
              <>
                <div className="rounded-xl border border-[#e0e3fb] bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">{t(`subjects.${detail.class.subject}`)}</p>
                  <h2 className="mt-1 text-2xl font-bold text-[#172554]">{detail.class.name}</h2>
                  <p className="mt-1 text-sm text-[#6470a3]">{t('teacher.classStudentsHint')}</p>
                </div>

                <div className="rounded-xl border border-[#e0e3fb] bg-white p-5 shadow-sm">
                  <h3 className="text-lg font-semibold text-[#172554]">{t('teacher.assignTask')}</h3>
                  <p className="mt-1 text-sm text-[#6470a3]">{t('teacher.assignTaskHint')}</p>
                  <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={handleCreateAssignment}>
                    <label className="block text-sm font-medium text-[#172554] sm:col-span-2">
                      <span className="mb-1 block">{t('teacher.taskTitle')}</span>
                      <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]" placeholder={t('teacher.taskTitlePlaceholder')} />
                    </label>
                    <label className="block text-sm font-medium text-[#172554] sm:col-span-2">
                      <span className="mb-1 block">{t('teacher.taskInstructions')}</span>
                      <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3} className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]" placeholder={t('teacher.taskInstructionsPlaceholder')} />
                    </label>
                    <label className="block text-sm font-medium text-[#172554]">
                      <span className="mb-1 block">{t('teacher.dueDate')}</span>
                      <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]" />
                    </label>
                    <div className="flex items-end">
                      <button type="submit" disabled={creatingAssignment} className="w-full rounded-lg bg-[#6268d9] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5359c4] disabled:opacity-50">
                        {creatingAssignment ? t('common.loading') : t('teacher.assignTaskAction')}
                      </button>
                    </div>
                  </form>

                  {detail.assignments.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {detail.assignments.map((assignment) => {
                        const doneCount = detail.submissions.filter((s) => s.assignmentId === assignment.id).length
                        return (
                          <li key={assignment.id} className="rounded-lg border border-[#e0e3fb] px-3 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-medium text-[#172554]">{assignment.title}</span>
                              <span className="text-xs text-[#6470a3]">{t('teacher.submittedCount', { done: doneCount, total: detail.members.length })}</span>
                            </div>
                            {assignment.instructions && <p className="mt-1 text-sm text-[#6470a3]">{assignment.instructions}</p>}
                            <p className="mt-1 text-xs text-[#7b86ab]">{t('teacher.due')}: {formatDate(assignment.dueAt)}</p>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-[#e0e3fb] bg-white p-5 shadow-sm">
                  <h3 className="text-lg font-semibold text-[#172554]">{t('teacher.students')}</h3>
                  <p className="mt-1 text-sm text-[#6470a3]">{t('teacher.studentsHint')}</p>

                  <div className="mt-4 rounded-lg border border-dashed border-[#cbd2f7] p-3">
                    <p className="text-sm font-semibold text-[#172554]">{t('teacher.addStudent')}</p>
                    <p className="mt-0.5 text-xs text-[#6470a3]">{t('teacher.addStudentHint')}</p>
                    {schoolStudents.length === 0 ? (
                      <p className="mt-2 text-sm text-[#6470a3]">{t('teacher.noSchoolStudents')}</p>
                    ) : availableStudents.length === 0 ? (
                      <p className="mt-2 text-sm text-[#6470a3]">{t('teacher.noAvailableStudents')}</p>
                    ) : (
                      <form className="mt-2 flex flex-col gap-2 sm:flex-row" onSubmit={handleAddStudent}>
                        <select
                          value={selectedStudentId}
                          onChange={(e) => setSelectedStudentId(e.target.value)}
                          required
                          className="w-full rounded-lg border border-[#cbd2f7] px-3 py-2 text-sm outline-none focus:border-[#6268d9]"
                        >
                          <option value="">{t('teacher.selectStudent')}</option>
                          {availableStudents.map((student) => (
                            <option key={student.id} value={student.id}>
                              {student.name} — {student.email}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          disabled={addingStudent || !selectedStudentId}
                          className="rounded-lg bg-[#6268d9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5359c4] disabled:opacity-50"
                        >
                          {addingStudent ? t('common.loading') : t('teacher.addStudentAction')}
                        </button>
                      </form>
                    )}
                  </div>

                  {detail.members.length === 0 ? (
                    <p className="mt-4 text-sm text-[#6470a3]">{t('teacher.noStudents')}</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="min-w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#e0e3fb] text-xs uppercase tracking-wider text-[#6470a3]">
                            <th className="px-2 py-2">{t('teacher.studentName')}</th>
                            <th className="px-2 py-2">{t('teacher.labRuns')}</th>
                            <th className="px-2 py-2">{t('teacher.lastActive')}</th>
                            {detail.assignments.slice(0, 3).map((a) => (
                              <th key={a.id} className="px-2 py-2">{a.title.slice(0, 18)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {detail.members.map((member) => (
                            <tr key={member.studentId} className="border-b border-[#f0f1fa]">
                              <td className="px-2 py-2">
                                <div className="font-medium text-[#172554]">{member.studentName}</div>
                                <div className="text-xs text-[#7b86ab]">{member.studentEmail}</div>
                              </td>
                              <td className="px-2 py-2">
                                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${member.labRuns > 0 ? 'bg-[#e8f7ee] text-[#1f7a45]' : 'bg-[#fdecec] text-[#a12d2d]'}`}>
                                  {member.labRuns}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-xs text-[#6470a3]">{formatDate(member.lastActiveAt)}</td>
                              {detail.assignments.slice(0, 3).map((a) => {
                                const sub = submissionFor(a.id, member.studentId)
                                return (
                                  <td key={a.id} className="px-2 py-2 text-xs">
                                    {sub ? (
                                      <span className="font-semibold text-[#1f7a45]">{t('teacher.done')}</span>
                                    ) : (
                                      <span className="text-[#a12d2d]">{t('teacher.notDone')}</span>
                                    )}
                                  </td>
                                )
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {detail.assignments.length > 3 && (
                        <p className="mt-2 text-xs text-[#7b86ab]">{t('teacher.moreAssignments', { count: detail.assignments.length - 3 })}</p>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
