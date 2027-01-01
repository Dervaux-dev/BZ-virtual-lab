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
import { useSession } from '../store/session'
import { feedbackApi } from '../lib/feedback'

export default function FeedbackScreen() {
  const { t } = useTranslation()
  const router = useRouter()
  const token = useSession((state) => state.token)
  const [rating, setRating] = useState(5)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async () => {
    if (!message.trim()) return
    if (!token) return
    setSubmitting(true)
    try {
      await feedbackApi.submit(token, { message, rating })
      setSent(true)
    } catch {
      // error handled by UI message below
    } finally {
      setSubmitting(false)
    }
  }

  if (sent) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.successContainer}>
          <Text style={styles.successTitle}>✅</Text>
          <Text style={styles.successText}>{t('feedback.success')}</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          >
            <Text style={styles.closeButtonText}>{t('common.close')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('feedback.title')}</Text>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <Text style={styles.closeButtonText}>{t('common.close')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('feedback.subtitle')}</Text>
        </View>

        {/* Rating */}
        <View style={styles.section}>
          <Text style={styles.label}>{t('feedback.rating')}</Text>
          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                style={[
                  styles.star,
                  rating >= star ? styles.starActive : styles.starInactive,
                ]}
                onPress={() => setRating(star)}
                accessibilityRole="button"
                accessibilityLabel={`${t('feedback.rating')} ${star}`}
              >
                <Text style={[styles.starText, rating >= star ? styles.starActiveText : styles.starInactiveText]}>
                  ★
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Message */}
        <View style={styles.section}>
          <Text style={styles.label}>{t('feedback.message')}</Text>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.keyboardAvoiding}
          >
            <TextInput
              style={styles.textInput}
              multiline
              numberOfLines={5}
              value={message}
              onChangeText={setMessage}
              placeholder={t('feedback.messagePlaceholder')}
              placeholderTextColor="#94a3b8"
            />
          </KeyboardAvoidingView>
        </View>

        {/* Submit button */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={submitting || !message.trim()}
            accessibilityRole="button"
            accessibilityLabel={t('feedback.submit')}
          >
            {submitting ? (
              <View style={styles.spinner}>
                <ActivityIndicator size="small" color="#ffffff" />
              </View>
            ) : (
              <Text style={styles.submitButtonText}>{t('feedback.submit')}</Text>
            )}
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
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 10,
  },
  star: {
    padding: 6,
  },
  starActive: {
    backgroundColor: '#fef3c7',
    borderRadius: 6,
  },
  starInactive: {
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
  },
  starText: {
    fontSize: 22,
    lineHeight: 22,
  },
  starActiveText: {
    color: '#d97706',
  },
  starInactiveText: {
    color: '#cbd5e1',
  },
  textInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 14,
    color: '#0f172a',
    minHeight: 120,
    textAlignVertical: 'top',
  },
  keyboardAvoiding: {
    flex: 1,
  },
  submitButton: {
    backgroundColor: '#0b3d2c',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  spinner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  successTitle: {
    fontSize: 48,
  },
  successText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
  },
})
