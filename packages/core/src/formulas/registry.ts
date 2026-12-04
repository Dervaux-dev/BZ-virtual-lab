import type { Subject } from '../types'
import {
  calculateApparentDepth,
  calculateAverageSpeed,
  calculateBeatFrequency,
  calculateCapacitanceCharge,
  calculateCapacitorEnergy,
  calculateCharge,
  calculateCombinedGasLaw,
  calculateCriticalAngle,
  calculateDecayConstant,
  calculateDensity,
  calculateElectricalEnergy,
  calculateEnergyCost,
  calculateFrictionForce,
  calculateHeatEnergy,
  calculateIdealGasPressure,
  calculateKineticEnergy,
  calculateLatentHeat,
  calculateLiquidPressure,
  calculateMachineEfficiency,
  calculateMechanicalAdvantage,
  calculateMirrorFormula,
  calculateMoment,
  calculateNetForce,
  calculateParallelResistance,
  calculatePotentialEnergy,
  calculatePower,
  calculatePowerFromForce,
  calculatePressure,
  calculateRealDepth,
  calculateRefractiveIndex,
  calculateRemainingQuantity,
  calculateSeriesResistance,
  calculateSpeed,
  calculateTransformerSecondaryCurrent,
  calculateTransformerSecondaryVoltage,
  calculateUniformAcceleration,
  calculateVelocityAfterDistance,
  calculateVelocityRatio,
  calculateWaveFrequency,
  calculateWaveSpeed,
  calculateWeight,
  calculateWork,
} from './physics'
import {
  calculateAcidConcentrationFromTitration,
  calculateBondEnergyChange,
  calculateConcentration,
  calculateDegreeOfUnsaturation,
  calculateDilution,
  calculateEnthalpyChange,
  calculateFaradayMass,
  calculateGasMoles,
  calculateHydrogenIonConcentration,
  calculateMassConcentration,
  calculateMassFromMoles,
  calculateMolarGasVolume,
  calculateMoleRatioRatio,
  calculateMolesFromConcentration,
  calculateMolesFromMass,
  calculateMolecularFormulaFactor,
  calculatePercentageComposition,
  calculatePercentagePurity,
  calculatePercentageYield,
  calculatePh,
  calculatePhFromPoh,
  calculatePoh,
  calculateReactionRate,
  calculateRelativeAtomicMass,
  calculateStrongAcidPh,
  calculateStrongBasePh,
  calculateTitrationConcentration,
} from './chemistry'
import {
  calculateActualSize,
  calculateDihybridPhenotypeRatio,
  calculateDnaBaseComposition,
  calculateGrowthRate,
  calculateHardyWeinberg,
  calculateHardyWeinbergFromRecessive,
  calculateImageSize,
  calculateMagnification,
  calculateMicroscopeMagnification,
  calculateMitoticIndex,
  calculateNetPrimaryProductivity,
  calculateOsmoticPressure,
  calculatePopulationDensity,
  calculatePopulationEstimate,
  calculatePopulationGrowthRate,
  calculateRespiratoryQuotient,
  calculateSolutePotential,
  calculateWaterPotential,
} from './biology'

export interface FormulaInput {
  key: string
  label: string
  unit?: string
}

export interface FormulaOutput {
  key: string
  label: string
  unit?: string
}

export interface FormulaDefinition {
  id: string
  subject: Subject
  name: string
  inputs: FormulaInput[]
  outputs: FormulaOutput[]
  calculate: (inputs: Record<string, number>) => Record<string, number>
}

function input(inputs: Record<string, number>, key: string): number {
  return inputs[key]
}

export const FORMULA_DEFINITIONS: FormulaDefinition[] = [
  {
    id: 'physics-density',
    subject: 'physics',
    name: 'Density',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'kg' },
      { key: 'volume', label: 'Volume', unit: 'm3' },
    ],
    outputs: [{ key: 'density', label: 'Density', unit: 'kg/m3' }],
    calculate: (values) => ({ density: calculateDensity(input(values, 'mass'), input(values, 'volume')) }),
  },
  {
    id: 'physics-pressure',
    subject: 'physics',
    name: 'Pressure',
    inputs: [
      { key: 'force', label: 'Force', unit: 'N' },
      { key: 'area', label: 'Area', unit: 'm2' },
    ],
    outputs: [{ key: 'pressure', label: 'Pressure', unit: 'Pa' }],
    calculate: (values) => ({ pressure: calculatePressure(input(values, 'force'), input(values, 'area')) }),
  },
  {
    id: 'physics-liquid-pressure',
    subject: 'physics',
    name: 'Pressure in a liquid',
    inputs: [
      { key: 'density', label: 'Density', unit: 'kg/m3' },
      { key: 'depth', label: 'Depth', unit: 'm' },
      { key: 'gravity', label: 'Gravity', unit: 'm/s2' },
    ],
    outputs: [{ key: 'pressure', label: 'Pressure', unit: 'Pa' }],
    calculate: (values) => ({
      pressure: calculateLiquidPressure(input(values, 'density'), input(values, 'depth'), input(values, 'gravity')),
    }),
  },
  {
    id: 'physics-speed',
    subject: 'physics',
    name: 'Speed',
    inputs: [
      { key: 'distance', label: 'Distance', unit: 'm' },
      { key: 'time', label: 'Time', unit: 's' },
    ],
    outputs: [{ key: 'speed', label: 'Speed', unit: 'm/s' }],
    calculate: (values) => ({ speed: calculateSpeed(input(values, 'distance'), input(values, 'time')) }),
  },
  {
    id: 'physics-average-speed',
    subject: 'physics',
    name: 'Average speed',
    inputs: [
      { key: 'distance', label: 'Total distance', unit: 'm' },
      { key: 'time', label: 'Total time', unit: 's' },
    ],
    outputs: [{ key: 'speed', label: 'Average speed', unit: 'm/s' }],
    calculate: (values) => ({ speed: calculateAverageSpeed(input(values, 'distance'), input(values, 'time')) }),
  },
  {
    id: 'physics-uniform-acceleration',
    subject: 'physics',
    name: 'Uniform acceleration',
    inputs: [
      { key: 'initialVelocity', label: 'Initial velocity', unit: 'm/s' },
      { key: 'acceleration', label: 'Acceleration', unit: 'm/s2' },
      { key: 'time', label: 'Time', unit: 's' },
    ],
    outputs: [
      { key: 'finalVelocity', label: 'Final velocity', unit: 'm/s' },
      { key: 'displacement', label: 'Displacement', unit: 'm' },
    ],
    calculate: (values) => {
      const motion = calculateUniformAcceleration(
        input(values, 'initialVelocity'),
        input(values, 'acceleration'),
        input(values, 'time'),
      )
      return { finalVelocity: motion.finalVelocity, displacement: motion.displacement }
    },
  },
  {
    id: 'physics-velocity-after-distance',
    subject: 'physics',
    name: 'Velocity after distance',
    inputs: [
      { key: 'initialVelocity', label: 'Initial velocity', unit: 'm/s' },
      { key: 'acceleration', label: 'Acceleration', unit: 'm/s2' },
      { key: 'displacement', label: 'Displacement', unit: 'm' },
    ],
    outputs: [{ key: 'finalVelocity', label: 'Final velocity', unit: 'm/s' }],
    calculate: (values) => ({
      finalVelocity: calculateVelocityAfterDistance(
        input(values, 'initialVelocity'),
        input(values, 'acceleration'),
        input(values, 'displacement'),
      ),
    }),
  },
  {
    id: 'physics-weight',
    subject: 'physics',
    name: 'Weight',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'kg' },
      { key: 'gravity', label: 'Gravity', unit: 'm/s2' },
    ],
    outputs: [{ key: 'weight', label: 'Weight', unit: 'N' }],
    calculate: (values) => ({ weight: calculateWeight(input(values, 'mass'), input(values, 'gravity')) }),
  },
  {
    id: 'physics-friction-force',
    subject: 'physics',
    name: 'Friction force',
    inputs: [
      { key: 'coefficient', label: 'Coefficient', unit: '' },
      { key: 'normalForce', label: 'Normal force', unit: 'N' },
    ],
    outputs: [{ key: 'friction', label: 'Friction force', unit: 'N' }],
    calculate: (values) => ({
      friction: calculateFrictionForce(input(values, 'coefficient'), input(values, 'normalForce')),
    }),
  },
  {
    id: 'physics-net-force',
    subject: 'physics',
    name: 'Net force',
    inputs: [
      { key: 'appliedForce', label: 'Applied force', unit: 'N' },
      { key: 'frictionForce', label: 'Friction force', unit: 'N' },
    ],
    outputs: [{ key: 'netForce', label: 'Net force', unit: 'N' }],
    calculate: (values) => ({
      netForce: calculateNetForce(input(values, 'appliedForce'), input(values, 'frictionForce')),
    }),
  },
  {
    id: 'physics-moment',
    subject: 'physics',
    name: 'Moment of a force',
    inputs: [
      { key: 'force', label: 'Force', unit: 'N' },
      { key: 'distance', label: 'Perpendicular distance', unit: 'm' },
    ],
    outputs: [{ key: 'moment', label: 'Moment', unit: 'Nm' }],
    calculate: (values) => ({ moment: calculateMoment(input(values, 'force'), input(values, 'distance')) }),
  },
  {
    id: 'physics-work',
    subject: 'physics',
    name: 'Work done',
    inputs: [
      { key: 'force', label: 'Force', unit: 'N' },
      { key: 'distance', label: 'Distance', unit: 'm' },
      { key: 'angle', label: 'Angle', unit: 'degrees' },
    ],
    outputs: [{ key: 'work', label: 'Work', unit: 'J' }],
    calculate: (values) => ({
      work: calculateWork(input(values, 'force'), input(values, 'distance'), input(values, 'angle')),
    }),
  },
  {
    id: 'physics-power',
    subject: 'physics',
    name: 'Power',
    inputs: [
      { key: 'work', label: 'Work', unit: 'J' },
      { key: 'time', label: 'Time', unit: 's' },
    ],
    outputs: [{ key: 'power', label: 'Power', unit: 'W' }],
    calculate: (values) => ({ power: calculatePower(input(values, 'work'), input(values, 'time')) }),
  },
  {
    id: 'physics-power-force',
    subject: 'physics',
    name: 'Power from force and velocity',
    inputs: [
      { key: 'force', label: 'Force', unit: 'N' },
      { key: 'velocity', label: 'Velocity', unit: 'm/s' },
    ],
    outputs: [{ key: 'power', label: 'Power', unit: 'W' }],
    calculate: (values) => ({
      power: calculatePowerFromForce(input(values, 'force'), input(values, 'velocity')),
    }),
  },
  {
    id: 'physics-kinetic-energy',
    subject: 'physics',
    name: 'Kinetic energy',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'kg' },
      { key: 'velocity', label: 'Velocity', unit: 'm/s' },
    ],
    outputs: [{ key: 'energy', label: 'Kinetic energy', unit: 'J' }],
    calculate: (values) => ({
      energy: calculateKineticEnergy(input(values, 'mass'), input(values, 'velocity')),
    }),
  },
  {
    id: 'physics-potential-energy',
    subject: 'physics',
    name: 'Potential energy',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'kg' },
      { key: 'height', label: 'Height', unit: 'm' },
      { key: 'gravity', label: 'Gravity', unit: 'm/s2' },
    ],
    outputs: [{ key: 'energy', label: 'Potential energy', unit: 'J' }],
    calculate: (values) => ({
      energy: calculatePotentialEnergy(input(values, 'mass'), input(values, 'height'), input(values, 'gravity')),
    }),
  },
  {
    id: 'physics-mechanical-advantage',
    subject: 'physics',
    name: 'Mechanical advantage',
    inputs: [
      { key: 'load', label: 'Load', unit: 'N' },
      { key: 'effort', label: 'Effort', unit: 'N' },
    ],
    outputs: [{ key: 'mechanicalAdvantage', label: 'Mechanical advantage', unit: '' }],
    calculate: (values) => ({
      mechanicalAdvantage: calculateMechanicalAdvantage(input(values, 'load'), input(values, 'effort')),
    }),
  },
  {
    id: 'physics-velocity-ratio',
    subject: 'physics',
    name: 'Velocity ratio',
    inputs: [
      { key: 'effortDistance', label: 'Effort distance', unit: 'm' },
      { key: 'loadDistance', label: 'Load distance', unit: 'm' },
    ],
    outputs: [{ key: 'velocityRatio', label: 'Velocity ratio', unit: '' }],
    calculate: (values) => ({
      velocityRatio: calculateVelocityRatio(input(values, 'effortDistance'), input(values, 'loadDistance')),
    }),
  },
  {
    id: 'physics-efficiency',
    subject: 'physics',
    name: 'Machine efficiency',
    inputs: [
      { key: 'load', label: 'Load', unit: 'N' },
      { key: 'effort', label: 'Effort', unit: 'N' },
      { key: 'velocityRatio', label: 'Velocity ratio', unit: '' },
    ],
    outputs: [{ key: 'efficiency', label: 'Efficiency', unit: '%' }],
    calculate: (values) => ({
      efficiency: calculateMachineEfficiency(
        input(values, 'load'),
        input(values, 'effort'),
        input(values, 'velocityRatio'),
      ),
    }),
  },
  {
    id: 'physics-series-resistance',
    subject: 'physics',
    name: 'Series resistance',
    inputs: [
      { key: 'first', label: 'First resistance', unit: 'ohm' },
      { key: 'second', label: 'Second resistance', unit: 'ohm' },
    ],
    outputs: [{ key: 'resistance', label: 'Total resistance', unit: 'ohm' }],
    calculate: (values) => ({
      resistance: calculateSeriesResistance([input(values, 'first'), input(values, 'second')]),
    }),
  },
  {
    id: 'physics-parallel-resistance',
    subject: 'physics',
    name: 'Parallel resistance',
    inputs: [
      { key: 'first', label: 'First resistance', unit: 'ohm' },
      { key: 'second', label: 'Second resistance', unit: 'ohm' },
    ],
    outputs: [{ key: 'resistance', label: 'Total resistance', unit: 'ohm' }],
    calculate: (values) => ({
      resistance: calculateParallelResistance([input(values, 'first'), input(values, 'second')]),
    }),
  },
  {
    id: 'physics-electrical-energy',
    subject: 'physics',
    name: 'Electrical energy',
    inputs: [
      { key: 'power', label: 'Power', unit: 'W' },
      { key: 'time', label: 'Time', unit: 's' },
    ],
    outputs: [{ key: 'energy', label: 'Energy', unit: 'J' }],
    calculate: (values) => ({ energy: calculateElectricalEnergy(input(values, 'power'), input(values, 'time')) }),
  },
  {
    id: 'physics-energy-cost',
    subject: 'physics',
    name: 'Electrical energy cost',
    inputs: [
      { key: 'power', label: 'Power', unit: 'kW' },
      { key: 'hours', label: 'Time', unit: 'h' },
      { key: 'tariff', label: 'Tariff', unit: 'per kWh' },
    ],
    outputs: [{ key: 'cost', label: 'Cost', unit: '' }],
    calculate: (values) => ({
      cost: calculateEnergyCost(input(values, 'power'), input(values, 'hours'), input(values, 'tariff')),
    }),
  },
  {
    id: 'physics-charge',
    subject: 'physics',
    name: 'Electric charge',
    inputs: [
      { key: 'current', label: 'Current', unit: 'A' },
      { key: 'time', label: 'Time', unit: 's' },
    ],
    outputs: [{ key: 'charge', label: 'Charge', unit: 'C' }],
    calculate: (values) => ({ charge: calculateCharge(input(values, 'current'), input(values, 'time')) }),
  },
  {
    id: 'physics-capacitance-charge',
    subject: 'physics',
    name: 'Capacitor charge',
    inputs: [
      { key: 'capacitance', label: 'Capacitance', unit: 'F' },
      { key: 'voltage', label: 'Voltage', unit: 'V' },
    ],
    outputs: [{ key: 'charge', label: 'Charge', unit: 'C' }],
    calculate: (values) => ({
      charge: calculateCapacitanceCharge(input(values, 'capacitance'), input(values, 'voltage')),
    }),
  },
  {
    id: 'physics-capacitor-energy',
    subject: 'physics',
    name: 'Capacitor energy',
    inputs: [
      { key: 'capacitance', label: 'Capacitance', unit: 'F' },
      { key: 'voltage', label: 'Voltage', unit: 'V' },
    ],
    outputs: [{ key: 'energy', label: 'Energy', unit: 'J' }],
    calculate: (values) => ({
      energy: calculateCapacitorEnergy(input(values, 'capacitance'), input(values, 'voltage')),
    }),
  },
  {
    id: 'physics-heat-energy',
    subject: 'physics',
    name: 'Heat energy',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'kg' },
      { key: 'specificHeat', label: 'Specific heat capacity', unit: 'J/kgK' },
      { key: 'temperatureChange', label: 'Temperature change', unit: 'K' },
    ],
    outputs: [{ key: 'energy', label: 'Heat energy', unit: 'J' }],
    calculate: (values) => ({
      energy: calculateHeatEnergy(
        input(values, 'mass'),
        input(values, 'specificHeat'),
        input(values, 'temperatureChange'),
      ),
    }),
  },
  {
    id: 'physics-latent-heat',
    subject: 'physics',
    name: 'Latent heat',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'kg' },
      { key: 'specificLatentHeat', label: 'Specific latent heat', unit: 'J/kg' },
    ],
    outputs: [{ key: 'energy', label: 'Latent heat', unit: 'J' }],
    calculate: (values) => ({
      energy: calculateLatentHeat(input(values, 'mass'), input(values, 'specificLatentHeat')),
    }),
  },
  {
    id: 'physics-ideal-gas-pressure',
    subject: 'physics',
    name: 'Ideal gas pressure',
    inputs: [
      { key: 'moles', label: 'Moles', unit: 'mol' },
      { key: 'temperature', label: 'Temperature', unit: 'K' },
      { key: 'volume', label: 'Volume', unit: 'm3' },
    ],
    outputs: [{ key: 'pressure', label: 'Pressure', unit: 'Pa' }],
    calculate: (values) => ({
      pressure: calculateIdealGasPressure(input(values, 'moles'), input(values, 'temperature'), input(values, 'volume')),
    }),
  },
  {
    id: 'physics-combined-gas-law',
    subject: 'physics',
    name: 'Combined gas law',
    inputs: [
      { key: 'initialPressure', label: 'Initial pressure', unit: 'Pa' },
      { key: 'initialVolume', label: 'Initial volume', unit: 'm3' },
      { key: 'initialTemperature', label: 'Initial temperature', unit: 'K' },
      { key: 'finalPressure', label: 'Final pressure', unit: 'Pa' },
      { key: 'finalVolume', label: 'Final volume', unit: 'm3' },
    ],
    outputs: [{ key: 'finalTemperature', label: 'Final temperature', unit: 'K' }],
    calculate: (values) => ({
      finalTemperature: calculateCombinedGasLaw(
        input(values, 'initialPressure'),
        input(values, 'initialVolume'),
        input(values, 'initialTemperature'),
        input(values, 'finalPressure'),
        input(values, 'finalVolume'),
      ),
    }),
  },
  {
    id: 'physics-wave-speed',
    subject: 'physics',
    name: 'Wave speed',
    inputs: [
      { key: 'frequency', label: 'Frequency', unit: 'Hz' },
      { key: 'wavelength', label: 'Wavelength', unit: 'm' },
    ],
    outputs: [{ key: 'speed', label: 'Wave speed', unit: 'm/s' }],
    calculate: (values) => ({
      speed: calculateWaveSpeed(input(values, 'frequency'), input(values, 'wavelength')),
    }),
  },
  {
    id: 'physics-wave-frequency',
    subject: 'physics',
    name: 'Wave frequency',
    inputs: [
      { key: 'speed', label: 'Wave speed', unit: 'm/s' },
      { key: 'wavelength', label: 'Wavelength', unit: 'm' },
    ],
    outputs: [{ key: 'frequency', label: 'Frequency', unit: 'Hz' }],
    calculate: (values) => ({
      frequency: calculateWaveFrequency(input(values, 'speed'), input(values, 'wavelength')),
    }),
  },
  {
    id: 'physics-refractive-index',
    subject: 'physics',
    name: 'Refractive index',
    inputs: [
      { key: 'incidence', label: 'Angle of incidence', unit: 'degrees' },
      { key: 'refraction', label: 'Angle of refraction', unit: 'degrees' },
    ],
    outputs: [{ key: 'refractiveIndex', label: 'Refractive index', unit: '' }],
    calculate: (values) => ({
      refractiveIndex: calculateRefractiveIndex(input(values, 'incidence'), input(values, 'refraction')),
    }),
  },
  {
    id: 'physics-critical-angle',
    subject: 'physics',
    name: 'Critical angle',
    inputs: [{ key: 'refractiveIndex', label: 'Refractive index', unit: '' }],
    outputs: [{ key: 'criticalAngle', label: 'Critical angle', unit: 'degrees' }],
    calculate: (values) => ({ criticalAngle: calculateCriticalAngle(input(values, 'refractiveIndex')) }),
  },
  {
    id: 'physics-mirror-formula',
    subject: 'physics',
    name: 'Mirror formula',
    inputs: [
      { key: 'objectDistance', label: 'Object distance', unit: 'cm' },
      { key: 'focalLength', label: 'Focal length', unit: 'cm' },
    ],
    outputs: [
      { key: 'imageDistance', label: 'Image distance', unit: 'cm' },
      { key: 'magnification', label: 'Magnification', unit: '' },
    ],
    calculate: (values) => {
      const lens = calculateMirrorFormula(input(values, 'objectDistance'), input(values, 'focalLength'))
      if (!lens) return { imageDistance: Number.NaN, magnification: Number.NaN }
      return { imageDistance: lens.imageDistance, magnification: lens.magnification }
    },
  },
  {
    id: 'physics-apparent-depth',
    subject: 'physics',
    name: 'Apparent depth',
    inputs: [
      { key: 'realDepth', label: 'Real depth', unit: 'm' },
      { key: 'refractiveIndex', label: 'Refractive index', unit: '' },
    ],
    outputs: [{ key: 'apparentDepth', label: 'Apparent depth', unit: 'm' }],
    calculate: (values) => ({
      apparentDepth: calculateApparentDepth(input(values, 'realDepth'), input(values, 'refractiveIndex')),
    }),
  },
  {
    id: 'physics-real-depth',
    subject: 'physics',
    name: 'Real depth',
    inputs: [
      { key: 'apparentDepth', label: 'Apparent depth', unit: 'm' },
      { key: 'refractiveIndex', label: 'Refractive index', unit: '' },
    ],
    outputs: [{ key: 'realDepth', label: 'Real depth', unit: 'm' }],
    calculate: (values) => ({
      realDepth: calculateRealDepth(input(values, 'apparentDepth'), input(values, 'refractiveIndex')),
    }),
  },
  {
    id: 'physics-beat-frequency',
    subject: 'physics',
    name: 'Beat frequency',
    inputs: [
      { key: 'firstFrequency', label: 'First frequency', unit: 'Hz' },
      { key: 'secondFrequency', label: 'Second frequency', unit: 'Hz' },
    ],
    outputs: [{ key: 'beatFrequency', label: 'Beat frequency', unit: 'Hz' }],
    calculate: (values) => ({
      beatFrequency: calculateBeatFrequency(input(values, 'firstFrequency'), input(values, 'secondFrequency')),
    }),
  },
  {
    id: 'physics-transformer-voltage',
    subject: 'physics',
    name: 'Transformer secondary voltage',
    inputs: [
      { key: 'primaryVoltage', label: 'Primary voltage', unit: 'V' },
      { key: 'primaryTurns', label: 'Primary turns', unit: '' },
      { key: 'secondaryTurns', label: 'Secondary turns', unit: '' },
    ],
    outputs: [{ key: 'secondaryVoltage', label: 'Secondary voltage', unit: 'V' }],
    calculate: (values) => ({
      secondaryVoltage: calculateTransformerSecondaryVoltage(
        input(values, 'primaryVoltage'),
        input(values, 'primaryTurns'),
        input(values, 'secondaryTurns'),
      ),
    }),
  },
  {
    id: 'physics-transformer-current',
    subject: 'physics',
    name: 'Transformer secondary current',
    inputs: [
      { key: 'primaryVoltage', label: 'Primary voltage', unit: 'V' },
      { key: 'secondaryVoltage', label: 'Secondary voltage', unit: 'V' },
      { key: 'primaryCurrent', label: 'Primary current', unit: 'A' },
    ],
    outputs: [{ key: 'secondaryCurrent', label: 'Secondary current', unit: 'A' }],
    calculate: (values) => ({
      secondaryCurrent: calculateTransformerSecondaryCurrent(
        input(values, 'primaryVoltage'),
        input(values, 'secondaryVoltage'),
        input(values, 'primaryCurrent'),
      ),
    }),
  },
  {
    id: 'physics-decay-constant',
    subject: 'physics',
    name: 'Radioactive decay constant',
    inputs: [{ key: 'halfLife', label: 'Half-life', unit: 's' }],
    outputs: [{ key: 'decayConstant', label: 'Decay constant', unit: '1/s' }],
    calculate: (values) => ({ decayConstant: calculateDecayConstant(input(values, 'halfLife')) }),
  },
  {
    id: 'physics-remaining-quantity',
    subject: 'physics',
    name: 'Remaining radioactive quantity',
    inputs: [
      { key: 'initialQuantity', label: 'Initial quantity', unit: '' },
      { key: 'halfLife', label: 'Half-life', unit: 's' },
      { key: 'elapsedTime', label: 'Elapsed time', unit: 's' },
    ],
    outputs: [{ key: 'remaining', label: 'Remaining quantity', unit: '' }],
    calculate: (values) => ({
      remaining: calculateRemainingQuantity(
        input(values, 'initialQuantity'),
        input(values, 'halfLife'),
        input(values, 'elapsedTime'),
      ),
    }),
  },
  {
    id: 'chemistry-relative-atomic-mass',
    subject: 'chemistry',
    name: 'Relative atomic mass from two isotopes',
    inputs: [
      { key: 'firstMass', label: 'First isotope mass', unit: '' },
      { key: 'firstAbundance', label: 'First abundance', unit: '%' },
      { key: 'secondMass', label: 'Second isotope mass', unit: '' },
      { key: 'secondAbundance', label: 'Second abundance', unit: '%' },
    ],
    outputs: [{ key: 'relativeAtomicMass', label: 'Relative atomic mass', unit: '' }],
    calculate: (values) => ({
      relativeAtomicMass: calculateRelativeAtomicMass([
        { mass: input(values, 'firstMass'), abundance: input(values, 'firstAbundance') },
        { mass: input(values, 'secondMass'), abundance: input(values, 'secondAbundance') },
      ]),
    }),
  },
  {
    id: 'chemistry-moles-from-mass',
    subject: 'chemistry',
    name: 'Moles from mass',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'g' },
      { key: 'molarMass', label: 'Molar mass', unit: 'g/mol' },
    ],
    outputs: [{ key: 'moles', label: 'Moles', unit: 'mol' }],
    calculate: (values) => ({ moles: calculateMolesFromMass(input(values, 'mass'), input(values, 'molarMass')) }),
  },
  {
    id: 'chemistry-mass-from-moles',
    subject: 'chemistry',
    name: 'Mass from moles',
    inputs: [
      { key: 'moles', label: 'Moles', unit: 'mol' },
      { key: 'molarMass', label: 'Molar mass', unit: 'g/mol' },
    ],
    outputs: [{ key: 'mass', label: 'Mass', unit: 'g' }],
    calculate: (values) => ({ mass: calculateMassFromMoles(input(values, 'moles'), input(values, 'molarMass')) }),
  },
  {
    id: 'chemistry-concentration',
    subject: 'chemistry',
    name: 'Molar concentration',
    inputs: [
      { key: 'moles', label: 'Moles', unit: 'mol' },
      { key: 'volume', label: 'Volume', unit: 'dm3' },
    ],
    outputs: [{ key: 'concentration', label: 'Concentration', unit: 'mol/dm3' }],
    calculate: (values) => ({
      concentration: calculateConcentration(input(values, 'moles'), input(values, 'volume')),
    }),
  },
  {
    id: 'chemistry-moles-from-concentration',
    subject: 'chemistry',
    name: 'Moles from concentration',
    inputs: [
      { key: 'concentration', label: 'Concentration', unit: 'mol/dm3' },
      { key: 'volume', label: 'Volume', unit: 'dm3' },
    ],
    outputs: [{ key: 'moles', label: 'Moles', unit: 'mol' }],
    calculate: (values) => ({
      moles: calculateMolesFromConcentration(input(values, 'concentration'), input(values, 'volume')),
    }),
  },
  {
    id: 'chemistry-mass-concentration',
    subject: 'chemistry',
    name: 'Mass concentration',
    inputs: [
      { key: 'mass', label: 'Mass', unit: 'g' },
      { key: 'volume', label: 'Volume', unit: 'dm3' },
    ],
    outputs: [{ key: 'concentration', label: 'Mass concentration', unit: 'g/dm3' }],
    calculate: (values) => ({ concentration: calculateMassConcentration(input(values, 'mass'), input(values, 'volume')) }),
  },
  {
    id: 'chemistry-dilution',
    subject: 'chemistry',
    name: 'Dilution',
    inputs: [
      { key: 'initialConcentration', label: 'Initial concentration', unit: 'mol/dm3' },
      { key: 'initialVolume', label: 'Initial volume', unit: 'dm3' },
      { key: 'finalVolume', label: 'Final volume', unit: 'dm3' },
    ],
    outputs: [{ key: 'finalConcentration', label: 'Final concentration', unit: 'mol/dm3' }],
    calculate: (values) => ({
      finalConcentration: calculateDilution(
        input(values, 'initialConcentration'),
        input(values, 'initialVolume'),
        input(values, 'finalVolume'),
      ),
    }),
  },
  {
    id: 'chemistry-titration-base',
    subject: 'chemistry',
    name: 'Base concentration from titration',
    inputs: [
      { key: 'acidConcentration', label: 'Acid concentration', unit: 'mol/dm3' },
      { key: 'acidVolume', label: 'Acid volume', unit: 'cm3' },
      { key: 'acidMoleRatio', label: 'Acid mole ratio', unit: '' },
      { key: 'baseMoleRatio', label: 'Base mole ratio', unit: '' },
      { key: 'baseVolume', label: 'Base volume', unit: 'cm3' },
    ],
    outputs: [{ key: 'baseConcentration', label: 'Base concentration', unit: 'mol/dm3' }],
    calculate: (values) => ({
      baseConcentration: calculateTitrationConcentration(
        input(values, 'acidConcentration'),
        input(values, 'acidVolume'),
        input(values, 'acidMoleRatio'),
        input(values, 'baseMoleRatio'),
        input(values, 'baseVolume'),
      ),
    }),
  },
  {
    id: 'chemistry-titration-acid',
    subject: 'chemistry',
    name: 'Acid concentration from titration',
    inputs: [
      { key: 'baseConcentration', label: 'Base concentration', unit: 'mol/dm3' },
      { key: 'baseVolume', label: 'Base volume', unit: 'cm3' },
      { key: 'baseMoleRatio', label: 'Base mole ratio', unit: '' },
      { key: 'acidMoleRatio', label: 'Acid mole ratio', unit: '' },
      { key: 'acidVolume', label: 'Acid volume', unit: 'cm3' },
    ],
    outputs: [{ key: 'acidConcentration', label: 'Acid concentration', unit: 'mol/dm3' }],
    calculate: (values) => ({
      acidConcentration: calculateAcidConcentrationFromTitration(
        input(values, 'baseConcentration'),
        input(values, 'baseVolume'),
        input(values, 'baseMoleRatio'),
        input(values, 'acidMoleRatio'),
        input(values, 'acidVolume'),
      ),
    }),
  },
  {
    id: 'chemistry-percentage-composition',
    subject: 'chemistry',
    name: 'Percentage composition',
    inputs: [
      { key: 'partMass', label: 'Element mass', unit: 'g' },
      { key: 'totalMass', label: 'Compound mass', unit: 'g' },
    ],
    outputs: [{ key: 'percentage', label: 'Percentage composition', unit: '%' }],
    calculate: (values) => ({
      percentage: calculatePercentageComposition(input(values, 'partMass'), input(values, 'totalMass')),
    }),
  },
  {
    id: 'chemistry-percentage-yield',
    subject: 'chemistry',
    name: 'Percentage yield',
    inputs: [
      { key: 'actualMass', label: 'Actual mass', unit: 'g' },
      { key: 'theoreticalMass', label: 'Theoretical mass', unit: 'g' },
    ],
    outputs: [{ key: 'percentage', label: 'Percentage yield', unit: '%' }],
    calculate: (values) => ({
      percentage: calculatePercentageYield(input(values, 'actualMass'), input(values, 'theoreticalMass')),
    }),
  },
  {
    id: 'chemistry-percentage-purity',
    subject: 'chemistry',
    name: 'Percentage purity',
    inputs: [
      { key: 'pureMass', label: 'Pure mass', unit: 'g' },
      { key: 'sampleMass', label: 'Sample mass', unit: 'g' },
    ],
    outputs: [{ key: 'percentage', label: 'Percentage purity', unit: '%' }],
    calculate: (values) => ({
      percentage: calculatePercentagePurity(input(values, 'pureMass'), input(values, 'sampleMass')),
    }),
  },
  {
    id: 'chemistry-molar-gas-volume',
    subject: 'chemistry',
    name: 'Molar gas volume',
    inputs: [{ key: 'moles', label: 'Moles', unit: 'mol' }],
    outputs: [{ key: 'volume', label: 'Volume at STP', unit: 'dm3' }],
    calculate: (values) => ({ volume: calculateMolarGasVolume(input(values, 'moles')) }),
  },
  {
    id: 'chemistry-gas-moles',
    subject: 'chemistry',
    name: 'Moles from gas volume',
    inputs: [{ key: 'volume', label: 'Volume at STP', unit: 'dm3' }],
    outputs: [{ key: 'moles', label: 'Moles', unit: 'mol' }],
    calculate: (values) => ({ moles: calculateGasMoles(input(values, 'volume')) }),
  },
  {
    id: 'chemistry-mole-ratio',
    subject: 'chemistry',
    name: 'Stoichiometric mole ratio',
    inputs: [
      { key: 'substanceMoles', label: 'Known moles', unit: 'mol' },
      { key: 'substanceCoefficient', label: 'Known coefficient', unit: '' },
      { key: 'targetCoefficient', label: 'Target coefficient', unit: '' },
    ],
    outputs: [{ key: 'targetMoles', label: 'Target moles', unit: 'mol' }],
    calculate: (values) => ({
      targetMoles: calculateMoleRatioRatio(
        input(values, 'substanceMoles'),
        input(values, 'substanceCoefficient'),
        input(values, 'targetCoefficient'),
      ),
    }),
  },
  {
    id: 'chemistry-ph',
    subject: 'chemistry',
    name: 'pH from hydrogen ion concentration',
    inputs: [{ key: 'hydrogenIon', label: 'Hydrogen ion concentration', unit: 'mol/dm3' }],
    outputs: [{ key: 'ph', label: 'pH', unit: '' }],
    calculate: (values) => ({ ph: calculatePh(input(values, 'hydrogenIon')) }),
  },
  {
    id: 'chemistry-poh',
    subject: 'chemistry',
    name: 'pOH from hydroxide ion concentration',
    inputs: [{ key: 'hydroxideIon', label: 'Hydroxide ion concentration', unit: 'mol/dm3' }],
    outputs: [{ key: 'poh', label: 'pOH', unit: '' }],
    calculate: (values) => ({ poh: calculatePoh(input(values, 'hydroxideIon')) }),
  },
  {
    id: 'chemistry-hydrogen-ion',
    subject: 'chemistry',
    name: 'Hydrogen ion concentration from pH',
    inputs: [{ key: 'ph', label: 'pH', unit: '' }],
    outputs: [{ key: 'hydrogenIon', label: 'Hydrogen ion concentration', unit: 'mol/dm3' }],
    calculate: (values) => ({ hydrogenIon: calculateHydrogenIonConcentration(input(values, 'ph')) }),
  },
  {
    id: 'chemistry-ph-from-poh',
    subject: 'chemistry',
    name: 'pH from pOH',
    inputs: [{ key: 'poh', label: 'pOH', unit: '' }],
    outputs: [{ key: 'ph', label: 'pH', unit: '' }],
    calculate: (values) => ({ ph: calculatePhFromPoh(input(values, 'poh')) }),
  },
  {
    id: 'chemistry-strong-acid-ph',
    subject: 'chemistry',
    name: 'pH of a strong acid',
    inputs: [{ key: 'concentration', label: 'Acid concentration', unit: 'mol/dm3' }],
    outputs: [{ key: 'ph', label: 'pH', unit: '' }],
    calculate: (values) => ({ ph: calculateStrongAcidPh(input(values, 'concentration')) }),
  },
  {
    id: 'chemistry-strong-base-ph',
    subject: 'chemistry',
    name: 'pH of a strong base',
    inputs: [{ key: 'concentration', label: 'Base concentration', unit: 'mol/dm3' }],
    outputs: [{ key: 'ph', label: 'pH', unit: '' }],
    calculate: (values) => ({ ph: calculateStrongBasePh(input(values, 'concentration')) }),
  },
  {
    id: 'chemistry-enthalpy-change',
    subject: 'chemistry',
    name: 'Enthalpy change',
    inputs: [
      { key: 'mass', label: 'Solution mass', unit: 'g' },
      { key: 'specificHeat', label: 'Specific heat capacity', unit: 'J/gK' },
      { key: 'temperatureChange', label: 'Temperature change', unit: 'K' },
      { key: 'moles', label: 'Moles reacted', unit: 'mol' },
    ],
    outputs: [{ key: 'enthalpy', label: 'Enthalpy change', unit: 'J/mol' }],
    calculate: (values) => ({
      enthalpy: calculateEnthalpyChange(
        input(values, 'mass'),
        input(values, 'specificHeat'),
        input(values, 'temperatureChange'),
        input(values, 'moles'),
      ),
    }),
  },
  {
    id: 'chemistry-bond-energy',
    subject: 'chemistry',
    name: 'Bond energy change',
    inputs: [
      { key: 'bondsBroken', label: 'Energy of bonds broken', unit: 'kJ/mol' },
      { key: 'bondsFormed', label: 'Energy of bonds formed', unit: 'kJ/mol' },
    ],
    outputs: [{ key: 'enthalpy', label: 'Enthalpy change', unit: 'kJ/mol' }],
    calculate: (values) => ({
      enthalpy: calculateBondEnergyChange(input(values, 'bondsBroken'), input(values, 'bondsFormed')),
    }),
  },
  {
    id: 'chemistry-reaction-rate',
    subject: 'chemistry',
    name: 'Reaction rate',
    inputs: [
      { key: 'changeInConcentration', label: 'Change in concentration', unit: 'mol/dm3' },
      { key: 'time', label: 'Time', unit: 's' },
    ],
    outputs: [{ key: 'rate', label: 'Rate', unit: 'mol/dm3/s' }],
    calculate: (values) => ({
      rate: calculateReactionRate(input(values, 'changeInConcentration'), input(values, 'time')),
    }),
  },
  {
    id: 'chemistry-faraday-mass',
    subject: 'chemistry',
    name: 'Mass deposited by electrolysis',
    inputs: [
      { key: 'molarMass', label: 'Molar mass', unit: 'g/mol' },
      { key: 'current', label: 'Current', unit: 'A' },
      { key: 'time', label: 'Time', unit: 's' },
      { key: 'electrons', label: 'Electrons transferred', unit: '' },
    ],
    outputs: [{ key: 'mass', label: 'Mass deposited', unit: 'g' }],
    calculate: (values) => ({
      mass: calculateFaradayMass(
        input(values, 'molarMass'),
        input(values, 'current'),
        input(values, 'time'),
        input(values, 'electrons'),
      ),
    }),
  },
  {
    id: 'chemistry-degree-of-unsaturation',
    subject: 'chemistry',
    name: 'Degree of unsaturation',
    inputs: [
      { key: 'carbon', label: 'Carbon atoms', unit: '' },
      { key: 'hydrogen', label: 'Hydrogen atoms', unit: '' },
      { key: 'nitrogen', label: 'Nitrogen atoms', unit: '' },
      { key: 'halogen', label: 'Halogen atoms', unit: '' },
    ],
    outputs: [{ key: 'degree', label: 'Degree of unsaturation', unit: '' }],
    calculate: (values) => ({
      degree: calculateDegreeOfUnsaturation(
        input(values, 'carbon'),
        input(values, 'hydrogen'),
        input(values, 'nitrogen'),
        input(values, 'halogen'),
      ),
    }),
  },
  {
    id: 'chemistry-molecular-formula-factor',
    subject: 'chemistry',
    name: 'Molecular formula factor',
    inputs: [
      { key: 'empiricalMass', label: 'Empirical formula mass', unit: 'g/mol' },
      { key: 'molarMass', label: 'Molar mass', unit: 'g/mol' },
    ],
    outputs: [{ key: 'factor', label: 'Multiplication factor', unit: '' }],
    calculate: (values) => ({
      factor: calculateMolecularFormulaFactor(input(values, 'empiricalMass'), input(values, 'molarMass')),
    }),
  },
  {
    id: 'biology-magnification',
    subject: 'biology',
    name: 'Magnification',
    inputs: [
      { key: 'imageSize', label: 'Image size', unit: 'mm' },
      { key: 'actualSize', label: 'Actual size', unit: 'mm' },
    ],
    outputs: [{ key: 'magnification', label: 'Magnification', unit: 'x' }],
    calculate: (values) => ({
      magnification: calculateMagnification(input(values, 'imageSize'), input(values, 'actualSize')),
    }),
  },
  {
    id: 'biology-actual-size',
    subject: 'biology',
    name: 'Actual size',
    inputs: [
      { key: 'imageSize', label: 'Image size', unit: 'mm' },
      { key: 'magnification', label: 'Magnification', unit: 'x' },
    ],
    outputs: [{ key: 'actualSize', label: 'Actual size', unit: 'mm' }],
    calculate: (values) => ({
      actualSize: calculateActualSize(input(values, 'imageSize'), input(values, 'magnification')),
    }),
  },
  {
    id: 'biology-image-size',
    subject: 'biology',
    name: 'Image size',
    inputs: [
      { key: 'actualSize', label: 'Actual size', unit: 'mm' },
      { key: 'magnification', label: 'Magnification', unit: 'x' },
    ],
    outputs: [{ key: 'imageSize', label: 'Image size', unit: 'mm' }],
    calculate: (values) => ({
      imageSize: calculateImageSize(input(values, 'actualSize'), input(values, 'magnification')),
    }),
  },
  {
    id: 'biology-microscope-magnification',
    subject: 'biology',
    name: 'Microscope magnification',
    inputs: [
      { key: 'eyepiece', label: 'Eyepiece lens', unit: 'x' },
      { key: 'objective', label: 'Objective lens', unit: 'x' },
    ],
    outputs: [{ key: 'magnification', label: 'Total magnification', unit: 'x' }],
    calculate: (values) => ({
      magnification: calculateMicroscopeMagnification(input(values, 'eyepiece'), input(values, 'objective')),
    }),
  },
  {
    id: 'biology-population-density',
    subject: 'biology',
    name: 'Population density',
    inputs: [
      { key: 'count', label: 'Number of individuals', unit: '' },
      { key: 'area', label: 'Area', unit: 'm2' },
    ],
    outputs: [{ key: 'density', label: 'Population density', unit: 'individuals/m2' }],
    calculate: (values) => ({ density: calculatePopulationDensity(input(values, 'count'), input(values, 'area')) }),
  },
  {
    id: 'biology-population-estimate',
    subject: 'biology',
    name: 'Population estimate',
    inputs: [
      { key: 'density', label: 'Population density', unit: 'individuals/m2' },
      { key: 'area', label: 'Area', unit: 'm2' },
    ],
    outputs: [{ key: 'population', label: 'Estimated population', unit: '' }],
    calculate: (values) => ({
      population: calculatePopulationEstimate(input(values, 'density'), input(values, 'area')),
    }),
  },
  {
    id: 'biology-hardy-weinberg',
    subject: 'biology',
    name: 'Hardy-Weinberg frequencies',
    inputs: [{ key: 'dominantAllele', label: 'Dominant allele frequency', unit: '' }],
    outputs: [
      { key: 'recessiveAllele', label: 'Recessive allele frequency', unit: '' },
      { key: 'homozygousDominant', label: 'Homozygous dominant frequency', unit: '' },
      { key: 'heterozygous', label: 'Heterozygous frequency', unit: '' },
      { key: 'homozygousRecessive', label: 'Homozygous recessive frequency', unit: '' },
    ],
    calculate: (values) => {
      const result = calculateHardyWeinberg(input(values, 'dominantAllele'))
      return {
        recessiveAllele: result.recessiveAllele,
        homozygousDominant: result.homozygousDominant,
        heterozygous: result.heterozygous,
        homozygousRecessive: result.homozygousRecessive,
      }
    },
  },
  {
    id: 'biology-hardy-weinberg-recessive',
    subject: 'biology',
    name: 'Hardy-Weinberg from recessive phenotype',
    inputs: [{ key: 'recessivePhenotype', label: 'Recessive phenotype frequency', unit: '' }],
    outputs: [
      { key: 'dominantAllele', label: 'Dominant allele frequency', unit: '' },
      { key: 'recessiveAllele', label: 'Recessive allele frequency', unit: '' },
    ],
    calculate: (values) => {
      const result = calculateHardyWeinbergFromRecessive(input(values, 'recessivePhenotype'))
      return { dominantAllele: result.dominantAllele, recessiveAllele: result.recessiveAllele }
    },
  },
  {
    id: 'biology-dna-base-composition',
    subject: 'biology',
    name: 'DNA base composition',
    inputs: [{ key: 'adenine', label: 'Adenine percentage', unit: '%' }],
    outputs: [
      { key: 'thymine', label: 'Thymine percentage', unit: '%' },
      { key: 'guanine', label: 'Guanine percentage', unit: '%' },
      { key: 'cytosine', label: 'Cytosine percentage', unit: '%' },
    ],
    calculate: (values) => {
      const bases = calculateDnaBaseComposition(input(values, 'adenine'))
      return { thymine: bases.thymine, guanine: bases.guanine, cytosine: bases.cytosine }
    },
  },
  {
    id: 'biology-water-potential',
    subject: 'biology',
    name: 'Water potential',
    inputs: [
      { key: 'solutePotential', label: 'Solute potential', unit: 'kPa' },
      { key: 'pressurePotential', label: 'Pressure potential', unit: 'kPa' },
    ],
    outputs: [{ key: 'waterPotential', label: 'Water potential', unit: 'kPa' }],
    calculate: (values) => ({
      waterPotential: calculateWaterPotential(input(values, 'solutePotential'), input(values, 'pressurePotential')),
    }),
  },
  {
    id: 'biology-solute-potential',
    subject: 'biology',
    name: 'Solute potential',
    inputs: [
      { key: 'ionisation', label: 'Ionisation constant', unit: '' },
      { key: 'concentration', label: 'Concentration', unit: 'mol/m3' },
      { key: 'temperature', label: 'Temperature', unit: 'K' },
    ],
    outputs: [{ key: 'solutePotential', label: 'Solute potential', unit: 'Pa' }],
    calculate: (values) => ({
      solutePotential: calculateSolutePotential(
        input(values, 'ionisation'),
        input(values, 'concentration'),
        input(values, 'temperature'),
      ),
    }),
  },
  {
    id: 'biology-osmotic-pressure',
    subject: 'biology',
    name: 'Osmotic pressure',
    inputs: [
      { key: 'ionisation', label: 'Ionisation constant', unit: '' },
      { key: 'concentration', label: 'Concentration', unit: 'mol/m3' },
      { key: 'temperature', label: 'Temperature', unit: 'K' },
    ],
    outputs: [{ key: 'osmoticPressure', label: 'Osmotic pressure', unit: 'Pa' }],
    calculate: (values) => ({
      osmoticPressure: calculateOsmoticPressure(
        input(values, 'ionisation'),
        input(values, 'concentration'),
        input(values, 'temperature'),
      ),
    }),
  },
  {
    id: 'biology-respiratory-quotient',
    subject: 'biology',
    name: 'Respiratory quotient',
    inputs: [
      { key: 'carbonDioxide', label: 'Carbon dioxide produced', unit: 'mol' },
      { key: 'oxygen', label: 'Oxygen consumed', unit: 'mol' },
    ],
    outputs: [{ key: 'quotient', label: 'Respiratory quotient', unit: '' }],
    calculate: (values) => ({
      quotient: calculateRespiratoryQuotient(input(values, 'carbonDioxide'), input(values, 'oxygen')),
    }),
  },
  {
    id: 'biology-growth-rate',
    subject: 'biology',
    name: 'Growth rate',
    inputs: [
      { key: 'finalSize', label: 'Final size', unit: '' },
      { key: 'initialSize', label: 'Initial size', unit: '' },
      { key: 'time', label: 'Time', unit: '' },
    ],
    outputs: [{ key: 'growthRate', label: 'Growth rate', unit: '' }],
    calculate: (values) => ({
      growthRate: calculateGrowthRate(input(values, 'finalSize'), input(values, 'initialSize'), input(values, 'time')),
    }),
  },
  {
    id: 'biology-net-primary-productivity',
    subject: 'biology',
    name: 'Net primary productivity',
    inputs: [
      { key: 'grossPrimaryProductivity', label: 'Gross primary productivity', unit: '' },
      { key: 'respiration', label: 'Respiration', unit: '' },
    ],
    outputs: [{ key: 'netPrimaryProductivity', label: 'Net primary productivity', unit: '' }],
    calculate: (values) => ({
      netPrimaryProductivity: calculateNetPrimaryProductivity(
        input(values, 'grossPrimaryProductivity'),
        input(values, 'respiration'),
      ),
    }),
  },
  {
    id: 'biology-mitotic-index',
    subject: 'biology',
    name: 'Mitotic index',
    inputs: [
      { key: 'mitoticCells', label: 'Mitotic cells', unit: '' },
      { key: 'totalCells', label: 'Total cells', unit: '' },
    ],
    outputs: [{ key: 'mitoticIndex', label: 'Mitotic index', unit: '%' }],
    calculate: (values) => ({
      mitoticIndex: calculateMitoticIndex(input(values, 'mitoticCells'), input(values, 'totalCells')),
    }),
  },
  {
    id: 'biology-population-growth-rate',
    subject: 'biology',
    name: 'Population growth rate',
    inputs: [
      { key: 'births', label: 'Births', unit: '' },
      { key: 'deaths', label: 'Deaths', unit: '' },
      { key: 'immigration', label: 'Immigration', unit: '' },
      { key: 'emigration', label: 'Emigration', unit: '' },
      { key: 'initialPopulation', label: 'Initial population', unit: '' },
    ],
    outputs: [{ key: 'growthRate', label: 'Growth rate', unit: '%' }],
    calculate: (values) => ({
      growthRate: calculatePopulationGrowthRate(
        input(values, 'births'),
        input(values, 'deaths'),
        input(values, 'immigration'),
        input(values, 'emigration'),
        input(values, 'initialPopulation'),
      ),
    }),
  },
  {
    id: 'biology-dihybrid-ratio',
    subject: 'biology',
    name: 'Dihybrid phenotype ratio',
    inputs: [],
    outputs: [
      { key: 'dominantDominant', label: 'Dominant / dominant', unit: '' },
      { key: 'dominantRecessive', label: 'Dominant / recessive', unit: '' },
      { key: 'recessiveDominant', label: 'Recessive / dominant', unit: '' },
      { key: 'recessiveRecessive', label: 'Recessive / recessive', unit: '' },
    ],
    calculate: () => calculateDihybridPhenotypeRatio(),
  },
]

const FORMULA_MAP = new Map(FORMULA_DEFINITIONS.map((formula) => [formula.id, formula]))

export function getFormulaDefinition(formulaId: string): FormulaDefinition | undefined {
  return FORMULA_MAP.get(formulaId)
}

export function listFormulas(subject?: Subject): FormulaDefinition[] {
  return subject
    ? FORMULA_DEFINITIONS.filter((formula) => formula.subject === subject)
    : FORMULA_DEFINITIONS
}

export function evaluateFormula(
  formulaId: string,
  inputs: Record<string, number>,
): { definition: FormulaDefinition; values: Record<string, number> } | null {
  const definition = FORMULA_MAP.get(formulaId)
  if (!definition) return null
  return { definition, values: definition.calculate(inputs) }
}
