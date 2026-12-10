import { useState } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { LIQUID_COLORS, liquidLevelFromProps } from '@bz/core'
import type { Item } from '@bz/core'

interface MobileBenchSceneProps {
  items: Item[]
  selectedId: string | null
  itemNames: Record<string, { icon: string; label: string }>
  onSelect(itemId: string): void
  emptyText: string
  hint: string
  rotateLeftLabel: string
  rotateRightLabel: string
  zoomInLabel: string
  zoomOutLabel: string
}

const SCENE_HEIGHT = 248
const OBJECT_WIDTH = 66
const OBJECT_HEIGHT = 86
const VESSELS = new Set(['beaker', 'test-tube', 'flask'])

export function MobileBenchScene({
  items,
  selectedId,
  itemNames,
  onSelect,
  emptyText,
  hint,
  rotateLeftLabel,
  rotateRightLabel,
  zoomInLabel,
  zoomOutLabel,
}: MobileBenchSceneProps) {
  const [sceneWidth, setSceneWidth] = useState(300)
  const [cameraRotation, setCameraRotation] = useState(0)
  const [zoom, setZoom] = useState(1)
  const boardWidth = Math.max(260, sceneWidth - 30)

  return (
    <View style={styles.container} onLayout={(event) => setSceneWidth(event.nativeEvent.layout.width)}>
      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.control}
          onPress={() => setCameraRotation((angle) => angle - 15)}
          accessibilityRole="button"
          accessibilityLabel={rotateLeftLabel}
        >
          <Text style={styles.controlText}>↶</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.control}
          onPress={() => setCameraRotation((angle) => angle + 15)}
          accessibilityRole="button"
          accessibilityLabel={rotateRightLabel}
        >
          <Text style={styles.controlText}>↷</Text>
        </TouchableOpacity>
        <View style={styles.controlSpacer} />
        <TouchableOpacity
          style={styles.control}
          onPress={() => setZoom((value) => Math.min(1.3, value + 0.1))}
          accessibilityRole="button"
          accessibilityLabel={zoomInLabel}
        >
          <Text style={styles.controlText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.control}
          onPress={() => setZoom((value) => Math.max(0.8, value - 0.1))}
          accessibilityRole="button"
          accessibilityLabel={zoomOutLabel}
        >
          <Text style={styles.controlText}>−</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.viewport}>
        <View
          style={[
            styles.board,
            {
              width: boardWidth,
              transform: [
                { perspective: 900 },
                { rotateX: '52deg' },
                { rotateY: `${cameraRotation}deg` },
                { scale: zoom },
              ],
            },
          ]}
        >
          <View pointerEvents="none" style={styles.boardGrid}>
            <View style={[styles.gridLine, styles.gridHorizontal, { top: '25%' }]} />
            <View style={[styles.gridLine, styles.gridHorizontal, { top: '50%' }]} />
            <View style={[styles.gridLine, styles.gridHorizontal, { top: '75%' }]} />
            <View style={[styles.gridLine, styles.gridVertical, { left: '25%' }]} />
            <View style={[styles.gridLine, styles.gridVertical, { left: '50%' }]} />
            <View style={[styles.gridLine, styles.gridVertical, { left: '75%' }]} />
          </View>
          {items.map((item) => {
            const model = itemNames[item.typeId]
            const itemLabel = item.label.trim() || model?.label || item.typeId
            const left = Math.max(
              4,
              Math.min(boardWidth - OBJECT_WIDTH - 4, (item.position.x / 680) * boardWidth - OBJECT_WIDTH / 2),
            )
            const top = Math.max(
              4,
              Math.min(SCENE_HEIGHT - OBJECT_HEIGHT - 4, (item.position.y / 440) * SCENE_HEIGHT - OBJECT_HEIGHT / 2),
            )

            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.object,
                  { left, top, transform: [{ rotateZ: `${item.rotation}deg` }] },
                  item.id === selectedId && styles.selectedObject,
                ]}
                onPress={() => onSelect(item.id)}
                accessibilityRole="button"
                accessibilityLabel={itemLabel}
                accessibilityState={{ selected: item.id === selectedId }}
              >
                <View style={styles.objectShadow} />
                {VESSELS.has(item.typeId) ? (
                  <View
                    style={[
                      styles.vessel,
                      item.typeId === 'test-tube' && styles.testTube,
                      item.typeId === 'flask' && styles.flask,
                    ]}
                  >
                    {item.typeId === 'flask' ? <View style={styles.flaskNeck} /> : null}
                    <View
                      style={[
                        styles.liquid,
                        {
                          height: `${liquidLevelFromProps(item.props)}%`,
                          backgroundColor:
                            LIQUID_COLORS[String(item.props.liquidColor ?? 'clear')] ?? LIQUID_COLORS.clear,
                        },
                      ]}
                    />
                    <View style={styles.vesselRim} />
                  </View>
                ) : (
                  <View style={styles.equipmentModel}>
                    <Text style={styles.equipmentIcon}>
                      {item.typeId === 'bunsen-burner' ? '♨️' : model?.icon ?? '◼️'}
                    </Text>
                    {item.typeId === 'bunsen-burner' && item.props.flame === true ? (
                      <Text style={styles.flame}>🔥</Text>
                    ) : null}
                  </View>
                )}
                <Text numberOfLines={1} style={styles.objectLabel}>
                  {itemLabel}
                </Text>
              </TouchableOpacity>
            )
          })}
          {items.length === 0 ? <Text style={styles.emptyText}>{emptyText}</Text> : null}
        </View>
      </View>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlSpacer: {
    flex: 1,
  },
  control: {
    minWidth: 38,
    minHeight: 36,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlText: {
    color: '#334155',
    fontSize: 20,
    fontWeight: '700',
  },
  viewport: {
    height: SCENE_HEIGHT,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  board: {
    height: SCENE_HEIGHT - 20,
    alignSelf: 'center',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#94a3b8',
    backgroundColor: '#d9c9a7',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 8,
  },
  boardGrid: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    opacity: 0.3,
    borderWidth: 1,
    borderColor: '#8b7355',
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: '#8b7355',
  },
  gridHorizontal: {
    left: 0,
    right: 0,
    height: 1,
  },
  gridVertical: {
    top: 0,
    bottom: 0,
    width: 1,
  },
  object: {
    position: 'absolute',
    width: OBJECT_WIDTH,
    height: OBJECT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  selectedObject: {
    zIndex: 2,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#2563eb',
    backgroundColor: 'rgba(219, 234, 254, 0.55)',
  },
  objectShadow: {
    position: 'absolute',
    bottom: 20,
    width: 46,
    height: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.2)',
  },
  vessel: {
    width: 42,
    height: 48,
    overflow: 'hidden',
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderBottomWidth: 3,
    borderColor: '#e0f2fe',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    backgroundColor: 'rgba(224, 242, 254, 0.28)',
    justifyContent: 'flex-end',
  },
  testTube: {
    width: 25,
    height: 56,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
  },
  flask: {
    width: 50,
    height: 38,
    borderRadius: 25,
    marginTop: 16,
    borderWidth: 2,
    borderColor: '#e0f2fe',
  },
  flaskNeck: {
    position: 'absolute',
    top: -17,
    left: 16,
    width: 14,
    height: 20,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: '#e0f2fe',
  },
  vesselRim: {
    position: 'absolute',
    top: 0,
    left: -3,
    right: -3,
    height: 7,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#f0f9ff',
    backgroundColor: 'rgba(224, 242, 254, 0.42)',
  },
  liquid: {
    width: '100%',
    opacity: 0.82,
  },
  equipmentModel: {
    width: 48,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  equipmentIcon: {
    fontSize: 28,
  },
  flame: {
    position: 'absolute',
    top: -20,
    fontSize: 22,
  },
  objectLabel: {
    maxWidth: OBJECT_WIDTH,
    marginTop: 3,
    paddingHorizontal: 4,
    color: '#172554',
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    position: 'absolute',
    alignSelf: 'center',
    top: SCENE_HEIGHT / 2 - 20,
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  hint: {
    color: '#64748b',
    fontSize: 11,
    textAlign: 'center',
  },
})
