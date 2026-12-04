export interface Isotope {
  mass: number
  abundance: number
}

export interface EquilibriumSpecies {
  concentration: number
  coefficient: number
}

export interface AcidBaseConcentrations {
  hydrogenIon: number
  hydroxideIon: number
  ph: number
  poh: number
}

export function calculateRelativeAtomicMass(isotopes: Isotope[]): number {
  const totalAbundance = isotopes.reduce((total, isotope) => total + isotope.abundance, 0)
  if (totalAbundance === 0) return Number.NaN
  const weightedMass = isotopes.reduce((total, isotope) => total + isotope.mass * isotope.abundance, 0)
  return weightedMass / totalAbundance
}

export function calculateMolesFromMass(mass: number, molarMass: number): number {
  return mass / molarMass
}

export function calculateMassFromMoles(moles: number, molarMass: number): number {
  return moles * molarMass
}

export function calculateConcentration(moles: number, volumeDm3: number): number {
  return moles / volumeDm3
}

export function calculateMolesFromConcentration(concentration: number, volumeDm3: number): number {
  return concentration * volumeDm3
}

export function calculateDilution(
  initialConcentration: number,
  initialVolume: number,
  finalVolume: number,
): number {
  return (initialConcentration * initialVolume) / finalVolume
}

export function calculateTitrationConcentration(
  acidConcentration: number,
  acidVolume: number,
  acidMoleRatio: number,
  baseMoleRatio: number,
  baseVolume: number,
): number {
  return (acidConcentration * acidVolume * baseMoleRatio) / (acidMoleRatio * baseVolume)
}

export function calculateAcidConcentrationFromTitration(
  baseConcentration: number,
  baseVolume: number,
  baseMoleRatio: number,
  acidMoleRatio: number,
  acidVolume: number,
): number {
  return (baseConcentration * baseVolume * acidMoleRatio) / (baseMoleRatio * acidVolume)
}

export function calculatePercentageComposition(partMass: number, totalMass: number): number {
  return (partMass / totalMass) * 100
}

export function calculatePercentageYield(actualMass: number, theoreticalMass: number): number {
  return (actualMass / theoreticalMass) * 100
}

export function calculatePercentagePurity(pureMass: number, sampleMass: number): number {
  return (pureMass / sampleMass) * 100
}

export function calculateMolarGasVolume(moles: number, molarVolume = 22.4): number {
  return moles * molarVolume
}

export function calculateGasMoles(volume: number, molarVolume = 22.4): number {
  return volume / molarVolume
}

export function calculatePh(hydrogenIonConcentration: number): number {
  return -Math.log10(hydrogenIonConcentration)
}

export function calculatePoh(hydroxideIonConcentration: number): number {
  return -Math.log10(hydroxideIonConcentration)
}

export function calculateHydrogenIonConcentration(ph: number): number {
  return Math.pow(10, -ph)
}

export function calculateHydroxideIonConcentration(poh: number): number {
  return Math.pow(10, -poh)
}

export function calculatePhFromPoh(poh: number): number {
  return 14 - poh
}

export function calculatePohFromPh(ph: number): number {
  return 14 - ph
}

export function calculateStrongAcidPh(concentration: number): number {
  return -Math.log10(concentration)
}

export function calculateStrongBasePh(concentration: number): number {
  return 14 + Math.log10(concentration)
}

export function calculateAcidBaseConcentrations(
  hydrogenIonConcentration: number,
  temperatureConstant = 14,
): AcidBaseConcentrations {
  const ph = calculatePh(hydrogenIonConcentration)
  const hydroxideIon = 1e-14 / hydrogenIonConcentration
  const poh = temperatureConstant - ph
  return { hydrogenIon: hydrogenIonConcentration, hydroxideIon, ph, poh }
}

export function calculateEnthalpyChange(
  mass: number,
  specificHeatCapacity: number,
  temperatureChange: number,
  moles: number,
): number {
  return -(mass * specificHeatCapacity * temperatureChange) / moles
}

export function calculateBondEnergyChange(bondsBroken: number, bondsFormed: number): number {
  return bondsBroken - bondsFormed
}

export function calculateEquilibriumConstant(
  products: EquilibriumSpecies[],
  reactants: EquilibriumSpecies[],
): number {
  const numerator = products.reduce(
    (total, species) => total * Math.pow(species.concentration, species.coefficient),
    1,
  )
  const denominator = reactants.reduce(
    (total, species) => total * Math.pow(species.concentration, species.coefficient),
    1,
  )
  return numerator / denominator
}

export function calculateReactionRate(changeInConcentration: number, time: number): number {
  return changeInConcentration / time
}

export function calculateFaradayMass(
  molarMass: number,
  current: number,
  timeSeconds: number,
  electrons: number,
  faradayConstant = 96485,
): number {
  return (molarMass * current * timeSeconds) / (electrons * faradayConstant)
}

export function calculateElectrolysisCharge(current: number, timeSeconds: number): number {
  return current * timeSeconds
}

export function calculateDegreeOfUnsaturation(
  carbon: number,
  hydrogen: number,
  nitrogen = 0,
  halogen = 0,
): number {
  return (2 * carbon + 2 + nitrogen - hydrogen - halogen) / 2
}

export function calculateMolecularFormulaFactor(empiricalFormulaMass: number, molarMass: number): number {
  return molarMass / empiricalFormulaMass
}

export function calculateMassConcentration(mass: number, volumeDm3: number): number {
  return mass / volumeDm3
}

export function calculateMoleRatioRatio(
  substanceMoles: number,
  substanceCoefficient: number,
  targetCoefficient: number,
): number {
  return (substanceMoles * targetCoefficient) / substanceCoefficient
}
