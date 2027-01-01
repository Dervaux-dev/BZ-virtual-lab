import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, type TeacherAccount } from '../../lib/api'
import { useSession } from '../../store/session'

export function TeacherPanel() {
  const { t } = useTranslation()
  const user = useSession((state) => state.user)
  const role = useSession((state) => state.user?.role)
  const [teachers, setTeachers] = useState<TeacherAccount[]>([])
  const [hasClass, setHasClass] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Only students assigned to a class see class/teacher information.
  // Students who have not been assigned by a teacher see nothing here.
  const show = role === 'student' && Boolean(user?.schoolName)

  useEffect(() => {
    if (!show) return
    let active = true
    setLoading(true)
    setError('')
    void (async () => {
      try {
        const classes = await api.listClasses().catch(() => [])
        if (!active) return
        if (classes.length === 0) {
          setHasClass(false)
          return
        }
        setHasClass(true)
        const data = await api.listTeachers()
        if (!active) return
        setTeachers(data)
      } catch (err) {
        if (!active) return
        setError(err instanceof ApiError ? err.message : t('teacher.loadError'))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [show, t])

  if (!show || hasClass !== true) return null
  if (loading) {
    return (
      <div className="rounded-xl border border-[#e0e3fb] bg-white p-6 text-sm text-[#6470a3]">
        {t('common.loading')}
      </div>
    )
  }
  if (error) {
    return (
      <div className="rounded-xl border border-[#f0c9c9] bg-[#fdecec] p-4 text-sm text-[#a12d2d]">
        {error}
      </div>
    )
  }
  if (teachers.length === 0) return null

  return (
    <section className="mt-8 rounded-xl border border-[#e0e3fb] bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="shrink-0 rounded-full bg-[#6268d9] px-3 py-1.5 text-xs font-bold text-white">
          {t('teacher.yourTeacher')}
        </div>
        <div>
          <h3 className="font-semibold text-[#172554]">{t('teacher.assignedTeacher')}</h3>
          <p className="mt-1 text-sm text-[#6470a3]">
            {t('teacher.teacherFromSchool', { school: user?.schoolName ?? '' })}
          </p>
        </div>
      </div>
      <ul className="mt-4 space-y-3">
        {teachers.map((teacher) => (
          <li key={teacher.id} className="rounded-lg border border-[#e0e3fb] bg-[#fafbff] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium text-[#172554]">{teacher.name}</div>
                <div className="text-xs text-[#6470a3]">{teacher.email}</div>
                {teacher.subjects.length > 0 && (
                  <div className="mt-1 text-xs text-[#6268d9] font-medium">
                    {teacher.subjects.join(', ')}
                  </div>
                )}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#4c559b]">
                {t('teacher.role')}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
