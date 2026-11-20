import { useTranslation } from 'react-i18next'
import { CanvasBench } from './CanvasBench'
import { useExperiment } from '../../store/experiment'

export function WorkspacePanel() {
  const { t } = useTranslation()
  const chemistry = useExperiment((state) => state.subject === 'chemistry')

  return (
    <section className={`flex min-h-[320px] min-w-0 flex-col bg-white ${chemistry ? '' : 'border-r border-[#d6e2da]'}`}>
      <header className={`border-b px-3 py-2 ${chemistry ? 'border-[#d5e3fb] bg-[#dce9ff]' : 'border-[#d6e2da] bg-[#e6efe9]'}`}>
        <h2 className={`text-xs font-bold uppercase tracking-widest ${chemistry ? 'text-[#1d4ed8]' : 'text-[#2f6b45]'}`}>
          {t('panels.workspace')}
        </h2>
      </header>
      <div className="relative min-h-0 flex-1">
        <CanvasBench />
      </div>
    </section>
  )
}
