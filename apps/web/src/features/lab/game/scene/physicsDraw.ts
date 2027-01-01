import { clamp, roundedRectPath, type Ctx2D } from './util'

export interface PhysicsReadout {
  voltage: number
  current: number
  power: boolean
}

export function drawBatteryDisplay(ctx: Ctx2D, w: number, h: number, readout: PhysicsReadout): void {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#061321'
  ctx.fillRect(0, 0, w, h)
  roundedRectPath(ctx, 8, 8, w - 16, h - 16, 18)
  ctx.strokeStyle = '#2f7fb8'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#7dd3fc'
  ctx.font = '700 30px "Segoe UI", sans-serif'
  ctx.fillText('DC POWER SUPPLY', 28, 44)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 92px "Segoe UI", sans-serif'
  ctx.fillText(`${readout.voltage.toFixed(1)} V`, 28, h * 0.48)
  ctx.fillStyle = readout.power ? '#4ade80' : '#f87171'
  ctx.font = '700 30px "Segoe UI", sans-serif'
  ctx.fillText(readout.power ? '● OUTPUT ON' : '○ OUTPUT OFF', 28, h - 42)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#cbd5e1'
  ctx.fillText(`${readout.current.toFixed(2)} A`, w - 28, h - 42)
  ctx.fillStyle = readout.power ? '#22c55e' : '#475569'
  ctx.beginPath()
  ctx.arc(w - 52, 46, 14, 0, Math.PI * 2)
  ctx.fill()
}

export function drawAmmeterFace(ctx: Ctx2D, w: number, h: number, readout: PhysicsReadout): void {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#06101c'
  ctx.fillRect(0, 0, w, h)
  roundedRectPath(ctx, 8, 8, w - 16, h - 16, 18)
  ctx.strokeStyle = '#3b5578'
  ctx.lineWidth = 6
  ctx.stroke()

  const cx = w * 0.5
  const cy = h * 0.7
  const radius = h * 0.46
  const a0 = Math.PI * 1.12
  const a1 = Math.PI * 1.88

  ctx.strokeStyle = '#93c5fd'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, radius, a0, a1)
  ctx.stroke()
  for (let index = 0; index <= 10; index += 1) {
    const angle = a0 + (a1 - a0) * (index / 10)
    const inner = radius - (index % 5 === 0 ? 24 : 12)
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner)
    ctx.lineTo(cx + Math.cos(angle) * (radius - 4), cy + Math.sin(angle) * (radius - 4))
    ctx.stroke()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#bfdbfe'
  ctx.font = '800 30px "Segoe UI", sans-serif'
  ctx.fillText('AMMETER  (A)', cx, h * 0.14)

  const value = clamp(readout.current / 1.5, 0, 1)
  const needleAngle = a0 + (a1 - a0) * value
  ctx.strokeStyle = '#f87171'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx + Math.cos(needleAngle) * (radius - 16), cy + Math.sin(needleAngle) * (radius - 16))
  ctx.stroke()
  ctx.fillStyle = '#e2e8f0'
  ctx.beginPath()
  ctx.arc(cx, cy, 10, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#0b1a2e'
  roundedRectPath(ctx, cx - 112, h * 0.8, 224, 46, 10)
  ctx.fill()
  ctx.strokeStyle = '#1e40af'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillStyle = '#7dd3fc'
  ctx.font = '800 32px "Consolas", monospace'
  ctx.fillText(`${readout.current.toFixed(2)} A`, cx, h * 0.8 + 24)
}
