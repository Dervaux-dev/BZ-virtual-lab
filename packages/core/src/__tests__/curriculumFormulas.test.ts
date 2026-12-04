import { describe, expect, it } from 'vitest'
import type { Experiment } from '../types'
import { runSimulation } from '../simulation'
import {
  evaluateFormula,
  listFormulas,
} from '../formulas'
import {
  calculateActualSize,
  calculateAcidBaseConcentrations,
  calculateAcidConcentrationFromTitration,
  calculateAlleleFrequencies,
  calculateAngularFrequency,
  calculateApparentDepth,
  calculateAverageSpeed,
  calculateBeatFrequency,
  calculateBondEnergyChange,
  calculateCapacitanceCharge,
  calculateCapacitorEnergy,
  calculateCharge,
  calculateChiSquare,
  calculateCombinedGasLaw,
  calculateConcentration,
  calculateCriticalAngle,
  calculateDecayConstant,
  calculateDegreeOfUnsaturation,
  calculateDensity,
  calculateDihybridPhenotypeRatio,
  calculateDilution,
  calculateDnaBaseComposition,
  calculateElectricalEnergy,
  calculateElectrolysisCharge,
  calculateEnergyCost,
  calculateEnthalpyChange,
  calculateEquilibriumConstant,
  calculateFaradayMass,
  calculateFrictionForce,
  calculateGasMoles,
  calculateGravitationalPotentialEnergy,
  calculateGrowthRate,
  calculateHardyWeinberg,
  calculateHardyWeinbergFromRecessive,
  calculateHeatEnergy,
  calculateHydrogenIonConcentration,
  calculateHydroxideIonConcentration,
  calculateIdealGasPressure,
  calculateImageSize,
  calculateKineticEnergy,
  calculateLatentHeat,
  calculateLiquidPressure,
  calculateMachineEfficiency,
  calculateMagnification,
  calculateMassConcentration,
  calculateMassFromMoles,
  calculateMechanicalAdvantage,
  calculateMicroscopeMagnification,
  calculateMirrorFormula,
  calculateMitoticIndex,
  calculateMolarGasVolume,
  calculateMoleRatioRatio,
  calculateMolesFromConcentration,
  calculateMolesFromMass,
  calculateMoment,
  calculateMolecularFormulaFactor,
  calculateMonohybridCross,
  calculateNetForce,
  calculateNetPrimaryProductivity,
  calculateOrbitalSpeed,
  calculateOsmoticPressure,
  calculateParallelResistance,
  calculatePercentageComposition,
  calculatePercentagePurity,
  calculatePercentageYield,
  calculatePh,
  calculatePhFromPoh,
  calculatePoh,
  calculatePohFromPh,
  calculatePopulationDensity,
  calculatePopulationEstimate,
  calculatePopulationGrowthRate,
  calculatePotentialEnergy,
  calculatePower,
  calculatePowerFromForce,
  calculatePressure,
  calculateRealDepth,
  calculateReactionRate,
  calculateRefractiveIndex,
  calculateRelativeAtomicMass,
  calculateRemainingQuantity,
  calculateRespiratoryQuotient,
  calculateSeriesResistance,
  calculateShmAcceleration,
  calculateShmDisplacement,
  calculateShmState,
  calculateShmVelocity,
  calculateSimpsonsIndex,
  calculateSolutePotential,
  calculateSpeciesRichness,
  calculateSpeed,
  calculateStoppingDistance,
  calculateStrongAcidPh,
  calculateStrongBasePh,
  calculateTitrationConcentration,
  calculateTransformerSecondaryCurrent,
  calculateTransformerSecondaryVoltage,
  calculateUniformAcceleration,
  calculateVelocityAfterDistance,
  calculateVelocityRatio,
  calculateWaterPotential,
  calculateWaveFrequency,
  calculateWaveSpeed,
  calculateWeight,
  calculateWork,
} from '../formulas'

describe('Physics curriculum formulas', () => {
  it('measures density, pressure and liquid pressure', () => {
    expect(calculateDensity(200, 25)).toBe(8)
    expect(calculatePressure(100, 0.5)).toBe(200)
    expect(calculateLiquidPressure(1000, 2)).toBeCloseTo(19620, 6)
  })

  it('solves uniform motion and acceleration', () => {
    expect(calculateSpeed(100, 20)).toBe(5)
    expect(calculateAverageSpeed(150, 30)).toBe(5)
    const motion = calculateUniformAcceleration(5, 2, 3)
    expect(motion.finalVelocity).toBe(11)
    expect(motion.displacement).toBe(24)
    expect(calculateVelocityAfterDistance(0, 2, 9)).toBeCloseTo(6, 9)
    expect(calculateStoppingDistance(20, 5)).toBe(40)
  })

  it('applies Newton laws, moments, work and energy', () => {
    expect(calculateWeight(2)).toBeCloseTo(19.62, 6)
    expect(calculateFrictionForce(0.4, 50)).toBe(20)
    expect(calculateNetForce(50, 20)).toBe(30)
    expect(calculateMoment(10, 2)).toBe(20)
    expect(calculateWork(10, 5)).toBe(50)
    expect(calculateWork(10, 5, 60)).toBeCloseTo(25, 9)
    expect(calculatePower(100, 4)).toBe(25)
    expect(calculatePowerFromForce(20, 3)).toBe(60)
    expect(calculateKineticEnergy(2, 3)).toBe(9)
    expect(calculatePotentialEnergy(2, 5)).toBeCloseTo(98.1, 6)
    expect(calculateGravitationalPotentialEnergy(2, 5)).toBeCloseTo(98.1, 6)
  })

  it('handles simple machines', () => {
    expect(calculateMechanicalAdvantage(200, 50)).toBe(4)
    expect(calculateVelocityRatio(2, 0.5)).toBe(4)
    expect(calculateMachineEfficiency(200, 50, 4)).toBeCloseTo(100, 9)
  })

  it('solves resistor networks and electrical energy', () => {
    expect(calculateSeriesResistance([4, 6])).toBe(10)
    expect(calculateParallelResistance([4, 6])).toBeCloseTo(2.4, 9)
    expect(calculateElectricalEnergy(100, 3600)).toBe(360000)
    expect(calculateEnergyCost(0.1, 5, 200)).toBe(100)
    expect(calculateCharge(2, 60)).toBe(120)
    expect(calculateCapacitanceCharge(2e-6, 12)).toBeCloseTo(2.4e-5, 10)
    expect(calculateCapacitorEnergy(2e-6, 12)).toBeCloseTo(1.44e-4, 10)
  })

  it('solves heat and gas relationships', () => {
    expect(calculateHeatEnergy(0.5, 4200, 20)).toBe(42000)
    expect(calculateLatentHeat(0.2, 334000)).toBe(66800)
    expect(calculateIdealGasPressure(2, 300, 0.05)).toBeCloseTo(99768, 3)
    expect(calculateCombinedGasLaw(1, 1, 300, 2, 1)).toBe(600)
  })

  it('solves waves and optics', () => {
    expect(calculateWaveSpeed(50, 2)).toBe(100)
    expect(calculateWaveFrequency(340, 2)).toBe(170)
    expect(calculateRefractiveIndex(45, 30)).toBeCloseTo(1.4142, 4)
    expect(calculateCriticalAngle(1.5)).toBeCloseTo(41.81, 2)
    const mirror = calculateMirrorFormula(50, 20)
    expect(mirror).not.toBeNull()
    expect(mirror!.imageDistance).toBeCloseTo(33.333, 3)
    expect(mirror!.magnification).toBeCloseTo(-0.6667, 4)
    expect(calculateMirrorFormula(20, 20)).toBeNull()
    expect(calculateApparentDepth(2, 1.5)).toBeCloseTo(1.3333, 4)
    expect(calculateRealDepth(2, 1.5)).toBeCloseTo(3, 9)
  })

  it('solves SHM, beats and transformers', () => {
    expect(calculateAngularFrequency(2)).toBeCloseTo(12.566, 3)
    const state = calculateShmState(2, Math.PI, 0)
    expect(state.displacement).toBeCloseTo(2, 9)
    expect(state.velocity).toBeCloseTo(0, 9)
    expect(state.acceleration).toBeCloseTo(-19.7392, 3)
    expect(calculateShmDisplacement(2, Math.PI, 0.5)).toBeCloseTo(0, 9)
    expect(calculateShmVelocity(2, Math.PI, 0.5)).toBeCloseTo(-6.2832, 3)
    expect(calculateShmAcceleration(2, Math.PI, 0)).toBeCloseTo(-19.7392, 3)
    expect(calculateBeatFrequency(512, 508)).toBe(4)
    expect(calculateTransformerSecondaryVoltage(240, 1000, 2000)).toBe(480)
    expect(calculateTransformerSecondaryCurrent(240, 480, 2)).toBe(1)
  })

  it('solves radioactive decay and orbital motion', () => {
    expect(calculateDecayConstant(5730)).toBeCloseTo(0.00012097, 8)
    expect(calculateRemainingQuantity(100, 10, 20)).toBe(25)
    expect(calculateOrbitalSpeed(5.97e24, 6.37e6)).toBeCloseTo(7909, -1)
  })
})

describe('Chemistry curriculum formulas', () => {
  it('calculates relative atomic mass and mole quantities', () => {
    expect(calculateRelativeAtomicMass([{ mass: 35, abundance: 75 }, { mass: 37, abundance: 25 }])).toBeCloseTo(35.5, 9)
    expect(calculateMolesFromMass(10, 100)).toBeCloseTo(0.1, 9)
    expect(calculateMassFromMoles(0.1, 100)).toBeCloseTo(10, 9)
    expect(calculateConcentration(0.05, 0.25)).toBeCloseTo(0.2, 9)
    expect(calculateMolesFromConcentration(0.2, 0.25)).toBeCloseTo(0.05, 9)
    expect(calculateMassConcentration(10, 0.5)).toBe(20)
  })

  it('solves dilution and titration', () => {
    expect(calculateDilution(2, 50, 250)).toBeCloseTo(0.4, 9)
    expect(calculateTitrationConcentration(0.1, 25, 1, 1, 20)).toBeCloseTo(0.125, 9)
    expect(calculateAcidConcentrationFromTitration(0.1, 20, 1, 1, 25)).toBeCloseTo(0.08, 9)
  })

  it('computes composition, yield and purity', () => {
    expect(calculatePercentageComposition(40, 100)).toBe(40)
    expect(calculatePercentageYield(45, 50)).toBe(90)
    expect(calculatePercentagePurity(9, 10)).toBe(90)
  })

  it('handles molar gas volume and stoichiometry', () => {
    expect(calculateMolarGasVolume(2)).toBeCloseTo(44.8, 9)
    expect(calculateGasMoles(44.8)).toBeCloseTo(2, 9)
    expect(calculateMoleRatioRatio(0.1, 1, 2)).toBeCloseTo(0.2, 9)
  })

  it('computes pH and pOH relationships', () => {
    expect(calculatePh(0.01)).toBeCloseTo(2, 9)
    expect(calculatePoh(0.01)).toBeCloseTo(2, 9)
    expect(calculateHydrogenIonConcentration(3)).toBeCloseTo(0.001, 12)
    expect(calculateHydroxideIonConcentration(3)).toBeCloseTo(0.001, 12)
    expect(calculatePhFromPoh(4)).toBe(10)
    expect(calculatePohFromPh(10)).toBe(4)
    expect(calculateStrongAcidPh(0.01)).toBeCloseTo(2, 9)
    expect(calculateStrongBasePh(0.01)).toBeCloseTo(12, 9)
    const concentrations = calculateAcidBaseConcentrations(1e-3)
    expect(concentrations.ph).toBeCloseTo(3, 9)
    expect(concentrations.poh).toBeCloseTo(11, 9)
    expect(concentrations.hydroxideIon).toBeCloseTo(1e-11, 15)
  })

  it('solves energetics, equilibrium and rates', () => {
    expect(calculateEnthalpyChange(100, 4.18, 10, 0.05)).toBeCloseTo(-83600, 6)
    expect(calculateBondEnergyChange(1000, 1200)).toBe(-200)
    const equilibrium = calculateEquilibriumConstant(
      [{ concentration: 2, coefficient: 2 }],
      [{ concentration: 1, coefficient: 1 }, { concentration: 2, coefficient: 1 }],
    )
    expect(equilibrium).toBeCloseTo(2, 9)
    expect(calculateReactionRate(0.5, 10)).toBeCloseTo(0.05, 9)
  })

  it('solves electrochemistry and organic formulae', () => {
    expect(calculateFaradayMass(63.5, 2, 3600, 2)).toBeCloseTo(2.369, 3)
    expect(calculateElectrolysisCharge(2, 3600)).toBe(7200)
    expect(calculateDegreeOfUnsaturation(6, 6)).toBe(4)
    expect(calculateMolecularFormulaFactor(13, 78)).toBe(6)
  })
})

describe('Biology curriculum formulas', () => {
  it('calculates microscale magnification', () => {
    expect(calculateMagnification(50, 0.05)).toBeCloseTo(1000, 9)
    expect(calculateActualSize(50, 1000)).toBeCloseTo(0.05, 9)
    expect(calculateImageSize(0.05, 1000)).toBeCloseTo(50, 9)
    expect(calculateMicroscopeMagnification(10, 40)).toBe(400)
  })

  it('computes biodiversity and population metrics', () => {
    expect(calculateSimpsonsIndex([10, 10])).toBeCloseTo(0.5263, 4)
    expect(calculateSpeciesRichness([0, 2, 3])).toBe(2)
    expect(calculatePopulationDensity(240, 6)).toBe(40)
    expect(calculatePopulationEstimate(40, 6)).toBe(240)
    expect(calculatePopulationGrowthRate(50, 20, 5, 5, 1000)).toBeCloseTo(3, 9)
  })

  it('solves genetics relationships', () => {
    const alleles = calculateAlleleFrequencies(100, 200, 100)
    expect(alleles.dominant).toBeCloseTo(0.5, 9)
    expect(alleles.recessive).toBeCloseTo(0.5, 9)

    const hardy = calculateHardyWeinberg(0.6)
    expect(hardy.recessiveAllele).toBeCloseTo(0.4, 9)
    expect(hardy.homozygousDominant).toBeCloseTo(0.36, 9)
    expect(hardy.heterozygous).toBeCloseTo(0.48, 9)
    expect(hardy.homozygousRecessive).toBeCloseTo(0.16, 9)

    const fromRecessive = calculateHardyWeinbergFromRecessive(0.16)
    expect(fromRecessive.dominantAllele).toBeCloseTo(0.6, 9)

    const cross = calculateMonohybridCross('Aa', 'Aa')
    expect(cross.genotypes.AA).toBe(1)
    expect(cross.genotypes.Aa).toBe(2)
    expect(cross.genotypes.aa).toBe(1)
    expect(cross.dominantPhenotype).toBe(3)
    expect(cross.recessivePhenotype).toBe(1)

    const dihybrid = calculateDihybridPhenotypeRatio()
    expect(dihybrid.dominantDominant).toBeCloseTo(9 / 16, 9)
    expect(dihybrid.recessiveRecessive).toBeCloseTo(1 / 16, 9)
  })

  it('handles statistics and molecular biology', () => {
    expect(calculateChiSquare([30, 20], [25, 25])).toBeCloseTo(2, 9)
    const bases = calculateDnaBaseComposition(30)
    expect(bases.thymine).toBe(30)
    expect(bases.guanine).toBe(20)
    expect(bases.cytosine).toBe(20)
    expect(calculateRespiratoryQuotient(6, 6)).toBe(1)
    expect(calculateMitoticIndex(12, 200)).toBeCloseTo(6, 9)
  })

  it('solves transport and productivity relationships', () => {
    expect(calculateWaterPotential(-500, 200)).toBe(-300)
    expect(calculateSolutePotential(2, 100, 300)).toBeCloseTo(-498840, 3)
    expect(calculateOsmoticPressure(2, 100, 300)).toBeCloseTo(498840, 3)
    expect(calculateGrowthRate(100, 20, 40)).toBe(2)
    expect(calculateNetPrimaryProductivity(100, 30)).toBe(70)
  })
})

describe('Formula registry and experiment integration', () => {
  it('exposes formulas for all three subjects', () => {
    expect(listFormulas('physics').length).toBeGreaterThan(20)
    expect(listFormulas('chemistry').length).toBeGreaterThan(15)
    expect(listFormulas('biology').length).toBeGreaterThan(10)
  })

  it('evaluates a formula by id', () => {
    const result = evaluateFormula('physics-density', { mass: 200, volume: 25 })
    expect(result).not.toBeNull()
    expect(result!.definition.name).toBe('Density')
    expect(result!.values.density).toBeCloseTo(8, 9)
  })

  it('adds formula readings to a simulation run', () => {
    const experiment: Experiment = {
      id: 'formula-exp',
      ownerId: 'user-1',
      name: 'Formula experiment',
      subject: 'physics',
      items: [
        {
          id: 'f1',
          typeId: 'formula-probe',
          label: 'Density probe',
          position: { x: 0, y: 0 },
          rotation: 0,
          props: { formulaId: 'physics-density', formulaInputs: { mass: 200, volume: 25 } },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const result = runSimulation(experiment)
    expect(result.readings.some((r) => r.label === 'Density probe Density' && r.value === '8' && r.unit === 'kg/m3')).toBe(true)
    expect(result.log.some((l) => l.message.includes('Density calculated'))).toBe(true)
  })

  it('warns when an experiment references an unknown formula', () => {
    const experiment: Experiment = {
      id: 'formula-exp-unknown',
      ownerId: 'user-1',
      name: 'Unknown formula',
      subject: 'biology',
      items: [
        {
          id: 'f1',
          typeId: 'formula-probe',
          label: 'Probe',
          position: { x: 0, y: 0 },
          rotation: 0,
          props: { formulaId: 'missing-formula', formulaInputs: {} },
        },
      ],
      connections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const result = runSimulation(experiment)
    expect(result.log.some((l) => l.level === 'warn' && l.message.includes('unknown formula'))).toBe(true)
  })
})
