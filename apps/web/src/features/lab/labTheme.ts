import type { Subject } from '../../lib/types'

export interface LabAccent {
  badge: string
  soft: string
  softBorder: string
  text: string
  solid: string
  solidHover: string
  ring: string
  grid: string
  gridMajor: string
  wire: string
  wireActive: string
  gradient: string
}

export const LAB_ACCENTS: Record<Subject, LabAccent> = {
  physics: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    soft: 'bg-amber-50',
    softBorder: 'border-amber-200',
    text: 'text-amber-700',
    solid: 'bg-amber-500',
    solidHover: 'hover:bg-amber-600',
    ring: 'focus-visible:ring-amber-400',
    grid: '#e7e5e4',
    gridMajor: '#d6d3d1',
    wire: '#475569',
    wireActive: '#d97706',
    gradient: 'from-amber-500 to-orange-600',
  },
  chemistry: {
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    soft: 'bg-blue-50',
    softBorder: 'border-blue-200',
    text: 'text-blue-700',
    solid: 'bg-blue-600',
    solidHover: 'hover:bg-blue-700',
    ring: 'focus-visible:ring-blue-400',
    grid: '#e2e8f0',
    gridMajor: '#cbd5e1',
    wire: '#475569',
    wireActive: '#2563eb',
    gradient: 'from-blue-600 to-indigo-600',
  },
  biology: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    soft: 'bg-emerald-50',
    softBorder: 'border-emerald-200',
    text: 'text-emerald-700',
    solid: 'bg-emerald-600',
    solidHover: 'hover:bg-emerald-700',
    ring: 'focus-visible:ring-emerald-400',
    grid: '#e2e8f0',
    gridMajor: '#cbd5e1',
    wire: '#475569',
    wireActive: '#059669',
    gradient: 'from-emerald-600 to-teal-600',
  },
}
