export type Subject = 'chemistry' | 'biology' | 'physics'

export type UserRole = 'student' | 'teacher' | 'admin'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  subjects: Subject[]
  schoolName?: string
  createdAt: string
}

export interface StoredUser extends User {
  passwordHash: string
}

export interface AuthResponse {
  user: User
  token: string
}

export type PropertyFieldType = 'text' | 'number' | 'select' | 'boolean'

export interface PropertyField {
  key: string
  label: string
  type: PropertyFieldType
  unit?: string
  min?: number
  max?: number
  step?: number
  options?: string[]
}

export interface ItemType {
  id: string
  subject: Subject
  category: string
  nameKey: string
  icon: string
  size: { width: number; height: number }
  defaultProps: Record<string, unknown>
  propertySchema: PropertyField[]
}

export interface SubjectInfo {
  id: Subject
  nameKey: string
  descriptionKey: string
  color: string
}

export interface Item {
  id: string
  typeId: string
  label: string
  position: { x: number; y: number }
  rotation: number
  props: Record<string, unknown>
}

export type ReagentPhase = 'liquid' | 'solid'

export interface ReagentAddition {
  reagent: string
  amount: number
  phase: ReagentPhase
}

export interface ConnectionEndpoint {
  itemId: string
  portId: string
}

export interface Connection {
  id: string
  from: ConnectionEndpoint
  to: ConnectionEndpoint
  kind: string
}

export interface Experiment {
  id: string
  ownerId: string
  name: string
  subject: Subject
  items: Item[]
  connections: Connection[]
  createdAt: string
  updatedAt: string
}

export interface RunReading {
  label: string
  value: string
  unit?: string
}

export interface RunLogEntry {
  at: string
  level: 'info' | 'warn' | 'error'
  message: string
}

export interface RunChart {
  title: string
  type: 'bar' | 'line'
  labels: string[]
  series: Array<{ label: string; data: number[] }>
}

export interface RunResult {
  experimentId: string
  subject: Subject
  status: 'completed' | 'failed'
  startedAt: string
  finishedAt: string
  readings: RunReading[]
  log: RunLogEntry[]
  charts: RunChart[]
}

export interface SimulationEngine {
  supports(subject: Subject): boolean
  run(experiment: Experiment, types: Record<string, ItemType>): RunResult
}
