import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { Redirect } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '../store/session'

export default function Index() {
  const { t } = useTranslation()
  const user = useSession((state) => state.user)
  const isGuest = useSession((state) => state.isGuest)
  const hydrated = useSession((state) => state.hydrated)

  if (!hydrated) {
    return (
      <View style={styles.loadingScreen}>
        <Text style={styles.appName}>{t('app.name')}</Text>
        <ActivityIndicator color="#60a5fa" size="large" />
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    )
  }

  if (user || isGuest) {
    return <Redirect href="/subjects" />
  }

  return <Redirect href="/(auth)/login" />
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: '#090d16',
  },
  appName: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '700',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
  },
})
