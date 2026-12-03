import React, { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { Subject } from '@bz/core'
import { MobileLabBench } from '../../components/MobileLabBench'
import { billingApi } from '../../lib/billing'
import { useSession } from '../../store/session'

export default function LabScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const params = useLocalSearchParams<{ subject: string }>()
  const subject = (params.subject as Subject) || 'chemistry'
  const token = useSession((state) => state.token)
  const isGuest = useSession((state) => state.isGuest)
  const hydrated = useSession((state) => state.hydrated)
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null)
  const [deniedToken, setDeniedToken] = useState<string | null>(null)
  const cloudAccess = !isGuest && Boolean(token && verifiedToken === token)
  const billingDenied = Boolean(token && deniedToken === token)
  const accessChecked = hydrated && (isGuest || !token || billingDenied || cloudAccess)

  useEffect(() => {
    let active = true
    if (!hydrated) return () => { active = false }
    if (isGuest || !token) return () => { active = false }

    void billingApi
      .getStatus(token)
      .then((status) => {
        if (!active) return
        if (status.hasAccess) setVerifiedToken(token)
        else setDeniedToken(token)
      })
      .catch(() => {
        if (active) setDeniedToken(token)
      })
    return () => { active = false }
  }, [hydrated, isGuest, token])

  if (!accessChecked) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.loading]}>
        <ActivityIndicator color="#2563eb" />
      </SafeAreaView>
    )
  }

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

      {!cloudAccess ? (
        <View style={styles.offlineNotice}>
          <Text style={styles.offlineText}>{t('settings.offlineMode')} · {t('experiments.offline')}</Text>
        </View>
      ) : null}

      <MobileLabBench subject={subject} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  loading: { alignItems: 'center', justifyContent: 'center' },
  toolbar: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  backButtonText: { color: '#ffffff', fontSize: 22, fontWeight: '700' },
  titleContainer: { flex: 1 },
  appName: { fontSize: 10, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  subjectTitle: { fontSize: 18, fontWeight: '700', color: '#ffffff' },
  toolbarActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  periodicButton: { backgroundColor: '#c084fc', paddingHorizontal: 12, minHeight: 44, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  periodicButtonText: { color: '#3b0764', fontSize: 12, fontWeight: '800' },
  settingsButton: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  settingsButtonText: { fontSize: 18 },
  offlineNotice: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fef9c3' },
  offlineText: { fontSize: 11, fontWeight: '700', color: '#854d0e', textAlign: 'center' },
})
