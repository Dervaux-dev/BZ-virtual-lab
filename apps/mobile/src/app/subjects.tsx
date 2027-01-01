import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { practicals, practicalsForLevel, SCHOOL_LEVELS, type SchoolLevel } from '@bz/core'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { AdBanner } from '../components/AdBanner'
import { billingApi } from '../lib/billing'
import { useCatalog } from '../store/catalog'
import { useLevel } from '../store/level'
import { useSession } from '../store/session'

export default function SubjectsScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const subjects = useCatalog((state) => state.subjects)
  const user = useSession((state) => state.user)
  const token = useSession((state) => state.token)
  const isGuest = useSession((state) => state.isGuest)
  const hydrated = useSession((state) => state.hydrated)
  const logout = useSession((state) => state.logout)
  const level = useLevel((state) => state.level)
  const setLevel = useLevel((state) => state.setLevel)
  const hydrateLevel = useLevel((state) => state.hydrate)
  const levelPracticals = practicalsForLevel(practicals, level)
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null)
  const [trialDaysRemaining, setTrialDaysRemaining] = useState(0)
  const accessChecked = hydrated && (isGuest || Boolean(token && verifiedToken === token))

  useEffect(() => {
    let active = true
    if (!hydrated) return () => { active = false }
    if (isGuest) return () => { active = false }
    if (!token) {
      router.replace('/(auth)/login')
      return () => { active = false }
    }

    void billingApi
      .getStatus(token)
      .then((status) => {
        if (!active) return
        if (status.hasAccess) {
          setTrialDaysRemaining(status.onTrial ? status.trialDaysRemaining : 0)
          setVerifiedToken(token)
        } else {
          router.replace('/subscribe')
        }
      })
      .catch(() => {
        if (active) router.replace('/subscribe')
      })
    return () => {
      active = false
    }
  }, [hydrated, isGuest, router, token])

  useEffect(() => {
    void hydrateLevel()
  }, [hydrateLevel])

  const handleLogout = async () => {
    await logout()
    router.replace('/(auth)/login')
  }

  if (!accessChecked) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.loadingScreen]}>
        <ActivityIndicator color="#2563eb" />
        <Text style={styles.pageSubtitle}>{t('common.loading')}</Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.appTitle}>{t('app.name')}</Text>
          <Text style={styles.welcomeText}>
            {t('subjects.welcome')} {user?.name || (isGuest ? 'Offline Guest' : '')}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <LanguageSwitcher dark />
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
          >
            <Text style={styles.settingsButtonText}>⚙️</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel={t('common.logout')}
          >
            <Text style={styles.logoutButtonText}>{t('common.logout')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.titleSection}>
          <Text style={styles.pageTitle}>{t('subjects.title')}</Text>
          <Text style={styles.pageSubtitle}>{t('subjects.subtitle')}</Text>
        </View>

        {isGuest ? (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerText}>
              {t('settings.offlineMode')} - all 3 science subjects and virtual labs work without internet.
            </Text>
          </View>
        ) : null}

        {trialDaysRemaining > 0 ? (
          <View style={styles.trialBanner}>
            <Text style={styles.trialBannerText}>
              {t('subjects.trialDaysLeft', { days: trialDaysRemaining })}
            </Text>
          </View>
        ) : null}

        <View style={styles.levelCard}>
          <Text style={styles.levelLabel}>{t('practical.levels.title')}</Text>
          <View style={styles.levelRow}>
            {SCHOOL_LEVELS.map((option: SchoolLevel) => (
              <TouchableOpacity
                key={option}
                onPress={() => void setLevel(option)}
                style={[styles.levelChip, level === option && styles.levelChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: level === option }}
              >
                <Text style={[styles.levelChipText, level === option && styles.levelChipTextActive]}>
                  {t(`practical.levels.${option}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.grid}>
          {subjects.map((subject) => (
            <TouchableOpacity
              key={subject.id}
              style={[styles.card, { borderTopColor: subject.color }]}
              onPress={() => router.push(`/lab/${subject.id}` as any)}
              accessibilityRole="button"
              accessibilityLabel={`${t(subject.nameKey)} laboratory`}
            >
              <View style={[styles.iconCircle, { backgroundColor: subject.color }]}>
                <Text style={styles.iconText}>{t(subject.nameKey).slice(0, 2)}</Text>
              </View>
              <Text style={styles.cardTitle}>{t(subject.nameKey)}</Text>
              <Text style={styles.cardDesc}>{t(subject.descriptionKey)}</Text>
              <View style={styles.cardFooter}>
                <Text style={[styles.openText, { color: subject.color }]}>
                  {t('subjects.open')} →
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.practicalsSection}>
          <Text style={styles.practicalsTitle}>{t('practical.practicalsFor', { level })}</Text>
          <Text style={styles.practicalsSubtitle}>{t('practical.practicalsSubtitle')}</Text>

          {levelPracticals.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{t('practical.noPracticals', { level })}</Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => void setLevel('S5')}
                accessibilityRole="button"
              >
                <Text style={styles.emptyButtonText}>{t('practical.seeLevel', { level: 'S5' })}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            levelPracticals.map((entry) => (
              <TouchableOpacity
                key={entry.id}
                style={styles.practicalCard}
                onPress={() => router.push(`/practical/${entry.id}` as any)}
                accessibilityRole="button"
              >
                <View style={styles.practicalMetaRow}>
                  <Text style={styles.practicalMeta}>{t(`subjects.${entry.subject}`).toUpperCase()}</Text>
                  <Text style={styles.practicalMetaBadge}>{entry.level}</Text>
                  <Text style={styles.practicalMeta}>{t('practical.minutes', { count: entry.minutes })}</Text>
                </View>
                <Text style={styles.practicalTitle}>
                  {t(`practical.titles.${entry.id}`, { defaultValue: entry.title })}
                </Text>
                <Text style={styles.practicalTopic}>{entry.topic}</Text>
                <Text style={styles.practicalCta}>
                  {entry.interactive ? t('practical.open') : t('practical.comingSoon')} →
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        <AdBanner />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  header: {
    backgroundColor: '#0b3d2c',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    minWidth: 160,
  },
  appTitle: {
    color: '#9fd3b4',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  welcomeText: {
    color: '#cfe9da',
    fontSize: 13,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsButton: {
    padding: 8,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#12503a',
  },
  settingsButtonText: {
    fontSize: 18,
  },
  logoutButton: {
    borderWidth: 1,
    borderColor: '#2f6b45',
    paddingHorizontal: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
  },
  logoutButtonText: {
    color: '#cfe9da',
    fontSize: 12,
    fontWeight: '700',
  },
  container: {
    padding: 20,
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  titleSection: {
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0b3d2c',
  },
  pageSubtitle: {
    fontSize: 14,
    color: '#475569',
    marginTop: 4,
  },
  offlineBanner: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 20,
  },
  loadingScreen: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  offlineBannerText: {
    color: '#065f46',
    fontSize: 13,
    fontWeight: '600',
  },
  trialBanner: {
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    borderRadius: 10,
    padding: 12,
    marginBottom: 20,
  },
  trialBannerText: {
    color: '#3730a3',
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    gap: 16,
  },
  levelCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 20,
  },
  levelLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#6268d9',
  },
  levelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  levelChip: {
    minWidth: 52,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelChipActive: {
    backgroundColor: '#6268d9',
    borderColor: '#6268d9',
  },
  levelChipText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4c559b',
  },
  levelChipTextActive: {
    color: '#ffffff',
  },
  practicalsSection: {
    marginTop: 24,
    gap: 10,
  },
  practicalsTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0b3d2c',
  },
  practicalsSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  practicalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 6,
  },
  practicalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  practicalMeta: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#6268d9',
  },
  practicalMetaBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4c559b',
    backgroundColor: '#eef2ff',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  practicalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  practicalTopic: {
    fontSize: 12,
    color: '#64748b',
  },
  practicalCta: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563eb',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    padding: 16,
    gap: 10,
  },
  emptyText: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  emptyButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 9,
    backgroundColor: '#6268d9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderTopWidth: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  openText: {
    fontSize: 14,
    fontWeight: '700',
  },
})
