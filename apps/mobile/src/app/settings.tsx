import React from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { useSession } from '../store/session'

export default function SettingsScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('settings.title')}</Text>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <Text style={styles.closeButtonText}>{t('common.close')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Safety Notice */}
        <View style={styles.safetyCard}>
          <Text style={styles.safetyHeader}>⚠️ {t('settings.safetyTitle')}</Text>
          <Text style={styles.safetyBody}>{t('settings.safetyNotice')}</Text>
        </View>

        {/* Language Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('settings.language')}</Text>
          <View style={styles.languageWrapper}>
            <LanguageSwitcher />
          </View>
        </View>

        {/* Sync & Offline Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('settings.sync')}</Text>
          <View style={styles.card}>
            <Text style={styles.statusLabel}>Mode:</Text>
            <Text style={styles.statusValue}>
              {isGuest ? '⚡ Offline Guest (Local Storage)' : '🟢 Online Account Connected'}
            </Text>
            {user ? (
              <Text style={styles.userEmail}>Account: {user.email}</Text>
            ) : null}
          </View>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('settings.about')}</Text>
          <View style={styles.card}>
            <Text style={styles.aboutText}>
              BZ Virtual Lab Mobile is designed for Rwandan primary and secondary school students to simulate Chemistry, Biology, and Physics experiments directly on low-spec Android phones and tablets with full offline support.
            </Text>
            <Text style={styles.versionText}>Version 2.0.0 (Expo SDK 58, Hermes)</Text>
          </View>
        </View>

        {/* Feedback */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('feedback.title')}</Text>
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push('/feedback')}
            accessibilityRole="button"
            accessibilityLabel={t('feedback.title')}
          >
            <Text style={styles.cardTitle}>{t('feedback.send')}</Text>
            <Text style={styles.cardDesc}>{t('feedback.sendDesc')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
  },
  closeButton: {
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#2563eb',
    fontSize: 15,
    fontWeight: '700',
  },
  container: {
    padding: 20,
    gap: 20,
  },
  safetyCard: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  safetyHeader: {
    color: '#92400e',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  safetyBody: {
    color: '#78350f',
    fontSize: 14,
    lineHeight: 20,
  },
  section: {},
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  languageWrapper: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'flex-start',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statusValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 2,
  },
  userEmail: {
    fontSize: 13,
    color: '#475569',
    marginTop: 6,
  },
  aboutText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 22,
  },
  versionText: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  cardDesc: {
    fontSize: 13,
    color: '#64748b',
  },
})
