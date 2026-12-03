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

export default function RegisterScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const register = useSession((state) => state.register)
  const loading = useSession((state) => state.loading)
  const error = useSession((state) => state.error)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [schoolCode, setSchoolCode] = useState('')

  const handleRegister = async () => {
    try {
      await register(name.trim(), email.trim(), password, schoolCode.trim() || undefined)
      router.replace('/subscribe')
    } catch {
      // Error message is stored in session
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <Text style={styles.badge}>{t('app.name')}</Text>
              <Text style={styles.subtitle}>{t('app.tagline')}</Text>
            </View>
            <LanguageSwitcher dark />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('auth.registerTitle')}</Text>
            <Text style={styles.cardSubtitle}>{t('auth.registerSubtitle')}</Text>
            <Text style={styles.pricingHint}>{t('billing.priceDescription')}</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.formGroup}>
              <Text style={styles.label}>{t('auth.name')}</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                editable={!loading}
                placeholder="Jean Dupont"
                placeholderTextColor="#64748b"
                autoCapitalize="words"
                autoComplete="name"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>{t('auth.schoolCode')}</Text>
              <TextInput
                style={styles.input}
                value={schoolCode}
                onChangeText={(value) => setSchoolCode(value.toUpperCase())}
                editable={!loading}
                autoCapitalize="characters"
                autoComplete="off"
              />
              <Text style={styles.hint}>{t('auth.schoolCodeHint')}</Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>{t('auth.email')}</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                editable={!loading}
                placeholder="student@school.rw"
                placeholderTextColor="#64748b"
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
                placeholder="••••••••"
                placeholderTextColor="#64748b"
                secureTextEntry
                autoComplete="new-password"
              />
            </View>

            <TouchableOpacity
              style={[styles.buttonPrimary, loading && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={t('auth.register')}
            >
              {loading ? (
                <View style={styles.buttonLoading}>
                  <ActivityIndicator color="#ffffff" />
                  <Text style={styles.buttonPrimaryText}>{t('auth.submitting')}</Text>
                </View>
              ) : (
                <Text style={styles.buttonPrimaryText}>{t('auth.register')}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.buttonSecondary}
              onPress={() => router.back()}
              disabled={loading}
              accessibilityState={{ disabled: loading }}
              accessibilityRole="button"
              accessibilityLabel={t('auth.switchToLogin')}
            >
              <Text style={styles.buttonSecondaryText}>{t('auth.switchToLogin')}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    padding: 20,
    justifyContent: 'center',
    minHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  titleContainer: {
    flex: 1,
    paddingRight: 10,
  },
  badge: {
    color: '#60a5fa',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f8fafc',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 20,
  },
  pricingHint: {
    color: '#93c5fd',
    fontSize: 13,
    lineHeight: 19,
    marginTop: -10,
    marginBottom: 20,
  },
  hint: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  errorBox: {
    backgroundColor: '#450a0a',
    borderColor: '#b91c1c',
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
    color: '#cbd5e1',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0b0f19',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#f8fafc',
    minHeight: 48,
  },
  buttonPrimary: {
    backgroundColor: '#2563eb',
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
    color: '#60a5fa',
    fontSize: 14,
    fontWeight: '600',
  },
})
