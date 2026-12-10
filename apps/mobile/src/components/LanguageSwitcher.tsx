import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useTranslation } from 'react-i18next'

interface LanguageSwitcherProps {
  dark?: boolean
  variant?: 'blue'
  compact?: boolean
}

export function LanguageSwitcher({ dark = false, variant, compact = false }: LanguageSwitcherProps) {
  const { i18n } = useTranslation()
  const currentLang = i18n.language
  const blue = variant === 'blue'

  const languages = [
    { code: 'en', label: 'EN' },
    { code: 'fr', label: 'FR' },
    { code: 'rw', label: 'RW' },
  ]

  return (
    <View style={[styles.container, blue && styles.containerBlue]}>
      {languages.map((lang) => {
        const isSelected = currentLang.startsWith(lang.code)
        return (
          <TouchableOpacity
            key={lang.code}
            accessibilityRole="button"
            accessibilityLabel={`Switch language to ${lang.label}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => void i18n.changeLanguage(lang.code)}
            style={[
              styles.button,
              compact && styles.buttonCompact,
              isSelected && (blue ? styles.activeButtonBlue : dark ? styles.activeButtonDark : styles.activeButtonLight),
            ]}
          >
            <Text
              style={[
                styles.text,
                blue ? styles.textBlue : dark ? styles.textDark : styles.textLight,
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
  containerBlue: {
    backgroundColor: '#f4f5ff',
    borderWidth: 1,
    borderColor: '#cbd2f7',
    borderRadius: 8,
  },
  button: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  buttonCompact: {
    minWidth: 28,
    minHeight: 32,
    paddingHorizontal: 3,
  },
  activeButtonLight: {
    backgroundColor: '#2563eb',
  },
  activeButtonBlue: {
    backgroundColor: '#6268d9',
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
  textBlue: {
    color: '#172554',
  },
  textDark: {
    color: '#cfe9da',
  },
  activeText: {
    color: '#ffffff',
  },
})
