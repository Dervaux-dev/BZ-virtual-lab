import { useEffect } from 'react'
import { usePacks } from '../../store/packs'
import { useRenderMode } from '../../store/renderMode'
import {
  formatBytes,
  PACK_SUBJECT_ORDER,
  packTotalBytes,
  selectPackAssets,
  SUBJECT_PACKS,
} from './packManifest'

export function PackManager() {
  const mode = useRenderMode((state) => state.mode)
  const installed = usePacks((state) => state.installed)
  const progress = usePacks((state) => state.progress)
  const errors = usePacks((state) => state.errors)
  const storage = usePacks((state) => state.storage)
  const hydrated = usePacks((state) => state.hydrated)
  const hydrate = usePacks((state) => state.hydrate)
  const install = usePacks((state) => state.install)
  const remove = usePacks((state) => state.remove)

  useEffect(() => {
    if (!hydrated) void hydrate()
  }, [hydrated, hydrate])

  const effectiveMode = mode === '2d' ? 'lite3d' : mode

  return (
    <section
      aria-label="Offline subject packs"
      className="rounded-xl border border-[#e0e3fb] bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6268d9]">
            Offline Subject Packs
          </p>
          <p className="mt-1 text-xs text-[#6470a3]">
            Download only the subjects you need ({effectiveMode === 'lite3d' ? 'Lite 3D — skips 8.6 MB rigged hands' : 'Full 3D — includes rigged hands'}).
          </p>
        </div>
        {storage && storage.quotaBytes > 0 && (
          <span className="rounded-lg bg-[#f4f5ff] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#334155]">
            Storage: {formatBytes(storage.usageBytes)} / {formatBytes(storage.quotaBytes)}
          </span>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {PACK_SUBJECT_ORDER.map((subject) => {
          const manifest = SUBJECT_PACKS[subject]
          const assets = selectPackAssets(subject, effectiveMode)
          const sizeBytes = packTotalBytes(assets)
          const record = installed[subject]
          const pct = progress[subject]
          const isBusy = pct !== null
          const error = errors[subject]

          return (
            <div
              key={subject}
              className="flex flex-col justify-between rounded-xl border border-[#e0e3fb] bg-[#fafbff] p-3.5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#172554]">{manifest.title}</h3>
                  {record ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                      Offline
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                      Online
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#6470a3]">{manifest.description}</p>
                <p className="mt-2 text-[11px] font-semibold tabular-nums text-[#334155]">
                  {formatBytes(record ? record.sizeBytes : sizeBytes)} · {assets.length} files · v{manifest.version}
                </p>
              </div>

              {isBusy && (
                <div className="mt-3" aria-label={`Downloading ${manifest.title}`}>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#e0e3fb]">
                    <div
                      className="h-full bg-[#6268d9] transition-all"
                      style={{ width: `${Math.round((pct ?? 0) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] font-semibold tabular-nums text-[#6268d9]">
                    Downloading… {Math.round((pct ?? 0) * 100)}%
                  </p>
                </div>
              )}

              {error && (
                <p className="mt-2 text-[11px] font-medium text-red-600">{error}</p>
              )}

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void install(subject, mode)}
                  className="min-h-[44px] flex-1 rounded-lg bg-[#6268d9] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5359c4] disabled:opacity-60"
                >
                  {record ? 'Update' : 'Download'}
                </button>
                {record && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void remove(subject)}
                    className="min-h-[44px] rounded-lg border border-[#f0c9c9] bg-white px-3 py-1.5 text-xs font-semibold text-[#a12d2d] transition hover:bg-[#fdecec] disabled:opacity-60"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
