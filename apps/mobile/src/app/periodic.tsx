import React, { useMemo, useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { FAMILY_HEX_COLORS, FAMILIES, PERIODIC_ELEMENTS } from '@bz/core'
import type { ElementFamily, PeriodicElement } from '@bz/core'

const CELL_WIDTH = 48
const CELL_HEIGHT = 52
const CELL_GAP = 3
const TABLE_WIDTH = 18 * (CELL_WIDTH + CELL_GAP)
const TABLE_HEIGHT = 9 * (CELL_HEIGHT + CELL_GAP)

export default function PeriodicScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<PeriodicElement>(PERIODIC_ELEMENTS[0]!)
  const normalizedQuery = query.trim().toLowerCase()

  const visibleElements = useMemo(
    () =>
      new Set(
        PERIODIC_ELEMENTS.filter(
          (element) =>
            !normalizedQuery ||
            element.name.toLowerCase().includes(normalizedQuery) ||
            element.symbol.toLowerCase().includes(normalizedQuery) ||
            String(element.number) === normalizedQuery,
        ).map((element) => element.number),
      ),
    [normalizedQuery],
  )

  const familyName = (family: ElementFamily) => t(`periodic.families.${family}`, { defaultValue: family })
  const selectedColors = FAMILY_HEX_COLORS[selected.family]

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>{t('periodic.eyebrow')}</Text>
          <Text style={styles.title}>{t('periodic.title')}</Text>
        </View>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <Text style={styles.closeButtonText}>{t('common.close')}</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder={t('periodic.search')}
        placeholderTextColor="#94a3b8"
        accessibilityLabel={t('periodic.search')}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.tableScroll}>
          <View style={styles.table}>
            {PERIODIC_ELEMENTS.map((element) => {
              const colors = FAMILY_HEX_COLORS[element.family]
              const visible = visibleElements.has(element.number)
              const isSelected = selected.number === element.number
              return (
                <TouchableOpacity
                  key={element.number}
                  style={[
                    styles.element,
                    {
                      left: (element.group - 1) * (CELL_WIDTH + CELL_GAP),
                      top: (element.period - 1) * (CELL_HEIGHT + CELL_GAP),
                      backgroundColor: colors.bg,
                      borderColor: isSelected ? '#1d4ed8' : colors.border,
                      opacity: visible ? 1 : 0.12,
                    },
                    isSelected && styles.selectedElement,
                  ]}
                  onPress={() => setSelected(element)}
                  disabled={!visible}
                  accessibilityRole="button"
                  accessibilityLabel={`${element.name}, ${t('periodic.atomicNumber')} ${element.number}`}
                  accessibilityState={{ selected: isSelected, disabled: !visible }}
                >
                  <Text style={[styles.atomicNumber, { color: colors.text }]}>{element.number}</Text>
                  <Text style={[styles.symbol, { color: colors.text }]}>{element.symbol}</Text>
                  <Text style={[styles.elementName, { color: colors.text }]} numberOfLines={1}>
                    {element.name}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.legend}>
          {FAMILIES.map((family) => {
            const colors = FAMILY_HEX_COLORS[family]
            return (
              <View
                key={family}
                style={[styles.legendChip, { backgroundColor: colors.bg, borderColor: colors.border }]}
              >
                <Text style={[styles.legendText, { color: colors.text }]}>{familyName(family)}</Text>
              </View>
            )
          })}
        </ScrollView>

        <View style={[styles.selectedCard, { borderColor: selectedColors.border }]}>
          <View>
            <Text style={styles.selectedLabel}>{t('periodic.selected')}</Text>
            <Text style={styles.selectedName}>
              {selected.name} <Text style={styles.selectedSymbol}>({selected.symbol})</Text>
            </Text>
            <Text style={styles.selectedFamily}>{familyName(selected.family)}</Text>
          </View>
          <View style={styles.atomicNumberCard}>
            <Text style={styles.selectedNumber}>{selected.number}</Text>
            <Text style={styles.atomicNumberCaption}>{t('periodic.atomicNumber')}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#172554',
  },
  heading: { flex: 1 },
  eyebrow: { color: '#67e8f9', fontSize: 10, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginTop: 3 },
  closeButton: {
    minWidth: 48,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  closeButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  search: {
    minHeight: 48,
    margin: 12,
    marginBottom: 0,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    backgroundColor: '#ffffff',
    color: '#0f172a',
  },
  content: { padding: 12, gap: 14 },
  tableScroll: { paddingVertical: 2 },
  table: {
    width: TABLE_WIDTH,
    height: TABLE_HEIGHT,
    position: 'relative',
  },
  element: {
    position: 'absolute',
    width: CELL_WIDTH,
    height: CELL_HEIGHT,
    borderWidth: 1,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  selectedElement: { borderWidth: 2, elevation: 3 },
  atomicNumber: { position: 'absolute', top: 2, left: 3, fontSize: 8 },
  symbol: { fontSize: 17, fontWeight: '900' },
  elementName: { maxWidth: '100%', fontSize: 7, fontWeight: '600' },
  legend: { gap: 6, paddingVertical: 2 },
  legendChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 },
  legendText: { fontSize: 10, fontWeight: '700' },
  selectedCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
  },
  selectedLabel: { color: '#1d4ed8', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  selectedName: { color: '#0f172a', fontSize: 18, fontWeight: '800', marginTop: 4 },
  selectedSymbol: { color: '#64748b', fontWeight: '500' },
  selectedFamily: { color: '#475569', fontSize: 13, marginTop: 3 },
  atomicNumberCard: {
    minWidth: 74,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  selectedNumber: { color: '#1e40af', fontSize: 25, fontWeight: '900' },
  atomicNumberCaption: { color: '#64748b', fontSize: 8, fontWeight: '700', textAlign: 'center' },
})
