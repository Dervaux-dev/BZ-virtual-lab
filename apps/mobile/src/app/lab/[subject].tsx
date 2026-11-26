import React from 'react'
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { Subject } from '@bz/core'

export default function LabScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const params = useLocalSearchParams<{ subject: string }>()
  const subject = (params.subject as Subject) || 'chemistry'

  const themeColors: Record<Subject, { bg: string; header: string; text: string }> = {
    chemistry: { bg: '#eaf2ff', header: '#0b1c42', text: '#bfdbfe' },
    biology: { bg: '#eef2ef', header: '#0b3d2c', text: '#9fd3b4' },
    physics: { bg: '#fef9e7', header: '#422006', text: '#fde047' },
  }

  const theme = themeColors[subject] || themeColors.chemistry

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <View style={[styles.toolbar, { backgroundColor: theme.header }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace('/subjects')}
          accessibilityRole="button"
          accessibilityLabel="Back to subjects"
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={[styles.appName, { color: theme.text }]}>BZ LAB</Text>
          <Text style={styles.subjectTitle}>{t(`subjects.${subject}`)}</Text>
        </View>

        <View style={styles.toolbarActions}>
          {subject === 'chemistry' ? (
            <TouchableOpacity
              style={styles.periodicButton}
              onPress={() => router.push('/periodic')}
              accessibilityRole="button"
              accessibilityLabel={t('toolbar.periodicTable')}
            >
              <Text style={styles.periodicButtonText}>⚛️ {t('toolbar.periodicTable')}</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
          >
            <Text style={styles.settingsButtonText}>⚙️</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.placeholderCard}>
          <Text style={styles.placeholderEmoji}>
            {subject === 'chemistry' ? '🧪' : subject === 'biology' ? '🔬' : '⚡'}
          </Text>
          <Text style={styles.placeholderTitle}>{t(`subjects.${subject}`)} Lab Bench</Text>
          <Text style={styles.placeholderDesc}>
            Ready for interactive Skia canvas, 40px grid bench, drag-and-drop equipment library, item properties editor, and real-time simulation results.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  toolbar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  backButtonText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
  },
  titleContainer: {
    flex: 1,
  },
  appName: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  subjectTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  periodicButton: {
    backgroundColor: '#c084fc',
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodicButtonText: {
    color: '#3b0764',
    fontSize: 12,
    fontWeight: '800',
  },
  settingsButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  settingsButtonText: {
    fontSize: 18,
  },
  content: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    maxWidth: 500,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  placeholderEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  placeholderTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  placeholderDesc: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 22,
  },
})
