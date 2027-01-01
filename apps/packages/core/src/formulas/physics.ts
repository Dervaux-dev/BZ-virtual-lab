export interface UniformAccelerationResult {
  finalVelocity: number
  displacement: number
}

export interface ShmState {
  displacement: number
  velocity: number
  acceleration: number
}

export interface LensOrMirrorResult {
  imageDistance: number
  magnification: number
}

export function calculateDensity(mass: number, volume: number): number {
  return mass / volume
}

export function calculatePressure(force: number, area: number): number {
  return force / area
}

export function calculateLiquidPressure(density: number, depth: number, gravity = 9.81): number {
  return density * gravity * depth
}

export function calculateSpeed(distance: number, time: number): number {
  return distance / time
}

export function calculateAverageSpeed(totalDistance: number, totalTime: number): number {
  return totalDistance / totalTime
}

export function calculateUniformAcceleration(
  initialVelocity: number,
  acceleration: number,
  time: number,
): UniformAccelerationResult {
  return {
    finalVelocity: initialVelocity + acceleration * time,
    displacement: initialVelocity * time + 0.5 * acceleration * time * time,
  }
}

export function calculateVelocityAfterDistance(
  initialVelocity: number,
  acceleration: number,
  displacement: number,
): number {
  const squared = initialVelocity * initialVelocity + 2 * acceleration * displacement
  return squared < 0 ? Number.NaN : Math.sqrt(squared)
}

export function calculateStoppingDistance(initialVelocity: number, deceleration: number): number {
  return (initialVelocity * initialVelocity) / (2 * deceleration)
}

export function calculateWeight(mass: number, gravity = 9.81): number {
  return mass * gravity
}

export function calculateFrictionForce(coefficient: number, normalForce: number): number {
  return coefficient * normalForce
}

export function calculateNetForce(appliedForce: number, frictionForce: number): number {
  return appliedForce - frictionForce
}

export function calculateMoment(force: number, perpendicularDistance: number): number {
  return force * perpendicularDistance
}

export function calculateWork(force: number, distance: number, angleDegrees = 0): number {
  return force * distance * Math.cos((angleDegrees * Math.PI) / 180)
}

export function calculatePower(work: number, time: number): number {
  return work / time
}

export function calculatePowerFromForce(force: number, velocity: number): number {
  return force * velocity
}

export function calculateKineticEnergy(mass: number, velocity: number): number {
  return 0.5 * mass * velocity * velocity
}

export function calculatePotentialEnergy(mass: number, height: number, gravity = 9.81): number {
  return mass * gravity * height
}

export function calculateMechanicalAdvantage(load: number, effort: number): number {
  return load / effort
}

export function calculateVelocityRatio(effortDistance: number, loadDistance: number): number {
  return effortDistance / loadDistance
}

export function calculateMachineEfficiency(load: number, effort: number, velocityRatio: number): number {
  return (load / (effort * velocityRatio)) * 100
}

export function calculateSeriesResistance(resistances: number[]): number {
  return resistances.reduce((total, resistance) => total + resistance, 0)
}

export function calculateParallelResistance(resistances: number[]): number {
  if (resistances.length === 0) return 0
  const reciprocal = resistances.reduce(
    (total, resistance) => total + (resistance === 0 ? Number.POSITIVE_INFINITY : 1 / resistance),
    0,
  )
  if (reciprocal === 0) return Number.POSITIVE_INFINITY
  return 1 / reciprocal
}

export function calculateElectricalEnergy(power: number, time: number): number {
  return power * time
}

export function calculateEnergyCost(
  powerKilowatts: number,
  hours: number,
  tariffPerKilowattHour: number,
): number {
  return powerKilowatts * hours * tariffPerKilowattHour
}

export function calculateCharge(current: number, time: number): number {
  return current * time
}

export function calculateHeatEnergy(mass: number, specificHeatCapacity: number, temperatureChange: number): number {
  return mass * specificHeatCapacity * temperatureChange
}

export function calculateLatentHeat(mass: number, specificLatentHeat: number): number {
  return mass * specificLatentHeat
}

export function calculateIdealGasPressure(
  moles: number,
  temperatureKelvin: number,
  volumeCubicMetres: number,
  gasConstant = 8.314,
): number {
  return (moles * gasConstant * temperatureKelvin) / volumeCubicMetres
}

export function calculateCombinedGasLaw(
  initialPressure: number,
  initialVolume: number,
  initialTemperature: number,
  finalPressure: number,
  finalVolume: number,
): number {
  return (finalPressure * finalVolume * initialTemperature) / (initialPressure * initialVolume)
}

export function calculateWaveSpeed(frequency: number, wavelength: number): number {
  return frequency * wavelength
}

export function calculateWaveFrequency(speed: number, wavelength: number): number {
  return speed / wavelength
}

export function calculateRefractiveIndex(angleOfIncidenceDegrees: number, angleOfRefractionDegrees: number): number {
  return (
    Math.sin((angleOfIncidenceDegrees * Math.PI) / 180) /
    Math.sin((angleOfRefractionDegrees * Math.PI) / 180)
  )
}

export function calculateCriticalAngle(refractiveIndex: number): number {
  return (Math.asin(1 / refractiveIndex) * 180) / Math.PI
}

export function calculateMirrorFormula(objectDistance: number, focalLength: number): LensOrMirrorResult | null {
  const denominator = 1 / focalLength - 1 / objectDistance
  if (Math.abs(denominator) < 1e-9) return null
  const imageDistance = 1 / denominator
  return { imageDistance, magnification: -imageDistance / objectDistance }
}

export function calculateApparentDepth(realDepth: number, refractiveIndex: number): number {
  return realDepth / refractiveIndex
}

export function calculateRealDepth(apparentDepth: number, refractiveIndex: number): number {
  return apparentDepth * refractiveIndex
}

export function calculateAngularFrequency(frequency: number): number {
  return 2 * Math.PI * frequency
}

export function calculateShmState(
  amplitude: number,
  angularFrequency: number,
  time: number,
  phase = 0,
): ShmState {
  const angle = angularFrequency * time + phase
  return {
    displacement: amplitude * Math.cos(angle),
    velocity: -amplitude * angularFrequency * Math.sin(angle),
    acceleration: -amplitude * angularFrequency * angularFrequency * Math.cos(angle),
  }
}

export function calculateShmDisplacement(
  amplitude: number,
  angularFrequency: number,
  time: number,
  phase = 0,
): number {
  return amplitude * Math.cos(angularFrequency * time + phase)
}

export function calculateShmVelocity(
  amplitude: number,
  angularFrequency: number,
  time: number,
  phase = 0,
): number {
  return -amplitude * angularFrequency * Math.sin(angularFrequency * time + phase)
}

export function calculateShmAcceleration(
  amplitude: number,
  angularFrequency: number,
  time: number,
  phase = 0,
): number {
  return -amplitude * angularFrequency * angularFrequency * Math.cos(angularFrequency * time + phase)
}

export function calculateBeatFrequency(firstFrequency: number, secondFrequency: number): number {
  return Math.abs(firstFrequency - secondFrequency)
}

export function calculateCapacitanceCharge(capacitance: number, voltage: number): number {
  return capacitance * voltage
}

export function calculateCapacitorEnergy(capacitance: number, voltage: number): number {
  return 0.5 * capacitance * voltage * voltage
}

export function calculateTransformerSecondaryVoltage(
  primaryVoltage: number,
  primaryTurns: number,
  secondaryTurns: number,
): number {
  return (primaryVoltage * secondaryTurns) / primaryTurns
}

export function calculateTransformerSecondaryCurrent(
  primaryVoltage: number,
  secondaryVoltage: number,
  primaryCurrent: number,
): number {
  return (primaryVoltage * primaryCurrent) / secondaryVoltage
}

export function calculateDecayConstant(halfLife: number): number {
  return Math.LN2 / halfLife
}

export function calculateRemainingQuantity(
  initialQuantity: number,
  halfLife: number,
  elapsedTime: number,
): number {
  return initialQuantity * Math.pow(0.5, elapsedTime / halfLife)
}

export function calculateGravitationalPotentialEnergy(
  mass: number,
  height: number,
  gravity = 9.81,
): number {
  return mass * gravity * height
}

export function calculateOrbitalSpeed(
  centralMass: number,
  orbitalRadius: number,
  gravitationalConstant = 6.674e-11,
): number {
  return Math.sqrt((gravitationalConstant * centralMass) / orbitalRadius)
}
