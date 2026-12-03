import { useMemo, useRef, useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useTranslation } from 'react-i18next'
import { itemsForSubject, runSimulation } from '@bz/core'
import type { Experiment, Item, PropertyField, RunResult, Subject } from '@bz/core'

const LOCAL_TIMESTAMP = '1970-01-01T00:00:00.000Z'

const icons: Record<string, string> = {
  beaker: '🥣',
  'test-tube': '🧪',
  flask: '⚗️',
  burner: '🔥',
  pipette: '💧',
  balance: '⚖️',
  microscope: '🔬',
  petri: '🧫',
  slide: '▬',
  leaf: '🌿',
  pendulum: '🪀',
  spring: '〰️',
  ball: '⚽',
  battery: '🔋',
  resistor: '🔌',
  lens: '🔍',
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function MobileLabBench({ subject }: { subject: Subject }) {
  const { t } = useTranslation()
  const types = useMemo(() => itemsForSubject(subject), [subject])
  const typeMap = useMemo(() => Object.fromEntries(types.map((type) => [type.id, type])), [types])
  const [items, setItems] = useState<Item[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [result, setResult] = useState<RunResult | null>(null)
  const nextId = useRef(0)

  const selected = items.find((item) => item.id === selectedId) ?? null
  const selectedType = selected ? typeMap[selected.typeId] : undefined

  const addItem = (typeId: string) => {
    const type = typeMap[typeId]
    if (!type) return
    const item: Item = {
      id: `${typeId}-local-${nextId.current++}`,
      typeId,
      label: '',
      position: { x: 60 + (items.length % 4) * 80, y: 50 + Math.floor(items.length / 4) * 80 },
      rotation: 0,
      props: { ...type.defaultProps },
    }
    setItems((current) => [...current, item])
    setSelectedId(item.id)
    setResult(null)
  }

  const updateSelected = (updater: (item: Item) => Item) => {
    if (!selectedId) return
    setItems((current) => current.map((item) => (item.id === selectedId ? updater(item) : item)))
    setResult(null)
  }

  const moveSelected = (dx: number, dy: number) => {
    updateSelected((item) => ({
      ...item,
      position: {
        x: clamp(item.position.x + dx, 20, 640),
        y: clamp(item.position.y + dy, 20, 400),
      },
    }))
  }

  const updateProp = (field: PropertyField, value: unknown) => {
    updateSelected((item) => ({ ...item, props: { ...item.props, [field.key]: value } }))
  }

  const run = () => {
    const experiment: Experiment = {
      id: 'mobile-local',
      ownerId: 'local',
      name: t('toolbar.untitled'),
      subject,
      items,
      connections: [],
      createdAt: LOCAL_TIMESTAMP,
      updatedAt: LOCAL_TIMESTAMP,
    }
    setResult(runSimulation(experiment, typeMap))
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('panels.library')}</Text>
        <Text style={styles.offlineBadge}>{t('mobile.offlineReady')}</Text>
      </View>
      <Text style={styles.hint}>{t('mobile.equipment')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.equipment}>
        {types.map((type) => (
          <TouchableOpacity
            key={type.id}
            style={styles.equipmentButton}
            onPress={() => addItem(type.id)}
            accessibilityRole="button"
            accessibilityLabel={t(type.nameKey)}
          >
            <Text style={styles.equipmentIcon}>{icons[type.icon] ?? '◼️'}</Text>
            <Text style={styles.equipmentLabel} numberOfLines={2}>{t(type.nameKey)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('panels.workspace')}</Text>
        <TouchableOpacity onPress={() => { setItems([]); setSelectedId(null); setResult(null) }} accessibilityRole="button">
          <Text style={styles.clearButton}>{t('mobile.clear')}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hint}>{t('mobile.benchHint')}</Text>
      <View style={styles.bench}>
        {items.length === 0 ? <Text style={styles.benchEmpty}>{t('workspace.hint')}</Text> : null}
        {items.map((item) => {
          const type = typeMap[item.typeId]
          const active = item.id === selectedId
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.benchItem, active && styles.benchItemActive]}
              onPress={() => setSelectedId(item.id)}
              accessibilityRole="button"
              accessibilityLabel={item.label || (type ? t(type.nameKey) : item.typeId)}
            >
              <Text style={styles.benchIcon}>{icons[type?.icon ?? ''] ?? '◼️'}</Text>
              <Text style={styles.benchLabel} numberOfLines={1}>{item.label || (type ? t(type.nameKey) : item.typeId)}</Text>
              <Text style={styles.benchPosition}>{Math.round(item.position.x)}, {Math.round(item.position.y)}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {selected && selectedType ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('panels.properties')}</Text>
          <Text style={styles.selectedName}>{t(selectedType.nameKey)}</Text>
          <TextInput
            style={styles.input}
            value={selected.label}
            placeholder={t('properties.label')}
            onChangeText={(label) => updateSelected((item) => ({ ...item, label }))}
          />
          {selectedType.propertySchema.map((field) => (
            <View key={field.key} style={styles.field}>
              <Text style={styles.fieldLabel}>{field.label}</Text>
              {field.type === 'select' ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
                  {(field.options ?? []).map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[styles.option, selected.props[field.key] === option && styles.optionActive]}
                      onPress={() => updateProp(field, option)}
                    >
                      <Text style={styles.optionText}>{option.replace(/-/g, ' ')}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : field.type === 'boolean' ? (
                <TouchableOpacity style={styles.toggle} onPress={() => updateProp(field, !selected.props[field.key])}>
                  <Text style={styles.optionText}>{selected.props[field.key] ? 'On' : 'Off'}</Text>
                </TouchableOpacity>
              ) : (
                <TextInput
                  style={styles.input}
                  value={String(selected.props[field.key] ?? '')}
                  keyboardType={field.type === 'number' ? 'numeric' : 'default'}
                  onChangeText={(text) => {
                    const value = field.type === 'number' ? Number(text.replace(',', '.')) : text
                    updateProp(field, Number.isNaN(value) ? 0 : value)
                  }}
                />
              )}
            </View>
          ))}
          <View style={styles.row}>
            <Text style={styles.fieldLabel}>{t('mobile.move')}</Text>
            <TouchableOpacity style={styles.control} onPress={() => moveSelected(-20, 0)}><Text style={styles.controlText}>←</Text></TouchableOpacity>
            <TouchableOpacity style={styles.control} onPress={() => moveSelected(0, -20)}><Text style={styles.controlText}>↑</Text></TouchableOpacity>
            <TouchableOpacity style={styles.control} onPress={() => moveSelected(0, 20)}><Text style={styles.controlText}>↓</Text></TouchableOpacity>
            <TouchableOpacity style={styles.control} onPress={() => moveSelected(20, 0)}><Text style={styles.controlText}>→</Text></TouchableOpacity>
            <TouchableOpacity style={styles.control} onPress={() => updateSelected((item) => ({ ...item, rotation: (item.rotation + 45) % 360 }))}>
              <Text style={styles.controlText}>↻</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.dangerButton} onPress={() => {
            setItems((current) => current.filter((item) => item.id !== selected.id))
            setSelectedId(null)
          }}>
            <Text style={styles.dangerText}>{t('common.remove')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.hint}>{t('properties.empty')}</Text>
      )}

      <TouchableOpacity style={styles.runButton} onPress={run} accessibilityRole="button">
        <Text style={styles.runButtonText}>{t('toolbar.run')}</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('panels.results')}</Text>
        {!result ? (
          <Text style={styles.hint}>{t('results.empty')}</Text>
        ) : (
          <>
            <Text style={styles.status}>{t(`results.${result.status}`)}</Text>
            {result.readings.map((reading, index) => (
              <Text key={`${reading.label}-${index}`} style={styles.reading}>
                {reading.label}: {reading.value} {reading.unit ?? ''}
              </Text>
            ))}
            {result.log.map((entry, index) => (
              <Text key={`${entry.at}-${index}`} style={styles.log}>{entry.message}</Text>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  hint: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  offlineBadge: { fontSize: 11, fontWeight: '700', color: '#166534', backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  equipment: { gap: 8, paddingVertical: 4 },
  equipmentButton: { width: 88, minHeight: 82, borderRadius: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#dbe5df', padding: 8, alignItems: 'center', justifyContent: 'center', gap: 4 },
  equipmentIcon: { fontSize: 24 },
  equipmentLabel: { fontSize: 11, fontWeight: '600', color: '#334155', textAlign: 'center' },
  bench: { minHeight: 240, borderRadius: 16, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#dbe5df', padding: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignContent: 'flex-start' },
  benchEmpty: { fontSize: 13, color: '#94a3b8', textAlign: 'center', width: '100%', paddingTop: 80 },
  benchItem: { width: '30%', minHeight: 78, borderRadius: 10, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', padding: 6, alignItems: 'center', justifyContent: 'center' },
  benchItemActive: { borderColor: '#2563eb', borderWidth: 2, backgroundColor: '#eff6ff' },
  benchIcon: { fontSize: 22 },
  benchLabel: { fontSize: 11, fontWeight: '600', color: '#334155', maxWidth: '100%' },
  benchPosition: { fontSize: 10, color: '#94a3b8' },
  card: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 10 },
  selectedName: { fontSize: 13, color: '#475569', fontWeight: '600' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, color: '#0f172a', backgroundColor: '#ffffff' },
  field: { gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  options: { gap: 6, paddingVertical: 2 },
  option: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f1f5f9' },
  optionActive: { backgroundColor: '#bfdbfe' },
  optionText: { fontSize: 12, color: '#0f172a', fontWeight: '600' },
  toggle: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e2e8f0' },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  control: { minWidth: 40, minHeight: 40, borderRadius: 8, backgroundColor: '#eef2ff', alignItems: 'center', justifyContent: 'center' },
  controlText: { fontSize: 18, color: '#3730a3', fontWeight: '700' },
  dangerButton: { minHeight: 42, borderRadius: 8, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontSize: 13, fontWeight: '700', color: '#b91c1c' },
  clearButton: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  runButton: { minHeight: 48, borderRadius: 12, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' },
  runButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  status: { fontSize: 13, fontWeight: '700', color: '#334155' },
  reading: { fontSize: 13, color: '#0f172a' },
  log: { fontSize: 12, color: '#64748b' },
})
