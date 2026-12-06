import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Subject } from '../../lib/types'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'
import { LabWorkspace } from './LabWorkspace'
import { Toolbar } from './Toolbar'

function asSubject(value: string | undefined): Subject | null {
  return value === 'chemistry' || value === 'biology' || value === 'physics' ? value : null
}

export function LabPage() {
  const params = useParams()
  const subject = asSubject(params.subject)
  const navigate = useNavigate()

  const loadSubject = useCatalog((state) => state.loadSubject)
  const newExperiment = useExperiment((state) => state.newExperiment)
  const selectedId = useExperiment((state) => state.selectedId)
  const removeItem = useExperiment((state) => state.removeItem)

  useEffect(() => {
    if (!subject) {
      navigate('/subjects', { replace: true })
      return
    }
    void loadSubject(subject)
    if (useExperiment.getState().subject !== subject) {
      newExperiment(subject)
    }
  }, [subject, loadSubject, newExperiment, navigate])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (selectedId) removeItem(selectedId)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedId, removeItem])

  if (!subject) return null

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-slate-100">
      <Toolbar subject={subject} />
      <LabWorkspace subject={subject} />
    </div>
  )
}
