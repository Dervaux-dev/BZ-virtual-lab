import type { ItemType, SubjectInfo } from '../types'

export const subjects: SubjectInfo[] = [
  {
    id: 'chemistry',
    nameKey: 'subjects.chemistry',
    descriptionKey: 'subjects.chemistryDesc',
    color: '#2f6b45',
  },
  {
    id: 'biology',
    nameKey: 'subjects.biology',
    descriptionKey: 'subjects.biologyDesc',
    color: '#17a2dc',
  },
  {
    id: 'physics',
    nameKey: 'subjects.physics',
    descriptionKey: 'subjects.physicsDesc',
    color: '#c99a00',
  },
]

export const CHEMICAL_OPTIONS = [
  'none',
  'water',
  'hydrochloric-acid',
  'sulfuric-acid',
  'nitric-acid',
  'phosphoric-acid',
  'acetic-acid',
  'citric-acid',
  'carbonic-acid',
  'sodium-hydroxide',
  'potassium-hydroxide',
  'calcium-hydroxide',
  'ammonia',
  'sodium-bicarbonate',
  'copper-sulfate',
  'sodium-chloride',
]

export const itemTypes: ItemType[] = [
  // ---------------------------------------------------------------- chemistry
  {
    id: 'beaker',
    subject: 'chemistry',
    category: 'glassware',
    nameKey: 'items.beaker',
    icon: 'beaker',
    size: { width: 70, height: 80 },
    defaultProps: { capacity: 250, contents: 'none', volume: 0 },
    propertySchema: [
      { key: 'capacity', label: 'Capacity', type: 'number', unit: 'ml', min: 10, max: 2000, step: 10 },
      { key: 'contents', label: 'Contents', type: 'select', options: CHEMICAL_OPTIONS },
      { key: 'volume', label: 'Volume', type: 'number', unit: 'ml', min: 0, max: 2000, step: 5 },
    ],
  },
  {
    id: 'test-tube',
    subject: 'chemistry',
    category: 'glassware',
    nameKey: 'items.testTube',
    icon: 'test-tube',
    size: { width: 40, height: 90 },
    defaultProps: { capacity: 20, contents: 'none', volume: 0 },
    propertySchema: [
      { key: 'capacity', label: 'Capacity', type: 'number', unit: 'ml', min: 1, max: 100, step: 1 },
      { key: 'contents', label: 'Contents', type: 'select', options: CHEMICAL_OPTIONS },
      { key: 'volume', label: 'Volume', type: 'number', unit: 'ml', min: 0, max: 100, step: 1 },
    ],
  },
  {
    id: 'flask',
    subject: 'chemistry',
    category: 'glassware',
    nameKey: 'items.flask',
    icon: 'flask',
    size: { width: 70, height: 90 },
    defaultProps: { capacity: 500, contents: 'none', volume: 0 },
    propertySchema: [
      { key: 'capacity', label: 'Capacity', type: 'number', unit: 'ml', min: 50, max: 2000, step: 50 },
      { key: 'contents', label: 'Contents', type: 'select', options: CHEMICAL_OPTIONS },
      { key: 'volume', label: 'Volume', type: 'number', unit: 'ml', min: 0, max: 2000, step: 10 },
    ],
  },
  {
    id: 'bunsen-burner',
    subject: 'chemistry',
    category: 'equipment',
    nameKey: 'items.bunsenBurner',
    icon: 'burner',
    size: { width: 60, height: 70 },
    defaultProps: { flame: false, temperature: 20 },
    propertySchema: [
      { key: 'flame', label: 'Flame on', type: 'boolean' },
      { key: 'temperature', label: 'Temperature', type: 'number', unit: 'C', min: 20, max: 600, step: 10 },
    ],
  },
  {
    id: 'pipette',
    subject: 'chemistry',
    category: 'equipment',
    nameKey: 'items.pipette',
    icon: 'pipette',
    size: { width: 30, height: 80 },
    defaultProps: { volume: 10, contents: 'none' },
    propertySchema: [
      { key: 'volume', label: 'Volume', type: 'number', unit: 'ml', min: 0.1, max: 100, step: 0.1 },
      { key: 'contents', label: 'Contents', type: 'select', options: CHEMICAL_OPTIONS },
    ],
  },
  {
    id: 'balance',
    subject: 'chemistry',
    category: 'equipment',
    nameKey: 'items.balance',
    icon: 'balance',
    size: { width: 90, height: 60 },
    defaultProps: { reading: 0, tared: false },
    propertySchema: [
      { key: 'reading', label: 'Reading', type: 'number', unit: 'g', min: 0, max: 5000, step: 0.1 },
      { key: 'tared', label: 'Tared', type: 'boolean' },
    ],
  },

  // ------------------------------------------------------------------ biology
  {
    id: 'microscope',
    subject: 'biology',
    category: 'optics',
    nameKey: 'items.microscope',
    icon: 'microscope',
    size: { width: 90, height: 100 },
    defaultProps: { magnification: '400x', light: true },
    propertySchema: [
      {
        key: 'magnification',
        label: 'Objective',
        type: 'select',
        options: ['40x', '100x', '400x', '1000x'],
      },
      { key: 'light', label: 'Illumination', type: 'boolean' },
    ],
  },
  {
    id: 'petri-dish',
    subject: 'biology',
    category: 'culture',
    nameKey: 'items.petriDish',
    icon: 'petri',
    size: { width: 80, height: 45 },
    defaultProps: { sample: 'none', incubated: false, temperature: 25 },
    propertySchema: [
      { key: 'sample', label: 'Sample', type: 'text' },
      { key: 'incubated', label: 'Incubated', type: 'boolean' },
      { key: 'temperature', label: 'Temperature', type: 'number', unit: 'C', min: 4, max: 45, step: 1 },
    ],
  },
  {
    id: 'glass-slide',
    subject: 'biology',
    category: 'microscopy',
    nameKey: 'items.glassSlide',
    icon: 'slide',
    size: { width: 80, height: 30 },
    defaultProps: { specimen: 'none', stain: 'none' },
    propertySchema: [
      { key: 'specimen', label: 'Specimen', type: 'text' },
      {
        key: 'stain',
        label: 'Stain',
        type: 'select',
        options: ['none', 'iodine', 'methylene-blue', 'eosin'],
      },
    ],
  },
  {
    id: 'leaf',
    subject: 'biology',
    category: 'specimen',
    nameKey: 'items.leaf',
    icon: 'leaf',
    size: { width: 70, height: 50 },
    defaultProps: { species: 'bean', colour: 'green' },
    propertySchema: [
      { key: 'species', label: 'Species', type: 'text' },
      { key: 'colour', label: 'Colour', type: 'select', options: ['green', 'yellow', 'brown'] },
    ],
  },

  // ------------------------------------------------------------------ physics
  {
    id: 'pendulum',
    subject: 'physics',
    category: 'mechanics',
    nameKey: 'items.pendulum',
    icon: 'pendulum',
    size: { width: 90, height: 120 },
    defaultProps: { length: 1, gravity: 9.81, mass: 0.5 },
    propertySchema: [
      { key: 'length', label: 'Length', type: 'number', unit: 'm', min: 0.1, max: 5, step: 0.1 },
      { key: 'gravity', label: 'Gravity', type: 'number', unit: 'm/s2', min: 1, max: 25, step: 0.01 },
      { key: 'mass', label: 'Mass', type: 'number', unit: 'kg', min: 0.1, max: 10, step: 0.1 },
    ],
  },
  {
    id: 'spring',
    subject: 'physics',
    category: 'mechanics',
    nameKey: 'items.spring',
    icon: 'spring',
    size: { width: 60, height: 100 },
    defaultProps: { constant: 20, mass: 0.5 },
    propertySchema: [
      { key: 'constant', label: 'Spring constant', type: 'number', unit: 'N/m', min: 1, max: 500, step: 1 },
      { key: 'mass', label: 'Mass', type: 'number', unit: 'kg', min: 0.1, max: 10, step: 0.1 },
    ],
  },
  {
    id: 'ball',
    subject: 'physics',
    category: 'mechanics',
    nameKey: 'items.ball',
    icon: 'ball',
    size: { width: 45, height: 45 },
    defaultProps: { mass: 1, force: 10, friction: 0.1 },
    propertySchema: [
      { key: 'mass', label: 'Mass', type: 'number', unit: 'kg', min: 0.1, max: 100, step: 0.1 },
      { key: 'force', label: 'Applied force', type: 'number', unit: 'N', min: 0, max: 1000, step: 1 },
      { key: 'friction', label: 'Friction', type: 'number', min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    id: 'battery',
    subject: 'physics',
    category: 'electricity',
    nameKey: 'items.battery',
    icon: 'battery',
    size: { width: 60, height: 40 },
    defaultProps: { voltage: 9 },
    propertySchema: [
      { key: 'voltage', label: 'Voltage', type: 'number', unit: 'V', min: 0, max: 240, step: 0.5 },
    ],
  },
  {
    id: 'resistor',
    subject: 'physics',
    category: 'electricity',
    nameKey: 'items.resistor',
    icon: 'resistor',
    size: { width: 70, height: 30 },
    defaultProps: { resistance: 100 },
    propertySchema: [
      { key: 'resistance', label: 'Resistance', type: 'number', unit: 'ohm', min: 1, max: 100000, step: 1 },
    ],
  },
  {
    id: 'lens',
    subject: 'physics',
    category: 'optics',
    nameKey: 'items.lens',
    icon: 'lens',
    size: { width: 50, height: 90 },
    defaultProps: { focalLength: 20, objectDistance: 50 },
    propertySchema: [
      { key: 'focalLength', label: 'Focal length', type: 'number', unit: 'cm', min: 1, max: 100, step: 1 },
      { key: 'objectDistance', label: 'Object distance', type: 'number', unit: 'cm', min: 1, max: 500, step: 1 },
    ],
  },
]

export function itemsForSubject(subject: string): ItemType[] {
  return itemTypes.filter((item) => item.subject === subject)
}
