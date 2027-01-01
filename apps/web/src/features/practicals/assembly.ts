export const ASSEMBLY = [
  'mantle',
  'flask',
  'chips',
  'column',
  'head',
  'thermometer',
  'condenser',
  'waterIn',
  'waterOut',
  'adapter',
  'receiver',
] as const

export type Piece = (typeof ASSEMBLY)[number]

export function pieceErrorKey(piece: Piece): string {
  switch (piece) {
    case 'flask':
      return 'mantleFirst'
    case 'column':
      return 'columnNeedsFlask'
    case 'thermometer':
      return 'thermometerNeedsHead'
    case 'condenser':
      return 'condenserNeedsHead'
    case 'waterOut':
      return 'waterInFirst'
    case 'receiver':
      return 'adapterFirst'
    default:
      return 'bottomUp'
  }
}
