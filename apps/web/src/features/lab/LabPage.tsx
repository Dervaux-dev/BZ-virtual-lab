import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Subject } from '../../lib/types'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'
import { LibraryPanel } from './LibraryPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { ResultsPanel } from './ResultsPanel'
import { Toolbar } from './Toolbar'
import { WorkspacePanel } from './WorkspacePanel'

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
    <div className={`flex h-screen flex-col ${subject === 'chemistry' ? 'bg-[#eaf2ff]' : 'bg-[#eef2ef]'}`}>
      <Toolbar subject={subject} />

      <div className={`grid min-h-0 flex-1 grid-cols-1 overflow-auto lg:grid-cols-[240px_minmax(0,1fr)_300px] lg:overflow-hidden ${subject === 'chemistry' ? 'gap-px bg-[#bfd4f5]' : ''}`}>
        <LibraryPanel subject={subject} />
        <WorkspacePanel />
        <PropertiesPanel subject={subject} />
      </div>

      <div className={`h-[230px] shrink-0 border-t-2 ${subject === 'chemistry' ? 'border-[#bfd4f5]' : 'border-[#d6e2da]'}`}>
        <ResultsPanel />
      </div>
    </div>
  )
}
