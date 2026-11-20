import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useTranslation } from 'react-i18next'

interface LanguageSwitcherProps {
  dark?: boolean
}

export function LanguageSwitcher({ dark = false }: LanguageSwitcherProps) {
  const { i18n } = useTranslation()
  const currentLang = i18n.language

  const languages = [
    { code: 'en', label: 'EN' },
    { code: 'fr', label: 'FR' },
    { code: 'rw', label: 'RW' },
  ]

  return (
    <View style={styles.container}>
      {languages.map((lang) => {
        const isSelected = currentLang.startsWith(lang.code)
        return (
          <TouchableOpacity
            key={lang.code}
            accessibilityRole="button"
            accessibilityLabel={`Switch language to ${lang.label}`}
            onPress={() => void i18n.changeLanguage(lang.code)}
            style={[
              styles.button,
              isSelected && (dark ? styles.activeButtonDark : styles.activeButtonLight),
            ]}
          >
            <Text
              style={[
                styles.text,
                dark ? styles.textDark : styles.textLight,
                isSelected && styles.activeText,
              ]}
            >
              {lang.label}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
    borderRadius: 8,
    padding: 2,
    alignItems: 'center',
  },
  button: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  activeButtonLight: {
    backgroundColor: '#2563eb',
  },
  activeButtonDark: {
    backgroundColor: '#12503a',
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
  textLight: {
    color: '#334155',
  },
  textDark: {
    color: '#cfe9da',
  },
  activeText: {
    color: '#ffffff',
  },
})
