import React, { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
import { LanguageSwitcher } from '../../components/LanguageSwitcher'
import { useSession } from '../../store/session'

export default function LoginScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const login = useSession((state) => state.login)
  const continueOffline = useSession((state) => state.continueOffline)
  const loading = useSession((state) => state.loading)
  const error = useSession((state) => state.error)
  const clearError = useSession((state) => state.clearError)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleLogin = async () => {
    try {
      await login(email.trim(), password)
      router.replace('/subjects')
    } catch {
      // Error message is stored in session
    }
  }

  const handleContinueOffline = async () => {
    clearError()
    await continueOffline()
    router.replace('/subjects')
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brandName}>{t('app.name')}</Text>
            <Text style={styles.brandSubtitle}>Virtual Lab</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.titleContainer}>
                <Text style={styles.cardTitle}>{t('auth.loginTitle')}</Text>
                <Text style={styles.cardSubtitle}>{t('auth.loginSubtitle')}</Text>
              </View>
              <LanguageSwitcher variant="blue" compact />
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.formGroup}>
              <Text style={styles.label}>{t('auth.email')}</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                editable={!loading}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>{t('auth.password')}</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                secureTextEntry
                autoComplete="current-password"
              />
            </View>

            <TouchableOpacity
              style={[styles.buttonPrimary, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={t('auth.login')}
            >
              {loading ? (
                <View style={styles.buttonLoading}>
                  <ActivityIndicator color="#ffffff" />
                  <Text style={styles.buttonPrimaryText}>{t('auth.submitting')}</Text>
                </View>
              ) : (
                <Text style={styles.buttonPrimaryText}>{t('auth.login')}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.buttonSecondary}
              onPress={() => router.push('/(auth)/register')}
              disabled={loading}
              accessibilityState={{ disabled: loading }}
              accessibilityRole="button"
              accessibilityLabel={t('auth.switchToRegister')}
            >
              <Text style={styles.buttonSecondaryText}>{t('auth.switchToRegister')}</Text>
            </TouchableOpacity>

            <View style={styles.guestSection}>
              <Text style={styles.guestHint}>{t('auth.guestHint')}</Text>
              <TouchableOpacity
                style={styles.buttonOffline}
                onPress={handleContinueOffline}
                disabled={loading}
                accessibilityState={{ disabled: loading }}
                accessibilityRole="button"
                accessibilityLabel={t('auth.continueOffline')}
              >
                {loading ? (
                  <View style={styles.buttonLoading}>
                    <ActivityIndicator color="#6268d9" />
                    <Text style={styles.buttonOfflineText}>{t('auth.submitting')}</Text>
                  </View>
                ) : (
                  <Text style={styles.buttonOfflineText}>{t('auth.continueGuest')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f4f5ff',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e4fb',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  titleContainer: {
    flex: 1,
    paddingRight: 12,
  },
  brandName: {
    color: '#172554',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    color: '#6268d9',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 2,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 448,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e0e3fb',
    shadowColor: '#273177',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 25,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 24,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#172554',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6470a3',
    marginTop: 4,
    lineHeight: 20,
  },
  errorBox: {
    backgroundColor: '#1a0a0a',
    borderColor: '#7f1d1d',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#344174',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#ffffff',
    borderColor: '#cbd2f7',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#172554',
    minHeight: 48,
  },
  buttonPrimary: {
    backgroundColor: '#6268d9',
    borderRadius: 8,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonPrimaryText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  buttonLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonSecondary: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  buttonSecondaryText: {
    color: '#6268d9',
    fontSize: 14,
    fontWeight: '600',
  },
  guestSection: {
    borderTopWidth: 1,
    borderTopColor: '#e1e4fb',
    marginTop: 20,
    paddingTop: 16,
  },
  buttonOffline: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd2f7',
    borderRadius: 8,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonOfflineText: {
    color: '#6268d9',
    fontSize: 14,
    fontWeight: '700',
  },
  guestHint: {
    color: '#6470a3',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
})
