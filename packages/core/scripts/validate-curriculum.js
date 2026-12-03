const { runSimulation } = require('../dist/cjs/index.js')

function item(typeId, props, label) {
  return { id: typeId + Math.random().toString(36).slice(2), typeId, label: label || '', position: { x: 0, y: 0 }, rotation: 0, props }
}
function exp(subject, items, connections = []) {
  return { id: 'validation', ownerId: 'validator', name: 'validation', subject, items, connections, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
}
function find(result, label) {
  return result.readings.find((r) => r.label === label)
}
function num(result, label) {
  const r = find(result, label)
  return r ? parseFloat(r.value) : NaN
}
function near(actual, expected, tol) {
  return Number.isFinite(actual) && Math.abs(actual - expected) <= tol
}

const rows = []
function record(id, subject, inputs, reference, output, pass) {
  rows.push({ id, subject, inputs, reference, output, pass })
}

{
  const battery = item('battery', { voltage: 12 }, 'Battery')
  const resistor = item('resistor', { resistance: 4 }, 'Resistor')
  const r = runSimulation(exp('physics', [battery, resistor], [
    { id: 'wire-1', from: { itemId: battery.id, portId: '+' }, to: { itemId: resistor.id, portId: 'left' }, kind: 'wire' },
    { id: 'wire-2', from: { itemId: resistor.id, portId: 'right' }, to: { itemId: battery.id, portId: '-' }, kind: 'wire' },
  ]))
  const I = num(r, 'Resistor current') / 1000
  const P = num(r, 'Resistor power')
  record('P-01', 'Physics', 'V=12 V, R=4 ohm', 'I=V/R=12/4=3.000 A ; P=VI=36.000 W',
    `I=${I.toFixed(3)} A (${(I * 1000).toFixed(2)} mA) ; P=${P.toFixed(3)} W`,
    near(I, 3, 0.001) && near(P, 36, 0.001))
}
{
  const battery = item('battery', { voltage: 9 })
  const resistor = item('resistor', { resistance: 100 }, 'Resistor')
  const r = runSimulation(exp('physics', [battery, resistor], [
    { id: 'wire-1', from: { itemId: battery.id, portId: '+' }, to: { itemId: resistor.id, portId: 'left' }, kind: 'wire' },
    { id: 'wire-2', from: { itemId: resistor.id, portId: 'right' }, to: { itemId: battery.id, portId: '-' }, kind: 'wire' },
  ]))
  const I = num(r, 'Resistor current') / 1000
  const P = num(r, 'Resistor power')
  record('P-02', 'Physics', 'V=9 V, R=100 ohm', 'I=0.090 A ; P=0.810 W',
    `I=${I.toFixed(3)} A ; P=${P.toFixed(3)} W`, near(I, 0.09, 0.001) && near(P, 0.81, 0.001))
}
{
  const r = runSimulation(exp('physics', [item('pendulum', { length: 1, gravity: 9.81 }, 'Pendulum')]))
  const T = num(r, 'Pendulum period')
  const f = num(r, 'Pendulum frequency')
  record('P-03', 'Physics', 'L=1 m, g=9.81 m/s2', 'T=2*pi*sqrt(L/g)=2.0064 s ; f=0.4984 Hz',
    `T=${T.toFixed(3)} s ; f=${f.toFixed(3)} Hz`, near(T, 2.0064, 0.001) && near(f, 0.4984, 0.001))
}
{
  const r = runSimulation(exp('physics', [item('pendulum', { length: 0.25, gravity: 9.81 }, 'Pendulum')]))
  const T = num(r, 'Pendulum period')
  record('P-04', 'Physics', 'L=0.25 m, g=9.81 m/s2', 'T=2*pi*sqrt(0.25/9.81)=1.0032 s',
    `T=${T.toFixed(3)} s`, near(T, 1.0032, 0.001))
}
{
  const r = runSimulation(exp('physics', [item('spring', { constant: 20, mass: 0.5 }, 'Spring')]))
  const T = num(r, 'Spring period')
  record('P-05', 'Physics', 'm=0.5 kg, k=20 N/m', 'T=2*pi*sqrt(m/k)=0.9935 s',
    `T=${T.toFixed(3)} s`, near(T, 0.9935, 0.001))
}
{
  const r = runSimulation(exp('physics', [item('spring', { constant: 50, mass: 2 }, 'Spring')]))
  const T = num(r, 'Spring period')
  record('P-06', 'Physics', 'm=2 kg, k=50 N/m', 'T=2*pi*sqrt(2/50)=1.2566 s',
    `T=${T.toFixed(3)} s`, near(T, 1.2566, 0.001))
}
{
  const r = runSimulation(exp('physics', [item('ball', { mass: 2, force: 10 }, 'Ball')]))
  const a = num(r, 'Ball acceleration')
  record('P-07', 'Physics', 'F=10 N, m=2 kg', 'a=F/m=5.00 m/s2', `a=${a.toFixed(2)} m/s2`, near(a, 5, 0.01))
}
{
  const r = runSimulation(exp('physics', [item('lens', { focalLength: 20, objectDistance: 50 }, 'Lens')]))
  const di = num(r, 'Lens image distance')
  const m = num(r, 'Lens magnification')
  record('P-08', 'Physics', 'f=20 cm, do=50 cm', 'di=1/(1/f-1/do)=33.33 cm ; m=-di/do=-0.667',
    `di=${di.toFixed(2)} cm ; m=${m.toFixed(2)}`, near(di, 33.3333, 0.01) && near(m, -0.6667, 0.01))
}
{
  const r = runSimulation(exp('physics', [item('lens', { focalLength: 20, objectDistance: 20 }, 'Lens')]))
  const di = find(r, 'Lens image distance')
  const warned = r.log.some((l) => l.level === 'warn' && /focal point/i.test(l.message))
  record('P-09', 'Physics', 'f=20 cm, do=20 cm (at focal point)', 'No real image: 1/f-1/do=0 -> undefined',
    di ? `unexpected di=${di.value}` : 'no image reading; warning logged', !di && warned)
}

function vessel(label, contents, volume) {
  return item('beaker', { capacity: 250, contents, volume }, label)
}
function mix(aVol, bVol) {
  const r = runSimulation(exp('chemistry', [vessel('Acid', 'hydrochloric-acid', aVol), vessel('Base', 'sodium-hydroxide', bVol)]))
  return num(r, 'Mixture pH')
}
{
  const ph = mix(50, 50)
  record('C-01', 'Chemistry', 'HCl 50 ml + NaOH 50 ml (equal molarity)', 'Equal moles -> neutral pH = 7.00', `pH=${ph.toFixed(2)}`, near(ph, 7, 0.01))
}
{
  const ph = mix(60, 40)
  record('C-02', 'Chemistry', 'HCl 60 ml + NaOH 40 ml', '[H+]=(60-40)/(60+40)=0.20 M -> pH=-log10(0.20)=0.70', `pH=${ph.toFixed(2)}`, near(ph, 0.699, 0.01))
}
{
  const ph = mix(40, 60)
  record('C-03', 'Chemistry', 'HCl 40 ml + NaOH 60 ml', '[OH-]=(60-40)/(60+40)=0.20 -> pOH=0.70 -> pH=13.30', `pH=${ph.toFixed(2)}`, near(ph, 13.301, 0.01))
}
{
  const r = runSimulation(exp('chemistry', [vessel('Acid', 'hydrochloric-acid', 100)]))
  const ph = num(r, 'Acid pH')
  const vol = num(r, 'Acid volume')
  record('C-04', 'Chemistry', 'HCl 100 ml alone', 'Catalog reagent pH = 1.0 (0.1 M strong acid); volume = 100 ml',
    `pH=${ph.toFixed(1)} ; V=${vol.toFixed(0)} ml`, near(ph, 1.0, 0.001) && near(vol, 100, 0.001))
}
{
  const r = runSimulation(exp('chemistry', [vessel('A', 'acetic-acid', 25), vessel('B', 'ammonia', 25)]))
  const ph = num(r, 'Mixture pH')
  record('C-05', 'Chemistry', 'CH3COOH 25 ml + NH3 25 ml (weak/weak)', 'Model assumption: equal strong acid/base -> pH 7.00 (does not resolve Ka/Kb)',
    `pH=${ph.toFixed(2)}`, near(ph, 7, 0.01))
}

{
  const r = runSimulation(exp('biology', [
    item('microscope', { magnification: '400x', light: true }, 'Scope'),
    item('glass-slide', { specimen: 'onion epidermis', stain: 'iodine' }, 'Slide'),
  ]))
  const mag = find(r, 'Scope magnification')
  const spec = find(r, 'Slide specimen')
  record('B-01', 'Biology', 'Microscope 400x + slide "onion epidermis" (iodine)',
    'Reported magnification = 400x ; specimen = onion epidermis',
    `mag=${mag ? mag.value : 'missing'} ; specimen=${spec ? spec.value : 'missing'}`,
    !!mag && mag.value === '400x' && !!spec && spec.value === 'onion epidermis')
}
{
  const r = runSimulation(exp('biology', [item('glass-slide', { specimen: 'onion epidermis', stain: 'none' }, 'Slide')]))
  const warned = r.log.some((l) => l.level === 'warn' && /no microscope/i.test(l.message))
  record('B-02', 'Biology', 'Slide only, no microscope', 'Warning: slide cannot be viewed without a microscope',
    warned ? 'warning logged' : 'no warning', warned)
}

let passed = 0
console.log('| ID | Subject | Inputs | Reference (formula -> expected) | Software output | Result |')
console.log('|----|---------|--------|----------------------------------|-----------------|--------|')
for (const row of rows) {
  if (row.pass) passed++
  console.log(`| ${row.id} | ${row.subject} | ${row.inputs} | ${row.reference} | ${row.output} | ${row.pass ? 'PASS' : 'FAIL'} |`)
}
console.log(`\n${passed}/${rows.length} curriculum validation cases PASS`)
process.exitCode = passed === rows.length ? 0 : 1
