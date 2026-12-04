export interface HardyWeinbergFrequencies {
  dominantAllele: number
  recessiveAllele: number
  homozygousDominant: number
  heterozygous: number
  homozygousRecessive: number
}

export interface AlleleFrequencies {
  dominant: number
  recessive: number
}

export interface DnaBaseComposition {
  adenine: number
  thymine: number
  guanine: number
  cytosine: number
}

export interface MonohybridCross {
  genotypes: Record<string, number>
  dominantPhenotype: number
  recessivePhenotype: number
}

export function calculateMagnification(imageSize: number, actualSize: number): number {
  return imageSize / actualSize
}

export function calculateActualSize(imageSize: number, magnification: number): number {
  return imageSize / magnification
}

export function calculateImageSize(actualSize: number, magnification: number): number {
  return actualSize * magnification
}

export function calculateMicroscopeMagnification(eyepieceLens: number, objectiveLens: number): number {
  return eyepieceLens * objectiveLens
}

export function calculateSimpsonsIndex(counts: number[]): number {
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (total < 2) return 0
  const sumNn1 = counts.reduce((sum, count) => sum + count * (count - 1), 0)
  return 1 - sumNn1 / (total * (total - 1))
}

export function calculateSpeciesRichness(counts: number[]): number {
  return counts.filter((count) => count > 0).length
}

export function calculatePopulationDensity(count: number, area: number): number {
  return count / area
}

export function calculatePopulationEstimate(density: number, area: number): number {
  return density * area
}

export function calculateAlleleFrequencies(
  homozygousDominantCount: number,
  heterozygousCount: number,
  homozygousRecessiveCount: number,
): AlleleFrequencies {
  const totalAlleles = 2 * (homozygousDominantCount + heterozygousCount + homozygousRecessiveCount)
  if (totalAlleles === 0) return { dominant: 0, recessive: 0 }
  const dominant = (2 * homozygousDominantCount + heterozygousCount) / totalAlleles
  return { dominant, recessive: 1 - dominant }
}

export function calculateHardyWeinberg(dominantAlleleFrequency: number): HardyWeinbergFrequencies {
  const p = dominantAlleleFrequency
  const q = 1 - p
  return {
    dominantAllele: p,
    recessiveAllele: q,
    homozygousDominant: p * p,
    heterozygous: 2 * p * q,
    homozygousRecessive: q * q,
  }
}

export function calculateHardyWeinbergFromRecessive(
  recessivePhenotypeFrequency: number,
): HardyWeinbergFrequencies {
  return calculateHardyWeinberg(1 - Math.sqrt(recessivePhenotypeFrequency))
}

export function calculateChiSquare(observed: number[], expected: number[]): number {
  return observed.reduce((sum, value, index) => {
    const difference = value - expected[index]
    return sum + (difference * difference) / expected[index]
  }, 0)
}

export function calculateDnaBaseComposition(adeninePercent: number): DnaBaseComposition {
  const guaninePercent = (100 - 2 * adeninePercent) / 2
  return {
    adenine: adeninePercent,
    thymine: adeninePercent,
    guanine: guaninePercent,
    cytosine: guaninePercent,
  }
}

export function calculateWaterPotential(solutePotential: number, pressurePotential: number): number {
  return solutePotential + pressurePotential
}

export function calculateSolutePotential(
  ionisation: number,
  concentrationMolPerCubicMetre: number,
  temperatureKelvin: number,
  gasConstant = 8.314,
): number {
  return -ionisation * gasConstant * temperatureKelvin * concentrationMolPerCubicMetre
}

export function calculateOsmoticPressure(
  ionisation: number,
  concentrationMolPerCubicMetre: number,
  temperatureKelvin: number,
  gasConstant = 8.314,
): number {
  return ionisation * gasConstant * temperatureKelvin * concentrationMolPerCubicMetre
}

export function calculateRespiratoryQuotient(
  carbonDioxideProduced: number,
  oxygenConsumed: number,
): number {
  return carbonDioxideProduced / oxygenConsumed
}

export function calculateGrowthRate(finalSize: number, initialSize: number, time: number): number {
  return (finalSize - initialSize) / time
}

export function calculateNetPrimaryProductivity(grossPrimaryProductivity: number, respiration: number): number {
  return grossPrimaryProductivity - respiration
}

export function calculateMitoticIndex(mitoticCells: number, totalCells: number): number {
  return (mitoticCells / totalCells) * 100
}

export function calculatePopulationGrowthRate(
  births: number,
  deaths: number,
  immigration: number,
  emigration: number,
  initialPopulation: number,
): number {
  return ((births - deaths + immigration - emigration) / initialPopulation) * 100
}

export function calculateMonohybridCross(parentOne: string, parentTwo: string): MonohybridCross {
  const allelesOne = parentOne.split('')
  const allelesTwo = parentTwo.split('')
  const genotypes: Record<string, number> = {}
  let dominantPhenotype = 0
  let recessivePhenotype = 0

  for (const first of allelesOne) {
    for (const second of allelesTwo) {
      const genotype = [first, second].sort().join('')
      genotypes[genotype] = (genotypes[genotype] ?? 0) + 1
      if (genotype !== genotype.toLowerCase()) dominantPhenotype += 1
      else recessivePhenotype += 1
    }
  }

  return { genotypes, dominantPhenotype, recessivePhenotype }
}

export function calculateDihybridPhenotypeRatio(): {
  dominantDominant: number
  dominantRecessive: number
  recessiveDominant: number
  recessiveRecessive: number
} {
  return {
    dominantDominant: 9 / 16,
    dominantRecessive: 3 / 16,
    recessiveDominant: 3 / 16,
    recessiveRecessive: 1 / 16,
  }
}
