import { useMemo, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Group, Layer, Line, Rect, Stage, Text } from 'react-konva'
import { useElementSize } from '../../hooks/useElementSize'
import type { ItemType, Subject } from '../../lib/types'
import { useCatalog } from '../../store/catalog'
import { useExperiment } from '../../store/experiment'

const GRID = 40
const DND_MIME = 'application/x-bz-item'
const EMPTY_TYPES: ItemType[] = []

const SUBJECT_COLORS: Record<Subject, string> = {
  chemistry: '#2563eb',
  biology: '#17a2dc',
  physics: '#c99a00',
}

function chemistryColor(contents: string): string {
  if (contents.includes('acid')) return '#f43f5e'
  if (contents.includes('hydroxide') || contents === 'ammonia' || contents.includes('bicarbonate')) {
    return '#8b5cf6'
  }
  return '#14b8a6'
}

export function CanvasBench() {
  const { t } = useTranslation()
  const [wrapperRef, size] = useElementSize<HTMLDivElement>()
  const [dragOver, setDragOver] = useState(false)

  const subject = useExperiment((state) => state.subject)
  const items = useExperiment((state) => state.items)
  const selectedId = useExperiment((state) => state.selectedId)
  const zoom = useExperiment((state) => state.zoom)
  const selectItem = useExperiment((state) => state.selectItem)
  const moveItem = useExperiment((state) => state.moveItem)
  const addItem = useExperiment((state) => state.addItem)

  const catalogTypes = useCatalog((state) => state.itemsBySubject[subject]) ?? EMPTY_TYPES

  const typesById = useMemo(
    () => new Map(catalogTypes.map((type) => [type.id, type])),
    [catalogTypes],
  )

  const gridLines = useMemo(() => {
    if (size.width === 0 || size.height === 0) return []
    const viewWidth = size.width / zoom
    const viewHeight = size.height / zoom
    const lines: Array<{ key: string; points: number[] }> = []

    for (let x = 0; x <= viewWidth; x += GRID) {
      lines.push({ key: `v-${x}`, points: [x, 0, x, viewHeight] })
    }
    for (let y = 0; y <= viewHeight; y += GRID) {
      lines.push({ key: `h-${y}`, points: [0, y, viewWidth, y] })
    }
    return lines
  }, [size.width, size.height, zoom])

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    setDragOver(false)
    const typeId = event.dataTransfer.getData(DND_MIME)
    const type = typesById.get(typeId)
    const element = wrapperRef.current
    if (!type || !element) return

    const rect = element.getBoundingClientRect()
    addItem(type, {
      x: (event.clientX - rect.left) / zoom,
      y: (event.clientY - rect.top) / zoom,
    })
  }

  return (
    <div
      ref={wrapperRef}
      className={`h-full w-full overflow-hidden bg-white ${dragOver ? 'ring-2 ring-inset ring-[#2563eb]' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {size.width > 0 && size.height > 0 && (
        <Stage width={size.width} height={size.height} scaleX={zoom} scaleY={zoom}>
          <Layer>
            <Rect
              x={0}
              y={0}
              width={size.width / zoom}
              height={size.height / zoom}
              fill="#ffffff"
              onClick={() => selectItem(null)}
            />
            {gridLines.map((line) => (
              <Line
                key={line.key}
                points={line.points}
                stroke={subject === 'chemistry' ? '#e5edfc' : '#e2ece6'}
                strokeWidth={1}
                listening={false}
              />
            ))}
          </Layer>

          <Layer>
            {items.map((item) => {
              const type = typesById.get(item.typeId)
              const width = type?.size.width ?? 60
              const height = type?.size.height ?? 60
              const selected = item.id === selectedId
              const contents = typeof item.props.contents === 'string' ? item.props.contents : ''
              const fill =
                subject === 'chemistry' && contents && contents !== 'none'
                  ? chemistryColor(contents)
                  : SUBJECT_COLORS[subject]
              const name = item.label.trim() || (type ? t(type.nameKey) : item.typeId)

              return (
                <Group
                  key={item.id}
                  x={item.position.x}
                  y={item.position.y}
                  rotation={item.rotation}
                  draggable
                  onClick={() => selectItem(item.id)}
                  onTap={() => selectItem(item.id)}
                  onDragEnd={(event) => moveItem(item.id, { x: event.target.x(), y: event.target.y() })}
                >
                  <Rect
                    width={width}
                    height={height}
                    fill={fill}
                    opacity={0.92}
                    cornerRadius={8}
                    stroke={selected ? '#22d3ee' : subject === 'chemistry' ? '#1e3a8a' : '#0b3d2c'}
                    strokeWidth={selected ? 3 : 1}
                    shadowColor={subject === 'chemistry' ? '#1e3a8a' : '#0b3d2c'}
                    shadowBlur={selected ? 8 : 2}
                    shadowOpacity={0.15}
                  />
                  <Text
                    y={height / 2 - 8}
                    width={width}
                    align="center"
                    text={name}
                    fontSize={11}
                    fontStyle="bold"
                    fill="#ffffff"
                    listening={false}
                    wrap="none"
                    ellipsis
                  />
                  {contents && contents !== 'none' && (
                    <Text
                      y={height - 16}
                      width={width}
                      align="center"
                      text={contents.replace(/-/g, ' ')}
                      fontSize={8}
                      fill={subject === 'chemistry' ? '#fff7ed' : '#e8f5ee'}
                      listening={false}
                      wrap="none"
                      ellipsis
                    />
                  )}
                </Group>
              )
            })}
          </Layer>
        </Stage>
      )}

      {items.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
          <p className="max-w-xs text-sm text-[#7a9487]">{t('workspace.hint')}</p>
        </div>
      )}
    </div>
  )
}
