import React, { useCallback, useEffect, useState } from 'react'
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
import { billingApi, type PaymentSummary } from '../lib/billing'
import { useSession } from '../store/session'

export default function SubscribeScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const token = useSession((state) => state.token)
  const hydrated = useSession((state) => state.hydrated)
  const logout = useSession((state) => state.logout)
  const continueOffline = useSession((state) => state.continueOffline)
  const [phone, setPhone] = useState('')
  const [schoolCode, setSchoolCode] = useState('')
  const [provider, setProvider] = useState<'mtn' | 'airtel'>('mtn')
  const [payment, setPayment] = useState<PaymentSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const checking = !hydrated || Boolean(token && verifiedToken !== token)
  const pendingPaymentId = payment?.id
  const paymentStatus = payment?.status

  useEffect(() => {
    let active = true
    if (!hydrated) return () => { active = false }
    if (!token) {
      router.replace('/(auth)/login')
      return () => { active = false }
    }
    void billingApi
      .getStatus(token)
      .then((status) => {
        if (!active) return
        if (status.hasAccess) {
          router.replace('/subjects')
          return
        }
        setPayment(status.pendingPayment)
        setVerifiedToken(token)
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(error instanceof Error ? error.message : t('billing.statusUnavailable'))
          setVerifiedToken(token)
        }
      })
    return () => {
      active = false
    }
  }, [hydrated, router, t, token])

  const checkPayment = useCallback(async (id: string): Promise<void> => {
    if (!token) return
    try {
      const result = await billingApi.checkPayment(token, id)
      setPayment(result.payment)
      if (result.payment.status === 'successful') {
        const status = await billingApi.getStatus(token)
        if (status.hasAccess) router.replace('/subjects')
      } else if (result.payment.status === 'failed') {
        setMessage(t('billing.paymentFailed'))
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t('billing.statusUnavailable'))
    }
  }, [router, t, token])

  useEffect(() => {
    if (!pendingPaymentId || paymentStatus !== 'pending') return
    const timer = setInterval(() => {
      void checkPayment(pendingPaymentId)
    }, 5000)
    return () => clearInterval(timer)
  }, [checkPayment, pendingPaymentId, paymentStatus])

  const handleApplyCode = async () => {
    if (!token) return
    setLoading(true)
    setMessage('')
    try {
      const status = await billingApi.applySchoolCode(token, schoolCode.trim())
      if (status.hasAccess) router.replace('/subjects')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t('billing.statusUnavailable'))
    } finally {
      setLoading(false)
    }
  }

  const handlePayment = async () => {
    if (!token) return
    setLoading(true)
    setMessage('')
    try {
      const result = await billingApi.createPayment(token, { provider, phone: phone.trim() })
      setPayment(result.payment)
      setMessage(result.message)
      if (result.payment.status === 'successful') {
        const status = await billingApi.getStatus(token)
        if (status.hasAccess) router.replace('/subjects')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t('billing.statusUnavailable'))
    } finally {
      setLoading(false)
    }
  }

  const handleGuest = async () => {
    await logout()
    await continueOffline()
    router.replace('/subjects')
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.eyebrow}>{t('app.name')}</Text>
            <Text style={styles.title}>{t('billing.title')}</Text>
            <Text style={styles.description}>{t('billing.description')}</Text>

            {checking ? (
              <ActivityIndicator style={styles.checking} color="#2563eb" />
            ) : null}

            <View style={styles.section}>
              <Text style={styles.label}>{t('auth.schoolCode')}</Text>
              <TextInput
                style={styles.input}
                value={schoolCode}
                onChangeText={(value) => setSchoolCode(value.toUpperCase())}
                autoCapitalize="characters"
                autoComplete="off"
                editable={!loading}
              />
              <TouchableOpacity
                style={[styles.outlineButton, (!schoolCode.trim() || loading) && styles.disabled]}
                onPress={() => void handleApplyCode()}
                disabled={!schoolCode.trim() || loading}
                accessibilityRole="button"
              >
                <Text style={styles.outlineButtonText}>{t('billing.applySchoolCode')}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t('billing.orPay')}</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.priceCard}>
              <Text style={styles.price}>{t('billing.price')}</Text>
              <Text style={styles.renewal}>{t('billing.renewalNote')}</Text>
            </View>

            <Text style={styles.label}>{t('billing.paymentProvider')}</Text>
            <View style={styles.providerRow}>
              {(['mtn', 'airtel'] as const).map((value) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.providerButton, provider === value && styles.providerSelected]}
                  onPress={() => setProvider(value)}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityState={{ selected: provider === value }}
                >
                  <Text style={[styles.providerText, provider === value && styles.providerTextSelected]}>
                    {t(value === 'mtn' ? 'billing.mtn' : 'billing.airtel')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, styles.phoneLabel]}>{t('billing.phone')}</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="078 000 0000"
              placeholderTextColor="#64748b"
              keyboardType="phone-pad"
              autoComplete="tel"
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.primaryButton, (loading || checking || payment?.status === 'pending') && styles.disabled]}
              onPress={() => void handlePayment()}
              disabled={loading || checking || payment?.status === 'pending'}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>{t('billing.pay')}</Text>
              )}
            </TouchableOpacity>

            {payment?.status === 'pending' ? (
              <>
                <TouchableOpacity
                  style={styles.checkButton}
                  onPress={() => void checkPayment(payment.id)}
                  accessibilityRole="button"
                >
                  <Text style={styles.checkButtonText}>{t('billing.checkStatus')}</Text>
                </TouchableOpacity>
                <Text style={styles.pendingText}>{t('billing.pending')}</Text>
              </>
            ) : null}

            {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}

            <View style={styles.guestSection}>
              <Text style={styles.guestText}>{t('billing.guestNote')}</Text>
              <TouchableOpacity onPress={() => void handleGuest()} accessibilityRole="button">
                <Text style={styles.guestButton}>{t('auth.continueOffline')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f1f5f9' },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  card: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#d6e2da',
    padding: 22,
  },
  eyebrow: { color: '#2f6b45', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#0b3d2c', fontSize: 24, fontWeight: '700', marginTop: 10 },
  description: { color: '#4b6b5a', fontSize: 14, lineHeight: 21, marginTop: 8 },
  checking: { marginTop: 14 },
  section: { marginTop: 22 },
  label: { color: '#234535', fontSize: 13, fontWeight: '700', marginBottom: 7 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#c7d8cd',
    borderRadius: 8,
    paddingHorizontal: 13,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  outlineButton: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#2f6b45',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  outlineButtonText: { color: '#2f6b45', fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#d6e2da' },
  dividerText: { color: '#7b8d80', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  priceCard: { backgroundColor: '#f1f7f3', borderRadius: 8, padding: 13, marginBottom: 18 },
  price: { color: '#0b3d2c', fontSize: 15, fontWeight: '800' },
  renewal: { color: '#4b6b5a', fontSize: 12, lineHeight: 18, marginTop: 5 },
  providerRow: { flexDirection: 'row', gap: 10 },
  providerButton: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#c7d8cd',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  providerSelected: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  providerText: { color: '#475569', fontWeight: '700' },
  providerTextSelected: { color: '#1d4ed8' },
  phoneLabel: { marginTop: 16 },
  primaryButton: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },
  primaryButtonText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  disabled: { opacity: 0.5 },
  checkButton: { alignItems: 'center', minHeight: 42, justifyContent: 'center', marginTop: 6 },
  checkButtonText: { color: '#2563eb', fontWeight: '700' },
  pendingText: { color: '#4b6b5a', fontSize: 12, textAlign: 'center', lineHeight: 18 },
  message: {
    color: '#713f12',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    marginTop: 14,
    fontSize: 13,
  },
  guestSection: { borderTopWidth: 1, borderTopColor: '#e1e9e3', marginTop: 20, paddingTop: 16, alignItems: 'center' },
  guestText: { color: '#64796b', fontSize: 12, textAlign: 'center', lineHeight: 18, marginBottom: 8 },
  guestButton: { color: '#2f6b45', fontSize: 14, fontWeight: '800', textDecorationLine: 'underline' },
})
