export type ElementFamily =
  | 'alkali'
  | 'alkalineEarth'
  | 'transition'
  | 'postTransition'
  | 'metalloid'
  | 'reactiveNonmetal'
  | 'halogen'
  | 'nobleGas'
  | 'lanthanide'
  | 'actinide'

export interface PeriodicElement {
  number: number
  symbol: string
  name: string
  group: number
  period: number
  family: ElementFamily
}

export const ELEMENT_NAMES = `
H|Hydrogen He|Helium Li|Lithium Be|Beryllium B|Boron C|Carbon N|Nitrogen O|Oxygen F|Fluorine Ne|Neon
Na|Sodium Mg|Magnesium Al|Aluminium Si|Silicon P|Phosphorus S|Sulfur Cl|Chlorine Ar|Argon
K|Potassium Ca|Calcium Sc|Scandium Ti|Titanium V|Vanadium Cr|Chromium Mn|Manganese Fe|Iron Co|Cobalt Ni|Nickel Cu|Copper Zn|Zinc Ga|Gallium Ge|Germanium As|Arsenic Se|Selenium Br|Bromine Kr|Krypton
Rb|Rubidium Sr|Strontium Y|Yttrium Zr|Zirconium Nb|Niobium Mo|Molybdenum Tc|Technetium Ru|Ruthenium Rh|Rhodium Pd|Palladium Ag|Silver Cd|Cadmium In|Indium Sn|Tin Sb|Antimony Te|Tellurium I|Iodine Xe|Xenon
Cs|Caesium Ba|Barium La|Lanthanum Ce|Cerium Pr|Praseodymium Nd|Neodymium Pm|Promethium Sm|Samarium Eu|Europium Gd|Gadolinium Tb|Terbium Dy|Dysprosium Ho|Holmium Er|Erbium Tm|Thulium Yb|Ytterbium Lu|Lutetium Hf|Hafnium Ta|Tantalum W|Tungsten Re|Rhenium Os|Osmium Ir|Iridium Pt|Platinum Au|Gold Hg|Mercury Tl|Thallium Pb|Lead Bi|Bismuth Po|Polonium At|Astatine Rn|Radon
Fr|Francium Ra|Radium Ac|Actinium Th|Thorium Pa|Protactinium U|Uranium Np|Neptunium Pu|Plutonium Am|Americium Cm|Curium Bk|Berkelium Cf|Californium Es|Einsteinium Fm|Fermium Md|Mendelevium No|Nobelium Lr|Lawrencium Rf|Rutherfordium Db|Dubnium Sg|Seaborgium Bh|Bohrium Hs|Hassium Mt|Meitnerium Ds|Darmstadtium Rg|Roentgenium Cn|Copernicium Nh|Nihonium Fl|Flerovium Mc|Moscovium Lv|Livermorium Ts|Tennessine Og|Oganesson
`.trim().split(/\s+/)

export const PERIOD_ROWS = [
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
  [3, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 6, 7, 8, 9, 10],
  [11, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 13, 14, 15, 16, 17, 18],
  Array.from({ length: 18 }, (_, index) => index + 19),
  Array.from({ length: 18 }, (_, index) => index + 37),
  [55, 56, 57, ...Array.from({ length: 15 }, (_, index) => index + 72)],
  [87, 88, 89, ...Array.from({ length: 15 }, (_, index) => index + 104)],
]

export const FAMILY_HEX_COLORS: Record<ElementFamily, { bg: string; text: string; border: string }> = {
  alkali: { bg: '#ffe4e6', text: '#881337', border: '#fda4af' },
  alkalineEarth: { bg: '#ffedd5', text: '#7c2d12', border: '#fdba74' },
  transition: { bg: '#fef3c7', text: '#451a03', border: '#fcd34d' },
  postTransition: { bg: '#f1f5f9', text: '#1e293b', border: '#cbd5e1' },
  metalloid: { bg: '#d1fae5', text: '#064e3b', border: '#6ee7b7' },
  reactiveNonmetal: { bg: '#ecfccb', text: '#365314', border: '#bef264' },
  halogen: { bg: '#ccfbf1', text: '#134e4a', border: '#5eead4' },
  nobleGas: { bg: '#e0f2fe', text: '#0c4a6e', border: '#7dd3fc' },
  lanthanide: { bg: '#ede9fe', text: '#4c1d95', border: '#c4b5fd' },
  actinide: { bg: '#fae8ff', text: '#701a75', border: '#f0abfc' },
}

export function familyFor(number: number): ElementFamily {
  if ([3, 11, 19, 37, 55, 87].includes(number)) return 'alkali'
  if ([4, 12, 20, 38, 56, 88].includes(number)) return 'alkalineEarth'
  if (number >= 57 && number <= 71) return 'lanthanide'
  if (number >= 89 && number <= 103) return 'actinide'
  if ([2, 10, 18, 36, 54, 86, 118].includes(number)) return 'nobleGas'
  if ([9, 17, 35, 53, 85, 117].includes(number)) return 'halogen'
  if ([1, 6, 7, 8, 15, 16, 34].includes(number)) return 'reactiveNonmetal'
  if ([5, 14, 32, 33, 51, 52].includes(number)) return 'metalloid'
  if ([13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116].includes(number)) {
    return 'postTransition'
  }
  return 'transition'
}

const elementPositions = new Map<number, { group: number; period: number }>()

PERIOD_ROWS.forEach((row, periodIndex) => {
  row.forEach((number, groupIndex) => {
    if (number > 0) elementPositions.set(number, { group: groupIndex + 1, period: periodIndex + 1 })
  })
})

Array.from({ length: 14 }, (_, index) => index + 58).forEach((number, index) => {
  elementPositions.set(number, { group: index + 4, period: 8 })
})
Array.from({ length: 14 }, (_, index) => index + 90).forEach((number, index) => {
  elementPositions.set(number, { group: index + 4, period: 9 })
})

export const PERIODIC_ELEMENTS: PeriodicElement[] = ELEMENT_NAMES.map((entry, index) => {
  const [symbol, name] = entry.split('|')
  const number = index + 1
  const position = elementPositions.get(number)
  if (!symbol || !name || !position) {
    throw new Error(`Missing periodic table data for element ${number}`)
  }
  return { number, symbol, name, ...position, family: familyFor(number) }
})

export const FAMILIES: ElementFamily[] = [
  'alkali',
  'alkalineEarth',
  'transition',
  'postTransition',
  'metalloid',
  'reactiveNonmetal',
  'halogen',
  'nobleGas',
  'lanthanide',
  'actinide',
]
