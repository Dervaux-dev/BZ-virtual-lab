import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  receiverAPercent,
  receiverTotalMl,
  remainingTotalMl,
  type DistillationState,
} from '@bz/core'
import type { Piece } from '../lib/practicalAssembly'

interface PracticalApparatusProps {
  state: DistillationState
  assembled: Set<Piece>
  onHeat(value: number): void
  onStart(): void
  onPause(): void
  onReset(): void
  onChangeFlask(): void
}

function Part({ dim, children }: { dim: boolean; children: React.ReactNode }) {
  return <View style={{ opacity: dim ? 0.16 : 1 }}>{children}</View>
}

export function PracticalApparatus({
  state,
  assembled,
  onHeat,
  onStart,
  onPause,
  onReset,
  onChangeFlask,
}: PracticalApparatusProps) {
  const { t } = useTranslation()
  const has = (piece: Piece): boolean => assembled.has(piece)

  const remaining = remainingTotalMl(state)
  const receiver = receiverTotalMl(state)
  const flaskFill = Math.min(1, remaining / 100)
  const receiverFill = Math.min(1, receiver / 60)
  const tempRatio = Math.min(1, Math.max(0, (state.vapourTempC - 20) / 85))
  const boiling = state.running && state.heat >= 5 && state.vapourTempC > 55
  const glow = Math.min(1, state.heat / 10)

  return (
    <View style={styles.wrapper}>
      <View style={styles.canvas}>
        <View style={styles.mainColumn}>
          <Part dim={!has('thermometer')}>
            <View style={styles.thermoRow}>
              <View style={styles.thermo}>
                <View style={[styles.thermoFill, { height: `${Math.round(tempRatio * 100)}%` }]} />
              </View>
              <Text style={styles.tempText}>{Math.round(state.vapourTempC)} °C</Text>
            </View>
          </Part>

          <Part dim={!has('head')}>
            <View style={styles.head} />
          </Part>

          <Part dim={!has('column')}>
            <View style={styles.column}>
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <View key={index} style={styles.bead} />
              ))}
            </View>
          </Part>

          <Part dim={!has('flask')}>
            <View style={styles.flaskNeck} />
            <View style={styles.flask}>
              <View style={[styles.flaskLiquid, { height: `${Math.round(flaskFill * 100)}%` }]}>
                {has('chips') ? (
                  <View style={styles.chipsRow}>
                    <View style={styles.chip} />
                    <View style={styles.chip} />
                    <View style={styles.chip} />
                  </View>
                ) : null}
                {boiling ? (
                  <View style={styles.bubbles}>
                    <View style={styles.bubble} />
                    <View style={[styles.bubble, styles.bubble2]} />
                    <View style={[styles.bubble, styles.bubble3]} />
                  </View>
                ) : null}
              </View>
            </View>
          </Part>

          <Part dim={!has('mantle')}>
            <View style={[styles.mantle, { backgroundColor: state.heat > 0 ? '#334155' : '#475569' }]}>
              <View style={[styles.heatGlow, { opacity: 0.15 + glow * 0.85 }]} />
            </View>
          </Part>
        </View>

        <View style={styles.sideColumn}>
          <Part dim={!has('condenser')}>
            <View style={styles.condenser}>
              <View style={styles.condenserInner} />
            </View>
            <View style={styles.waterLabels}>
              {has('waterIn') ? <Text style={styles.waterIn}>↓ in</Text> : null}
              {has('waterOut') ? <Text style={styles.waterOut}>↑ out</Text> : null}
            </View>
          </Part>

          <Text style={styles.arrow}>↓</Text>

          <Part dim={!has('receiver')}>
            <View style={styles.receiver}>
              <View style={[styles.receiverLiquid, { height: `${Math.round(receiverFill * 100)}%` }]} />
            </View>
          </Part>

          <Text style={styles.receiverLabel}>A {Math.round(receiverAPercent(state))}%</Text>
        </View>
      </View>

      <View style={styles.readouts}>
        <Text style={styles.readout}>
          {t('practical.distillate')}: {receiver.toFixed(1)} mL
        </Text>
        <Text style={styles.readout}>
          {t('practical.remaining')}: {remaining.toFixed(1)} mL
        </Text>
      </View>

      <View style={styles.heatRow}>
        <TouchableOpacity
          style={styles.stepper}
          onPress={() => onHeat(Math.max(0, state.heat - 1))}
          accessibilityRole="button"
          accessibilityLabel="Decrease heat"
        >
          <Text style={styles.stepperText}>−</Text>
        </TouchableOpacity>
        <View style={styles.heatMeter}>
          <Text style={styles.heatLabel}>
            {t('practical.heat')}: {state.heat} / 10
          </Text>
          <View style={styles.heatTrack}>
            <View style={[styles.heatFill, { width: `${state.heat * 10}%` }]} />
          </View>
        </View>
        <TouchableOpacity
          style={styles.stepper}
          onPress={() => onHeat(Math.min(10, state.heat + 1))}
          accessibilityRole="button"
          accessibilityLabel="Increase heat"
        >
          <Text style={styles.stepperText}>+</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.action, styles.actionPrimary]}
          onPress={state.running ? onPause : onStart}
          accessibilityRole="button"
          disabled={remaining <= 0.25}
        >
          <Text style={styles.actionPrimaryText}>{state.running ? t('practical.pause') : t('practical.run')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.action}
          onPress={onChangeFlask}
          disabled={receiver < 0.5}
          accessibilityRole="button"
        >
          <Text style={styles.actionText}>{t('practical.changeFlask')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.action} onPress={onReset} accessibilityRole="button">
          <Text style={styles.actionText}>{t('practical.reset')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { backgroundColor: '#f8fafc', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', padding: 10 },
  canvas: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 330 },
  mainColumn: { flex: 1.15, alignItems: 'center' },
  sideColumn: { flex: 1, alignItems: 'center', paddingTop: 24 },
  thermoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 54 },
  thermo: {
    width: 10,
    height: 44,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#94a3b8',
    backgroundColor: '#f8fafc',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  thermoFill: { width: '100%', backgroundColor: '#ef4444' },
  tempText: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  head: { width: 140, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#cbd5e1', backgroundColor: '#eff6ff' },
  column: {
    width: 26,
    height: 92,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 4,
  },
  bead: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#94a3b8' },
  flaskNeck: { width: 16, height: 12, borderLeftWidth: 2, borderRightWidth: 2, borderColor: '#cbd5e1', backgroundColor: '#f1f5f9' },
  flask: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  flaskLiquid: { width: '100%', backgroundColor: '#f59e0b', opacity: 0.85, justifyContent: 'flex-start' },
  chipsRow: { flexDirection: 'row', gap: 4, marginTop: 6, marginLeft: 12 },
  chip: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#78350f', opacity: 0.8 },
  bubbles: { position: 'absolute', bottom: 8, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
  bubble: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fffbeb' },
  bubble2: { marginTop: 12, width: 4, height: 4 },
  bubble3: { marginTop: 4, width: 5, height: 5 },
  mantle: {
    width: 140,
    height: 44,
    borderRadius: 8,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heatGlow: { width: 90, height: 8, borderRadius: 4, backgroundColor: '#f97316' },
  condenser: {
    width: 44,
    height: 130,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#93c5fd',
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  condenserInner: { width: 12, height: 116, borderRadius: 6, borderWidth: 1, borderColor: '#94a3b8', backgroundColor: '#f8fafc' },
  waterLabels: { flexDirection: 'row', gap: 8, marginTop: 4 },
  waterIn: { fontSize: 11, fontWeight: '700', color: '#2563eb' },
  waterOut: { fontSize: 11, fontWeight: '700', color: '#0d9488' },
  arrow: { fontSize: 20, color: '#64748b', marginVertical: 4 },
  receiver: {
    width: 84,
    height: 92,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  receiverLiquid: { width: '100%', backgroundColor: '#fcd34d' },
  receiverLabel: { marginTop: 4, fontSize: 11, fontWeight: '700', color: '#92400e' },
  readouts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  readout: { fontSize: 11, fontWeight: '700', color: '#334155' },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  stepper: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: { fontSize: 20, fontWeight: '800', color: '#334155' },
  heatMeter: { flex: 1, gap: 4 },
  heatLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  heatTrack: { height: 8, borderRadius: 4, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  heatFill: { height: '100%', backgroundColor: '#f97316' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  action: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  actionPrimary: { backgroundColor: '#ea580c', borderColor: '#ea580c' },
  actionPrimaryText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
})
