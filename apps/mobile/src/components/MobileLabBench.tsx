import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  CHEMICAL_OPTIONS,
  itemsForSubject,
  LIQUID_COLORS,
  REAGENTS,
  runSimulation,
} from '@bz/core'
import type {
  Connection,
  Experiment,
  Item,
  PropertyField,
  ReagentAddition,
  RunResult,
  Subject,
} from '@bz/core'
import { MobileBenchScene } from './MobileBenchScene'
import { experimentsApi } from '../lib/experiments'
import { useSession } from '../store/session'

const LOCAL_TIMESTAMP = '1970-01-01T00:00:00.000Z'
const VESSELS = new Set(['beaker', 'test-tube', 'flask'])
const CIRCUIT_CATEGORIES = new Set(['electricity', 'power', 'instruments'])
const RUN_TICK_MS = 80
const RUN_DURATION_MS = 2400
const SPEEDS = [1, 2, 5, 10, 30] as const
type RunState = 'ready' | 'running' | 'paused' | 'completed' | 'failed'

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
  bulb: '💡',
  switch: '🎚️',
  ammeter: '🅰️',
  voltmeter: 'Ⓥ',
  lens: '🔍',
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function numberProp(props: Record<string, unknown>, key: string, fallback: number): number {
  const value = props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function reagentKey(id: string): string {
  return id.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

function portOptions(item: Item): string[] {
  return item.typeId === 'battery' || item.typeId === 'dc-supply' ? ['+', '-'] : ['left', 'right']
}

function trimReagentAdditions(
  additions: ReagentAddition[],
  reagent: string,
  amount: number,
  phase: ReagentAddition['phase'],
): ReagentAddition[] {
  let remaining = amount
  const result: ReagentAddition[] = []
  for (const addition of additions) {
    if (remaining <= 0 || addition.reagent !== reagent || addition.phase !== phase) {
      result.push(addition)
      continue
    }
    const taken = Math.min(addition.amount, remaining)
    remaining -= taken
    const left = addition.amount - taken
    if (left > 1e-9) result.push({ ...addition, amount: left })
  }
  return result
}

function addReagentToVessel(vessel: Item, reagentId: string, amount: number): Item {
  const reagent = REAGENTS[reagentId]
  if (!reagent) return vessel
  const additions = Array.isArray(vessel.props.reagentAdditions)
    ? (vessel.props.reagentAdditions as ReagentAddition[])
    : []
  const props: Record<string, unknown> = {
    ...vessel.props,
    contents: reagentId,
    reagentAdditions: [...additions, { reagent: reagentId, amount, phase: reagent.phase }],
  }

  if (reagent.phase === 'liquid') {
    const capacity = numberProp(vessel.props, 'capacity', 250)
    const volume = Math.min(capacity > 0 ? capacity : Number.POSITIVE_INFINITY, numberProp(vessel.props, 'volume', 0) + amount)
    const colorName =
      Object.keys(LIQUID_COLORS).find(
        (name) => LIQUID_COLORS[name].toLowerCase() === reagent.color.toLowerCase(),
      ) ?? 'clear'
    props.volume = volume
    props.liquidLevel = capacity > 0 ? clamp((volume / capacity) * 100, 0, 100) : 0
    props.liquidColor = colorName
  } else {
    props.solidMass = Math.max(0, numberProp(vessel.props, 'solidMass', 0)) + amount
  }

  return { ...vessel, props }
}

export function MobileLabBench({ subject }: { subject: Subject }) {
  const { t } = useTranslation()
  const types = useMemo(() => itemsForSubject(subject), [subject])
  const typeMap = useMemo(() => Object.fromEntries(types.map((type) => [type.id, type])), [types])
  const reagents = useMemo(() => CHEMICAL_OPTIONS.filter((option) => option !== 'none'), [])
  const token = useSession((state) => state.token)
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const [items, setItems] = useState<Item[]>([])
  const [connections, setConnections] = useState<Connection[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d')
  const [result, setResult] = useState<RunResult | null>(null)
  const [pendingResult, setPendingResult] = useState<RunResult | null>(null)
  const [runState, setRunState] = useState<RunState>('ready')
  const [runProgress, setRunProgress] = useState(0)
  const [simulationSpeed, setSimulationSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const progressRef = useRef(0)
  const [experimentId, setExperimentId] = useState<string | null>(null)
  const [experimentName, setExperimentName] = useState(t('toolbar.untitled'))
  const [saveMessage, setSaveMessage] = useState('')
  const [saveLoading, setSaveLoading] = useState(false)
  const [openModal, setOpenModal] = useState(false)
  const [savedExperiments, setSavedExperiments] = useState<Experiment[]>([])
  const [openLoading, setOpenLoading] = useState(false)
  const [openError, setOpenError] = useState('')
  const [libraryQuery, setLibraryQuery] = useState('')
  const [libraryCategory, setLibraryCategory] = useState('all')
  const [connectionTargetId, setConnectionTargetId] = useState('')
  const [fromPort, setFromPort] = useState('right')
  const [toPort, setToPort] = useState('left')
  const [targetVesselId, setTargetVesselId] = useState('')
  const [selectedReagent, setSelectedReagent] = useState('hydrochloric-acid')
  const [pourAmount, setPourAmount] = useState('25')
  const [pourFeedback, setPourFeedback] = useState('')
  const [addedMessage, setAddedMessage] = useState('')
  const scrollRef = useRef<{ scrollTo(options: { y: number; animated?: boolean }): void } | null>(null)
  const benchYRef = useRef(0)
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nextId = useRef(0)

  const selected = items.find((item) => item.id === selectedId) ?? null
  const selectedType = selected ? typeMap[selected.typeId] : undefined
  const selectedVessel = selected && VESSELS.has(selected.typeId) ? selected : null
  const selectedContents =
    selectedVessel && typeof selectedVessel.props.contents === 'string'
      ? selectedVessel.props.contents
      : 'none'
  const vessels = items.filter((item) => VESSELS.has(item.typeId))
  const targetVessel =
    vessels.find((item) => item.id === targetVesselId) ??
    selectedVessel ??
    vessels[0] ??
    null
  const connectionTarget =
    items.find((item) => item.id === connectionTargetId && item.id !== selectedId) ??
    items.find((item) => item.id !== selectedId)
  const resolvedConnectionTargetId = connectionTarget?.id ?? ''
  const categories = useMemo(() => Array.from(new Set(types.map((type) => type.category))).sort(), [types])
  const filteredTypes = useMemo(() => {
    const needle = libraryQuery.trim().toLowerCase()
    return types.filter((type) => {
      if (libraryCategory !== 'all' && type.category !== libraryCategory) return false
      return !needle ||
        t(type.nameKey).toLowerCase().includes(needle) ||
        type.category.toLowerCase().includes(needle)
    })
  }, [libraryCategory, libraryQuery, t, types])
  const circuitMode =
    subject === 'physics' &&
    items.some((item) => {
      const type = typeMap[item.typeId]
      return Boolean(type && CIRCUIT_CATEGORIES.has(type.category))
    })
  const benchTitle =
    subject === 'physics'
      ? circuitMode
        ? t('workspace.circuitTitle')
        : items.length === 0
          ? t('workspace.physicsTitle')
          : t('workspace.mechanicsTitle')
      : subject === 'chemistry'
        ? t('workspace.chemistryTitle')
        : t('workspace.biologyTitle')
  const benchHint =
    subject === 'physics'
      ? circuitMode
        ? t('workspace.circuitHint')
        : items.length === 0
          ? t('workspace.physicsHint')
          : t('workspace.mechanicsHint')
      : subject === 'chemistry'
        ? t('workspace.chemistryHint')
        : t('workspace.biologyHint')
  const reagentInfo = REAGENTS[selectedReagent]
  const parsedPourAmount = Number(pourAmount)

  useEffect(() => {
    if (runState !== 'running' || !pendingResult) return
    const timer = setInterval(() => {
      const progress = Math.min(1, progressRef.current + (RUN_TICK_MS * simulationSpeed) / RUN_DURATION_MS)
      progressRef.current = progress
      setRunProgress(progress)
      if (progress >= 1) {
        setResult(pendingResult)
        setPendingResult(null)
        setRunState(pendingResult.status === 'completed' ? 'completed' : 'failed')
      }
    }, RUN_TICK_MS)
    return () => clearInterval(timer)
  }, [pendingResult, runState, simulationSpeed])

  const resetRun = useCallback(() => {
    progressRef.current = 0
    setRunProgress(0)
    setResult(null)
    setPendingResult(null)
    setRunState('ready')
  }, [])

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
    resetRun()
    setSaveMessage('')
    // The bench sits below the Library in this scroll view, so without this
    // the new item appears off-screen and the tap looks like it did nothing.
    Vibration.vibrate(12)
    setAddedMessage(t('mobile.added', { name: t(type.nameKey) }))
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current)
    addedTimerRef.current = setTimeout(() => setAddedMessage(''), 3500)
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, benchYRef.current - 8), animated: true })
    }, 60)
  }

  const updateSelected = (updater: (item: Item) => Item) => {
    if (!selectedId) return
    setItems((current) => current.map((item) => (item.id === selectedId ? updater(item) : item)))
    resetRun()
    setSaveMessage('')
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

  const moveSceneItem = useCallback((itemId: string, dx: number, dy: number) => {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? {
              ...item,
              position: {
                x: clamp(item.position.x + dx, 20, 640),
                y: clamp(item.position.y + dy, 20, 400),
              },
            }
          : item,
      ),
    )
    resetRun()
    setSaveMessage('')
  }, [resetRun])

  const updateProp = (field: PropertyField, value: unknown) => {
    updateSelected((item) => ({ ...item, props: { ...item.props, [field.key]: value } }))
  }

  const clearExperiment = () => {
    setExperimentId(null)
    setExperimentName(t('toolbar.untitled'))
    setItems([])
    setConnections([])
    setSelectedId(null)
    setPourFeedback('')
    setSaveMessage('')
    resetRun()
  }

  const loadNeutralisationDemo = () => {
    const acidId = `beaker-local-${nextId.current++}`
    const baseId = `beaker-local-${nextId.current++}`
    setExperimentId(null)
    setExperimentName(t('mobile.neutralisationDemoName'))
    setItems([
      {
        id: acidId,
        typeId: 'beaker',
        label: t('items.hydrochloricAcid'),
        position: { x: 120, y: 140 },
        rotation: 0,
        props: {
          capacity: 250,
          contents: 'hydrochloric-acid',
          volume: 50,
          liquidLevel: 20,
          liquidColor: 'red',
          reagentAdditions: [{ reagent: 'hydrochloric-acid', amount: 50, phase: 'liquid' }],
        },
      },
      {
        id: baseId,
        typeId: 'beaker',
        label: t('items.sodiumHydroxide'),
        position: { x: 340, y: 140 },
        rotation: 0,
        props: {
          capacity: 250,
          contents: 'sodium-hydroxide',
          volume: 50,
          liquidLevel: 20,
          liquidColor: 'purple',
          reagentAdditions: [{ reagent: 'sodium-hydroxide', amount: 50, phase: 'liquid' }],
        },
      },
    ])
    setConnections([])
    setSelectedId(acidId)
    setTargetVesselId(acidId)
    setPourFeedback('')
    setSaveMessage('')
    resetRun()
  }

  const saveExperiment = async () => {
    if (!token || isGuest) return
    setSaveLoading(true)
    setSaveMessage('')
    try {
      const payload = {
        name: experimentName.trim() || t('toolbar.untitled'),
        subject,
        items,
        connections,
      }
      const saved = experimentId
        ? await experimentsApi.update(token, experimentId, payload)
        : await experimentsApi.create(token, payload)
      setExperimentId(saved.id)
      setExperimentName(saved.name)
      setSaveMessage(t('toolbar.saved'))
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : t('errors.generic'))
    } finally {
      setSaveLoading(false)
    }
  }

  const openSavedExperiments = async () => {
    if (!token || isGuest) return
    setOpenModal(true)
    setOpenLoading(true)
    setOpenError('')
    try {
      const saved = await experimentsApi.list(token)
      setSavedExperiments(saved.filter((experiment) => experiment.subject === subject))
    } catch (error) {
      setOpenError(error instanceof Error ? error.message : t('errors.generic'))
    } finally {
      setOpenLoading(false)
    }
  }

  const loadSavedExperiment = (experiment: Experiment) => {
    setExperimentId(experiment.id)
    setExperimentName(experiment.name)
    setItems(experiment.items)
    setConnections(experiment.connections)
    setSelectedId(null)
    setOpenModal(false)
    setSaveMessage('')
    resetRun()
  }

  const connectSelected = () => {
    if (!selected || !connectionTarget || selected.id === connectionTarget.id) return
    const connection: Connection = {
      id: `wire-${nextId.current++}`,
      from: { itemId: selected.id, portId: fromPort },
      to: { itemId: connectionTarget.id, portId: toPort },
      kind: 'wire',
    }
    setConnections((current) => [...current, connection])
    resetRun()
  }

  const toggleBurner = () => {
    if (!selected || selected.typeId !== 'bunsen-burner') return
    updateSelected((item) => ({ ...item, props: { ...item.props, flame: item.props.flame !== true } }))
  }

  const placeBurnerUnderVessel = () => {
    if (!selected || selected.typeId !== 'bunsen-burner' || !targetVessel) return
    setItems((current) =>
      current.map((item) =>
        item.id === selected.id
          ? {
              ...item,
              position: {
                x: targetVessel.position.x,
                y: clamp(targetVessel.position.y + 48, 20, 400),
              },
              props: { ...item.props, placementY: -0.05 },
            }
          : item,
      ),
    )
    resetRun()
    setSaveMessage('')
  }

  const pourIntoTargetVessel = () => {
    if (!targetVessel || !reagentInfo || !Number.isFinite(parsedPourAmount) || parsedPourAmount <= 0) return

    const capacity = numberProp(targetVessel.props, 'capacity', 250)
    const currentVolume = Math.max(0, numberProp(targetVessel.props, 'volume', 0))
    const availableVolume = capacity > 0 ? Math.max(0, capacity - currentVolume) : parsedPourAmount
    const acceptedAmount =
      reagentInfo.phase === 'liquid' ? Math.min(parsedPourAmount, availableVolume) : parsedPourAmount

    if (acceptedAmount <= 0) {
      setPourFeedback(t('mobile.vesselFull'))
      return
    }

    setItems((current) =>
      current.map((item) => item.id === targetVessel.id
        ? addReagentToVessel(item, selectedReagent, acceptedAmount)
        : item),
    )
    resetRun()
    setSaveMessage('')

    setPourFeedback(
      t('mobile.poured', {
        amount: acceptedAmount.toFixed(1),
        unit: reagentInfo.phase === 'liquid' ? 'ml' : 'g',
        name: t(`items.${reagentKey(selectedReagent)}`, { defaultValue: reagentInfo.label }),
        target: targetVessel.label.trim() || t(typeMap[targetVessel.typeId]?.nameKey ?? 'items.beaker'),
      }),
    )
  }

  const pourSelectedContentsIntoTarget = () => {
    if (!selectedVessel || !targetVessel || selectedVessel.id === targetVessel.id) return
    const contents = selectedVessel.props.contents
    if (typeof contents !== 'string' || !REAGENTS[contents]) return
    const reagent = REAGENTS[contents]
    const amount = reagent.phase === 'liquid'
      ? numberProp(selectedVessel.props, 'volume', 0)
      : numberProp(selectedVessel.props, 'solidMass', 5)
    if (amount <= 0) return

    const capacity = numberProp(targetVessel.props, 'capacity', 250)
    const availableVolume = Math.max(0, capacity - numberProp(targetVessel.props, 'volume', 0))
    const acceptedAmount = reagent.phase === 'liquid' ? Math.min(amount, availableVolume) : amount
    if (acceptedAmount <= 0) {
      setPourFeedback(t('mobile.vesselFull'))
      return
    }

    setItems((current) => current.map((item) => {
      if (item.id === targetVessel.id) return addReagentToVessel(item, contents, acceptedAmount)
      if (item.id !== selectedVessel.id) return item
      const props = { ...item.props }
      const additions = Array.isArray(props.reagentAdditions)
        ? (props.reagentAdditions as ReagentAddition[])
        : []
      props.reagentAdditions = trimReagentAdditions(additions, contents, acceptedAmount, reagent.phase)
      if (reagent.phase === 'liquid') {
        const remaining = Math.max(0, numberProp(props, 'volume', 0) - acceptedAmount)
        props.volume = remaining
        props.liquidLevel = numberProp(props, 'capacity', 250) > 0
          ? clamp((remaining / numberProp(props, 'capacity', 250)) * 100, 0, 100)
          : 0
        if (remaining === 0) props.contents = 'none'
      } else {
        const remaining = Math.max(0, numberProp(props, 'solidMass', 0) - acceptedAmount)
        props.solidMass = remaining
        if (remaining === 0) props.contents = 'none'
      }
      return { ...item, props }
    }))
    resetRun()
    setSaveMessage('')
    setPourFeedback(
      t('actions.added', {
        amount: acceptedAmount.toFixed(1),
        unit: reagent.phase === 'liquid' ? 'ml' : 'g',
        name: reagent.label,
        target: targetVessel.label.trim() || t(typeMap[targetVessel.typeId]?.nameKey ?? 'items.beaker'),
      }),
    )
  }

  const run = () => {
    const experiment: Experiment = {
      id: experimentId ?? 'mobile-local',
      ownerId: user?.id ?? 'local',
      name: experimentName.trim() || t('toolbar.untitled'),
      subject,
      items,
      connections,
      createdAt: LOCAL_TIMESTAMP,
      updatedAt: LOCAL_TIMESTAMP,
    }
    progressRef.current = 0
    setRunProgress(0)
    setResult(null)
    setPendingResult(runSimulation(experiment, typeMap))
    setRunState('running')
  }

  return (
    <ScrollView
      ref={(node) => {
        scrollRef.current = node
      }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('panels.workspace')}</Text>
        <TextInput
          style={styles.input}
          value={experimentName}
          onChangeText={(value) => {
            setExperimentName(value)
            setSaveMessage('')
          }}
          placeholder={t('toolbar.untitled')}
          accessibilityLabel={t('toolbar.untitled')}
        />
        <View style={styles.toolbarRow}>
          {subject === 'chemistry' ? (
            <TouchableOpacity style={[styles.smallButton, styles.primarySmallButton]} onPress={loadNeutralisationDemo} accessibilityRole="button">
              <Text style={styles.primarySmallButtonText}>{t('mobile.neutralisationDemo')}</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={styles.smallButton} onPress={clearExperiment} accessibilityRole="button">
            <Text style={styles.smallButtonText}>{t('toolbar.new')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.smallButton, (!token || isGuest) && styles.buttonDisabled]}
            onPress={() => void openSavedExperiments()}
            disabled={!token || isGuest}
            accessibilityRole="button"
          >
            <Text style={styles.smallButtonText}>{t('toolbar.open')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.smallButton, styles.primarySmallButton, (!token || isGuest || saveLoading) && styles.buttonDisabled]}
            onPress={() => void saveExperiment()}
            disabled={!token || isGuest || saveLoading}
            accessibilityRole="button"
          >
            {saveLoading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primarySmallButtonText}>{t('toolbar.save')}</Text>}
          </TouchableOpacity>
        </View>
        {saveMessage ? <Text style={styles.saveMessage}>{saveMessage}</Text> : null}
        {isGuest ? <Text style={styles.hint}>{t('billing.guestNoSave')}</Text> : null}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('panels.library')}</Text>
        <Text style={styles.offlineBadge}>{t('mobile.offlineReady')}</Text>
      </View>
      <Text style={styles.hint}>{t('mobile.equipment')}</Text>
      <TextInput
        style={styles.input}
        value={libraryQuery}
        onChangeText={setLibraryQuery}
        placeholder={t('library.search')}
        accessibilityLabel={t('library.search')}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
        {['all', ...categories].map((category) => (
          <TouchableOpacity
            key={category}
            style={[styles.option, libraryCategory === category && styles.optionActive]}
            onPress={() => setLibraryCategory(category)}
            accessibilityRole="button"
            accessibilityState={{ selected: libraryCategory === category }}
          >
            <Text style={styles.optionText}>
              {category === 'all' ? t('library.all') : t(`library.categories.${category}`, { defaultValue: category })}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {subject === 'physics' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.equipment}>
          {filteredTypes.map((type) => (
            <TouchableOpacity
              key={type.id}
              style={styles.equipmentButton}
              onPress={() => addItem(type.id)}
              accessibilityRole="button"
              accessibilityLabel={`${t(type.nameKey)}, ${t(`library.categories.${type.category}`, { defaultValue: type.category })}`}
            >
              <Text style={styles.equipmentIcon}>{icons[type.icon] ?? '◼️'}</Text>
              <Text style={styles.equipmentLabel} numberOfLines={2}>{t(type.nameKey)}</Text>
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText} numberOfLines={1}>
                  {t(`library.categories.${type.category}`, { defaultValue: type.category })}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
          {filteredTypes.length === 0 ? <Text style={styles.hint}>{t('library.empty')}</Text> : null}
        </ScrollView>
      ) : (
        <View style={styles.equipmentList}>
          {filteredTypes.map((type) => (
            <TouchableOpacity
              key={type.id}
              style={styles.equipmentRow}
              onPress={() => addItem(type.id)}
              accessibilityRole="button"
              accessibilityLabel={`${t(type.nameKey)}, ${t('library.settingsCount', { value: type.propertySchema.length })}`}
            >
              <View style={styles.equipmentRowIcon}>
                <Text style={styles.equipmentRowIconText}>{icons[type.icon] ?? '◼️'}</Text>
              </View>
              <View style={styles.equipmentRowBody}>
                <View style={styles.equipmentRowHeader}>
                  <Text style={styles.equipmentRowName} numberOfLines={2}>{t(type.nameKey)}</Text>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText} numberOfLines={1}>
                      {t(`library.categories.${type.category}`, { defaultValue: type.category })}
                    </Text>
                  </View>
                </View>
                <Text style={styles.equipmentRowMeta}>
                  {t('library.settingsCount', { value: type.propertySchema.length })}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
          {filteredTypes.length === 0 ? <Text style={styles.hint}>{t('library.empty')}</Text> : null}
        </View>
      )}

      <View
        style={styles.sectionHeader}
        onLayout={(event) => {
          benchYRef.current = event.nativeEvent.layout.y
        }}
      >
        <View style={styles.sectionHeaderLeft}>
          <Text style={styles.sectionTitle}>{benchTitle}</Text>
          {circuitMode ? (
            <Text style={styles.wiresBadge}>{t('workspace.wires', { count: connections.length })}</Text>
          ) : null}
        </View>
        <TouchableOpacity onPress={clearExperiment} accessibilityRole="button">
          <Text style={styles.clearButton}>{t('mobile.clear')}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hint}>{benchHint}</Text>
      {addedMessage ? (
        <View style={styles.addedBanner} accessibilityLiveRegion="polite">
          <Text style={styles.addedBannerText}>✓ {addedMessage}</Text>
        </View>
      ) : null}
      <View style={styles.renderModes}>
        {(['3d', '2d'] as const).map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.renderMode, renderMode === mode && styles.renderModeActive]}
            onPress={() => setRenderMode(mode)}
            accessibilityRole="button"
            accessibilityState={{ selected: renderMode === mode }}
          >
            <Text style={[styles.renderModeText, renderMode === mode && styles.renderModeTextActive]}>
              {t(`toolbar.mode${mode}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <MobileBenchScene
        items={items}
        connections={connections}
        selectedId={selectedId}
        mode={renderMode}
        itemNames={Object.fromEntries(
          types.map((type) => [type.id, { icon: icons[type.icon] ?? '◼️', label: t(type.nameKey) }]),
        )}
        onSelect={setSelectedId}
        onMove={moveSceneItem}
        emptyText={t('mobile.equipment')}
        hint={renderMode === '3d' ? t('mobile.sceneHint') : t('mobile.benchHint')}
        rotateLeftLabel={t('mobile.rotateViewLeft')}
        rotateRightLabel={t('mobile.rotateViewRight')}
        zoomInLabel={t('toolbar.zoomIn')}
        zoomOutLabel={t('toolbar.zoomOut')}
      />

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
                    setPourFeedback('')
                  }}
                />
              )}
            </View>
          ))}
          {subject === 'physics' ? (
            <View style={styles.connectionSection}>
              <Text style={styles.fieldLabel}>{t('actions.connect', { defaultValue: 'Connect components' })}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
                {items.filter((item) => item.id !== selected.id).map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.option, resolvedConnectionTargetId === item.id && styles.optionActive]}
                    onPress={() => setConnectionTargetId(item.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: resolvedConnectionTargetId === item.id }}
                  >
                    <Text style={styles.optionText}>
                      {item.label.trim() || t(typeMap[item.typeId]?.nameKey ?? 'panels.workspace')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {connectionTarget ? (
                <>
                  <View style={styles.row}>
                    {portOptions(selected).map((port) => (
                      <TouchableOpacity
                        key={`from-${port}`}
                        style={[styles.option, fromPort === port && styles.optionActive]}
                        onPress={() => setFromPort(port)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: fromPort === port }}
                      >
                        <Text style={styles.optionText}>{port}</Text>
                      </TouchableOpacity>
                    ))}
                    <Text style={styles.fieldLabel}>→</Text>
                    {portOptions(connectionTarget).map((port) => (
                      <TouchableOpacity
                        key={`to-${port}`}
                        style={[styles.option, toPort === port && styles.optionActive]}
                        onPress={() => setToPort(port)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: toPort === port }}
                      >
                        <Text style={styles.optionText}>{port}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity style={styles.pourButton} onPress={connectSelected}>
                    <Text style={styles.pourButtonText}>{t('actions.connect', { defaultValue: 'Connect' })}</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={styles.hint}>{t('workspace.hint')}</Text>
              )}
              {connections.map((connection) => {
                const fromItem = items.find((item) => item.id === connection.from.itemId)
                const toItem = items.find((item) => item.id === connection.to.itemId)
                return (
                  <View key={connection.id} style={styles.connectionRow}>
                    <Text style={styles.connectionLabel}>
                      {fromItem?.label || t(typeMap[fromItem?.typeId ?? '']?.nameKey ?? 'panels.workspace')} ({connection.from.portId})
                      {' → '}
                      {toItem?.label || t(typeMap[toItem?.typeId ?? '']?.nameKey ?? 'panels.workspace')} ({connection.to.portId})
                    </Text>
                    <TouchableOpacity
                      style={styles.removeConnectionButton}
                      onPress={() => {
                        setConnections((current) => current.filter((entry) => entry.id !== connection.id))
                        resetRun()
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t('common.remove')}
                    >
                      <Text style={styles.dangerText}>{t('common.remove')}</Text>
                    </TouchableOpacity>
                  </View>
                )
              })}
            </View>
          ) : null}
          {subject === 'chemistry' && selected.typeId === 'bunsen-burner' ? (
            <View style={styles.connectionSection}>
              <TouchableOpacity style={styles.burnerButton} onPress={toggleBurner} accessibilityRole="button">
                <Text style={styles.burnerButtonText}>
                  {selected.props.flame === true ? t('actions.extinguish') : t('actions.ignite')}
                </Text>
              </TouchableOpacity>
              <Text style={styles.fieldLabel}>{t('actions.target')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
                {vessels.map((vessel) => (
                  <TouchableOpacity
                    key={vessel.id}
                    style={[styles.option, targetVessel?.id === vessel.id && styles.optionActive]}
                    onPress={() => setTargetVesselId(vessel.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: targetVessel?.id === vessel.id }}
                  >
                    <Text style={styles.optionText}>
                      {vessel.label.trim() || t(typeMap[vessel.typeId]?.nameKey ?? 'items.beaker')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity
                style={[styles.pourButton, !targetVessel && styles.buttonDisabled]}
                onPress={placeBurnerUnderVessel}
                disabled={!targetVessel}
                accessibilityRole="button"
              >
                <Text style={styles.pourButtonText}>{t('actions.placeUnder')}</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {subject === 'chemistry' && selectedVessel ? (
            <View style={styles.pourSection}>
              <Text style={styles.fieldLabel}>{t('mobile.pourTitle')}</Text>
              <Text style={styles.fieldLabel}>{t('actions.target')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
                {vessels.map((vessel) => (
                  <TouchableOpacity
                    key={vessel.id}
                    style={[styles.option, targetVessel?.id === vessel.id && styles.optionActive]}
                    onPress={() => setTargetVesselId(vessel.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: targetVessel?.id === vessel.id }}
                  >
                    <Text style={styles.optionText}>
                      {vessel.label.trim() || t(typeMap[vessel.typeId]?.nameKey ?? 'items.beaker')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={styles.fieldLabel}>{t('mobile.reagent')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
                {reagents.map((reagent) => (
                  <TouchableOpacity
                    key={reagent}
                    style={[styles.option, selectedReagent === reagent && styles.optionActive]}
                    onPress={() => {
                      setSelectedReagent(reagent)
                      setPourFeedback('')
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedReagent === reagent }}
                  >
                    <Text style={styles.optionText}>
                      {t(`items.${reagentKey(reagent)}`, { defaultValue: REAGENTS[reagent]?.label ?? reagent })}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={styles.fieldLabel}>
                {t('mobile.amount')} ({reagentInfo?.phase === 'solid' ? 'g' : 'ml'})
              </Text>
              <TextInput
                style={styles.input}
                value={pourAmount}
                keyboardType="decimal-pad"
                onChangeText={(value) => {
                  setPourAmount(value)
                  setPourFeedback('')
                }}
                accessibilityLabel={t('mobile.amount')}
              />
              <TouchableOpacity
                style={styles.pourButton}
                onPress={pourIntoTargetVessel}
                disabled={!Number.isFinite(parsedPourAmount) || parsedPourAmount <= 0}
                accessibilityRole="button"
              >
                <Text style={styles.pourButtonText}>{t('mobile.pour')}</Text>
              </TouchableOpacity>
              {selectedContents !== 'none' &&
              REAGENTS[selectedContents] &&
              vessels.some((vessel) => vessel.id !== selectedVessel.id) ? (
                <TouchableOpacity
                  style={styles.pourButton}
                  onPress={pourSelectedContentsIntoTarget}
                  disabled={!targetVessel || targetVessel.id === selectedVessel.id}
                  accessibilityRole="button"
                >
                  <Text style={styles.pourButtonText}>
                    {t('actions.pourContents', { defaultValue: 'Transfer contents' })}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {pourFeedback ? <Text style={styles.pourFeedback}>{pourFeedback}</Text> : null}
            </View>
          ) : null}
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
            setConnections((current) =>
              current.filter((connection) => connection.from.itemId !== selected.id && connection.to.itemId !== selected.id),
            )
            setSelectedId(null)
            resetRun()
          }}>
            <Text style={styles.dangerText}>{t('common.remove')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.hint}>{t('properties.empty')}</Text>
      )}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('results.status')}</Text>
        <View style={styles.runControls}>
          <TouchableOpacity
            style={[styles.runButton, runState === 'running' && styles.buttonDisabled]}
            onPress={run}
            disabled={runState === 'running'}
            accessibilityRole="button"
          >
            <Text style={styles.runButtonText}>{subject === 'chemistry' ? t('actions.startReaction') : t('toolbar.run')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.control, runState !== 'running' && styles.buttonDisabled]}
            onPress={() => setRunState('paused')}
            disabled={runState !== 'running'}
            accessibilityRole="button"
            accessibilityLabel={t('workspace.pause')}
          >
            <Text style={styles.smallButtonText}>{t('workspace.pause')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.control, runState !== 'paused' && styles.buttonDisabled]}
            onPress={() => setRunState('running')}
            disabled={runState !== 'paused'}
            accessibilityRole="button"
            accessibilityLabel={t('workspace.resume')}
          >
            <Text style={styles.smallButtonText}>{t('workspace.resume')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.control} onPress={resetRun} accessibilityRole="button">
            <Text style={styles.smallButtonText}>{t('toolbar.reset')}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.runStatusRow}>
          <Text style={styles.status}>
            {t(
              runState === 'running'
                ? 'workspace.running'
                : runState === 'paused'
                  ? 'workspace.paused'
                  : runState === 'completed'
                    ? 'results.completed'
                    : runState === 'failed'
                      ? 'results.failed'
                      : 'workspace.ready',
            )}
          </Text>
          {(runState === 'running' || runState === 'paused') ? (
            <Text style={styles.status}>{Math.round(runProgress * 100)}%</Text>
          ) : null}
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(runProgress * 100)}%` }]} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
          {SPEEDS.map((speed) => (
            <TouchableOpacity
              key={speed}
              style={[styles.option, simulationSpeed === speed && styles.optionActive]}
              onPress={() => setSimulationSpeed(speed)}
              accessibilityRole="button"
              accessibilityState={{ selected: simulationSpeed === speed }}
              accessibilityLabel={`${speed}x`}
            >
              <Text style={styles.optionText}>{speed}x</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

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
            <Text style={styles.fieldLabel}>{t('results.charts')}</Text>
            {result.charts.length === 0 ? (
              <Text style={styles.hint}>-</Text>
            ) : result.charts.map((chart) => (
              <View key={chart.title} style={styles.chartCard}>
                <Text style={styles.chartTitle}>{chart.title}</Text>
                {chart.series.map((series) => {
                  const max = Math.max(1, ...series.data.map((value) => Math.abs(value)))
                  return (
                    <View key={series.label} style={styles.chartSeries}>
                      <Text style={styles.chartSeriesLabel}>{series.label}</Text>
                      {chart.labels.map((label, index) => {
                        const value = series.data[index] ?? 0
                        return (
                          <View key={`${label}-${index}`} style={styles.chartRow}>
                            <Text style={styles.chartLabel} numberOfLines={1}>{label}</Text>
                            <View style={styles.chartTrack}>
                              <View style={[styles.chartBar, { width: `${Math.max(3, (Math.abs(value) / max) * 100)}%` }]} />
                            </View>
                            <Text style={styles.chartValue}>{value}</Text>
                          </View>
                        )
                      })}
                    </View>
                  )
                })}
              </View>
            ))}
          </>
        )}
      </View>

      <Modal
        visible={openModal}
        transparent
        animationType="slide"
        onRequestClose={() => setOpenModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('toolbar.openTitle')}</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setOpenModal(false)}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <Text style={styles.smallButtonText}>{t('common.close')}</Text>
              </TouchableOpacity>
            </View>
            {openLoading ? <ActivityIndicator style={styles.modalLoading} color="#2563eb" /> : null}
            {openError ? <Text style={styles.errorText}>{openError}</Text> : null}
            {!openLoading && !openError && savedExperiments.length === 0 ? (
              <Text style={styles.hint}>{t('toolbar.noExperiments')}</Text>
            ) : null}
            <ScrollView style={styles.savedList}>
              {savedExperiments.map((experiment) => (
                <TouchableOpacity
                  key={experiment.id}
                  style={styles.savedExperiment}
                  onPress={() => loadSavedExperiment(experiment)}
                  accessibilityRole="button"
                >
                  <Text style={styles.savedName}>{experiment.name}</Text>
                  <Text style={styles.savedMeta}>
                    {new Date(experiment.updatedAt).toLocaleString()} · {experiment.items.length} {t('library.items', { defaultValue: 'items' })}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  toolbarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallButton: {
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallButtonText: { color: '#334155', fontSize: 12, fontWeight: '700' },
  primarySmallButton: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  primarySmallButtonText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  buttonDisabled: { opacity: 0.45 },
  saveMessage: { color: '#166534', fontSize: 12, fontWeight: '600' },
  addedBanner: { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  addedBannerText: { color: '#065f46', fontSize: 13, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  wiresBadge: { fontSize: 10, fontWeight: '700', color: '#475569', backgroundColor: '#f1f5f9', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  hint: { fontSize: 12, color: '#64748b', lineHeight: 18 },
  renderModes: { flexDirection: 'row', gap: 8 },
  renderMode: { minWidth: 56, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e2e8f0', alignItems: 'center' },
  renderModeActive: { backgroundColor: '#2563eb' },
  renderModeText: { color: '#334155', fontSize: 12, fontWeight: '700' },
  renderModeTextActive: { color: '#ffffff' },
  offlineBadge: { fontSize: 11, fontWeight: '700', color: '#166534', backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  equipment: { gap: 8, paddingVertical: 4 },
  equipmentButton: { width: 112, minHeight: 104, borderRadius: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#dbe5df', padding: 8, alignItems: 'center', justifyContent: 'center', gap: 4 },
  equipmentIcon: { fontSize: 26 },
  equipmentLabel: { fontSize: 11, fontWeight: '600', color: '#334155', textAlign: 'center' },
  equipmentList: { gap: 8 },
  equipmentRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#dbe5df', padding: 10 },
  equipmentRowIcon: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  equipmentRowIconText: { fontSize: 22 },
  equipmentRowBody: { flex: 1, gap: 3 },
  equipmentRowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  equipmentRowName: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0f172a' },
  equipmentRowMeta: { fontSize: 11, color: '#64748b' },
  categoryBadge: { borderRadius: 6, backgroundColor: '#f1f5f9', paddingHorizontal: 6, paddingVertical: 2, maxWidth: 120 },
  categoryBadgeText: { fontSize: 8, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, gap: 10 },
  selectedName: { fontSize: 13, color: '#475569', fontWeight: '600' },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, color: '#0f172a', backgroundColor: '#ffffff' },
  field: { gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  connectionSection: { gap: 8, borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 12 },
  connectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  connectionLabel: { flex: 1, color: '#475569', fontSize: 11 },
  removeConnectionButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 },
  pourSection: { gap: 8, borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 12 },
  pourButton: { minHeight: 44, borderRadius: 8, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' },
  pourButtonText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  burnerButton: { minHeight: 44, borderRadius: 8, backgroundColor: '#f97316', alignItems: 'center', justifyContent: 'center' },
  burnerButtonText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  pourFeedback: { fontSize: 12, color: '#166534' },
  options: { gap: 6, paddingVertical: 2 },
  option: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f1f5f9' },
  optionActive: { backgroundColor: '#bfdbfe' },
  optionText: { fontSize: 12, color: '#0f172a', fontWeight: '600' },
  toggle: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e2e8f0' },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  control: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlText: { fontSize: 18, color: '#3730a3', fontWeight: '700' },
  dangerButton: { minHeight: 42, borderRadius: 8, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontSize: 13, fontWeight: '700', color: '#b91c1c' },
  clearButton: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  runControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  runButton: { width: '100%', minHeight: 48, borderRadius: 12, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' },
  runButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  status: { fontSize: 13, fontWeight: '700', color: '#334155' },
  runStatusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTrack: { height: 7, borderRadius: 99, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99, backgroundColor: '#22c55e' },
  reading: { fontSize: 13, color: '#0f172a' },
  log: { fontSize: 12, color: '#64748b' },
  chartCard: { gap: 8, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10 },
  chartTitle: { fontSize: 12, color: '#334155', fontWeight: '700' },
  chartSeries: { gap: 4 },
  chartSeriesLabel: { color: '#64748b', fontSize: 10, fontWeight: '700' },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chartLabel: { width: 72, color: '#64748b', fontSize: 10 },
  chartTrack: { flex: 1, height: 10, borderRadius: 99, backgroundColor: '#eff6ff', overflow: 'hidden' },
  chartBar: { height: '100%', borderRadius: 99, backgroundColor: '#2563eb' },
  chartValue: { width: 46, color: '#0f172a', fontSize: 10, textAlign: 'right' },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  modalCard: {
    maxHeight: '82%',
    minHeight: '42%',
    padding: 16,
    gap: 12,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    backgroundColor: '#ffffff',
  },
  modalClose: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalLoading: { marginVertical: 12 },
  savedList: { flexGrow: 0 },
  savedExperiment: { minHeight: 60, justifyContent: 'center', padding: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  savedName: { color: '#0f172a', fontSize: 14, fontWeight: '700' },
  savedMeta: { color: '#64748b', fontSize: 11, marginTop: 4 },
  errorText: { color: '#b91c1c', fontSize: 12 },
})
