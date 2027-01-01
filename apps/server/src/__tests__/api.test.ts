import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../app'
import { env } from '../config/env'
import { getStore } from '../store'

function uniqueEmail(): string {
  return `student-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`
}

async function registerUser() {
  const schoolCode = await getStore().schoolCodes.create(
    'Test School',
    `BZ-TEST-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
  )
  const response = await request(app).post('/api/auth/register').send({
    name: 'Test Student',
    email: uniqueEmail(),
    password: 'secret123',
    schoolCode: schoolCode.code,
  })
  return response
}

describe('health and catalog', () => {
  it('reports health', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body.data.status).toBe('ok')
  })

  it('returns subjects and chemistry items', async () => {
    const subjects = await request(app).get('/api/catalog/subjects')
    expect(subjects.status).toBe(200)
    expect(subjects.body.data).toHaveLength(3)

    const items = await request(app).get('/api/catalog/items?subject=chemistry')
    expect(items.status).toBe(200)
    expect(items.body.data.length).toBeGreaterThan(0)
    for (const item of items.body.data) {
      expect(item.subject).toBe('chemistry')
      expect(Array.isArray(item.propertySchema)).toBe(true)
    }
    const beaker = items.body.data.find((item: { id: string }) => item.id === 'beaker')
    const contents = beaker?.propertySchema.find(
      (field: { key: string }) => field.key === 'contents',
    )
    expect(contents?.options).toEqual(
      expect.arrayContaining([
        'hydrochloric-acid',
        'sulfuric-acid',
        'nitric-acid',
        'acetic-acid',
        'sodium-hydroxide',
        'potassium-hydroxide',
        'ammonia',
      ]),
    )
  })

  it('rejects an unknown subject', async () => {
    const response = await request(app).get('/api/catalog/items?subject=geology')
    expect(response.status).toBe(400)
  })
})

describe('CORS', () => {
  it('allows the production app origin to access the API with credentials', async () => {
    const response = await request(app)
      .options('/api/health')
      .set('Origin', 'https://bz-virtual-lab-rwanda.vercel.app')
      .set('Access-Control-Request-Method', 'GET')

    expect(response.status).toBe(204)
    expect(response.headers['access-control-allow-origin']).toBe(
      'https://bz-virtual-lab-rwanda.vercel.app',
    )
    expect(response.headers['access-control-allow-credentials']).toBe('true')
  })
})

describe('auth', () => {
  it('registers, logs in and returns the current user', async () => {
    const email = uniqueEmail()

    const registered = await request(app).post('/api/auth/register').send({
      name: 'Aline',
      email,
      password: 'secret123',
      role: 'admin',
    })
    expect(registered.status).toBe(201)
    expect(registered.body.data.user.email).toBe(email)
    expect(registered.body.data.user.role).toBe('student')
    expect(registered.body.data.token).toBeTruthy()

    const loggedIn = await request(app).post('/api/auth/login').send({ email, password: 'secret123' })
    expect(loggedIn.status).toBe(200)

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loggedIn.body.data.token}`)
    expect(me.status).toBe(200)
    expect(me.body.data.user.name).toBe('Aline')
  })

  it('rejects duplicate emails and bad passwords', async () => {
    const email = uniqueEmail()
    await request(app).post('/api/auth/register').send({ name: 'Dup', email, password: 'secret123' })
    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dup', email, password: 'secret123' })
    expect(duplicate.status).toBe(409)

    const badLogin = await request(app).post('/api/auth/login').send({ email, password: 'wrong' })
    expect(badLogin.status).toBe(401)
  })

  it('requires a token for /me', async () => {
    const response = await request(app).get('/api/auth/me')
    expect(response.status).toBe(401)
  })

  it('grants access for active school codes and rejects invalid ones', async () => {
    const schoolCode = await getStore().schoolCodes.create(
      'Kigali School',
      `KGL-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    )
    const registered = await request(app).post('/api/auth/register').send({
      name: 'School Student',
      email: uniqueEmail(),
      password: 'secret123',
      schoolCode: schoolCode.code.toLowerCase(),
    })
    expect(registered.status).toBe(201)

    const status = await request(app)
      .get('/api/billing/status')
      .set('Authorization', `Bearer ${registered.body.data.token}`)
    expect(status.body.data).toMatchObject({
      hasAccess: true,
      method: 'school',
      schoolName: 'Kigali School',
    })

    const secondStudent = await request(app).post('/api/auth/register').send({
      name: 'Another Student',
      email: uniqueEmail(),
      password: 'secret123',
    })
    const applied = await request(app)
      .post('/api/billing/school-code')
      .set('Authorization', `Bearer ${secondStudent.body.data.token}`)
      .send({ code: schoolCode.code.toLowerCase() })
    expect(applied.status).toBe(200)
    expect(applied.body.data.hasAccess).toBe(true)

    await getStore().schoolCodes.deactivate(schoolCode.id)
    const revoked = await request(app)
      .get('/api/billing/status')
      .set('Authorization', `Bearer ${registered.body.data.token}`)
    expect(revoked.body.data.hasAccess).toBe(false)

    const invalid = await request(app).post('/api/auth/register').send({
      name: 'No Code Student',
      email: uniqueEmail(),
      password: 'secret123',
      schoolCode: 'NOT-A-REAL-CODE',
    })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe('INVALID_SCHOOL_CODE')
  })

  it('provisions a school administrator and restricts code management to their school', async () => {
    const previousKey = env.schoolAdminApiKey
    const schoolName = `Admin School ${Date.now()}`
    env.schoolAdminApiKey = 'test-admin-key'
    try {
      const unauthorized = await request(app).post('/api/auth/admin/school').send({
        name: 'School Admin',
        email: uniqueEmail(),
        password: 'secret123',
        schoolName,
      })
      expect(unauthorized.status).toBe(401)

      const provisioned = await request(app)
        .post('/api/auth/admin/school')
        .set('X-School-Admin-Key', 'test-admin-key')
        .send({
          name: 'School Admin',
          email: uniqueEmail(),
          password: 'secret123',
          schoolName,
        })
      expect(provisioned.status).toBe(201)
      expect(provisioned.body.data.user).toMatchObject({
        role: 'admin',
        schoolName,
      })

      const token = provisioned.body.data.token as string
      const created = await request(app)
        .post('/api/billing/admin/school-codes')
        .set('Authorization', `Bearer ${token}`)
        .send({ maxUses: 2, expiresAt: '2099-01-01T00:00:00.000Z' })
      expect(created.status).toBe(201)
      expect(created.body.data.code).toMatch(/^BZ-[A-F0-9]{24}$/)
      expect(created.body.data.schoolName).toBe(schoolName)
      expect(created.body.data).toMatchObject({ maxUses: 2, usedCount: 0 })

      const listed = await request(app)
        .get('/api/billing/admin/school-codes')
        .set('Authorization', `Bearer ${token}`)
      expect(listed.status).toBe(200)
      expect(listed.body.data).toHaveLength(1)
      expect(listed.body.data[0].schoolName).toBe(schoolName)

      const otherSchoolCode = await getStore().schoolCodes.create(
        'Other School',
        `BZ-OTHER-${Date.now()}`,
      )
      const forbidden = await request(app)
        .post(`/api/billing/admin/school-codes/${otherSchoolCode.id}/deactivate`)
        .set('Authorization', `Bearer ${token}`)
      expect(forbidden.status).toBe(403)
    } finally {
      env.schoolAdminApiKey = previousKey
    }
  })

  it('enforces school code expiry and seat limits', async () => {
    const expired = await getStore().schoolCodes.create('Expiry School', `BZ-EXP-${Date.now()}`, {
      expiresAt: '2000-01-01T00:00:00.000Z',
    })
    expect(await getStore().schoolCodes.findActiveByCode(expired.code)).toBeNull()

    const limited = await getStore().schoolCodes.create('Limited School', `BZ-LIMIT-${Date.now()}`, {
      maxUses: 1,
    })
    const first = await request(app).post('/api/auth/register').send({
      name: 'First Student',
      email: uniqueEmail(),
      password: 'secret123',
      schoolCode: limited.code,
    })
    expect(first.status).toBe(201)

    const second = await request(app).post('/api/auth/register').send({
      name: 'Second Student',
      email: uniqueEmail(),
      password: 'secret123',
      schoolCode: limited.code,
    })
    expect(second.status).toBe(400)
    expect(second.body.error.code).toBe('INVALID_SCHOOL_CODE')
  })

  it('activates a month only once when a payment is confirmed', async () => {
    const registered = await request(app).post('/api/auth/register').send({
      name: 'Paid Student',
      email: uniqueEmail(),
      password: 'secret123',
    })
    const userId = registered.body.data.user.id as string
    const payment = await getStore().payments.create(userId, 'mtn', '250781234567')

    const first = await getStore().payments.complete(payment.id)
    const second = await getStore().payments.complete(payment.id)
    expect(first?.payment.status).toBe('successful')
    expect(second?.paidUntil).toBe(first?.paidUntil)

    const status = await request(app)
      .get('/api/billing/status')
      .set('Authorization', `Bearer ${registered.body.data.token}`)
    expect(status.body.data.hasAccess).toBe(true)
    expect(status.body.data.method).toBe('subscription')
  })
})

describe('experiments', () => {
  it('gives new accounts a free trial then blocks after it expires', async () => {
    const registered = await request(app).post('/api/auth/register').send({
      name: 'Unpaid Student',
      email: uniqueEmail(),
      password: 'secret123',
    })
    const token = registered.body.data.token as string
    const userId = registered.body.data.user.id as string

    const status = await request(app)
      .get('/api/billing/status')
      .set('Authorization', `Bearer ${token}`)
    expect(status.body.data.onTrial).toBe(true)
    expect(status.body.data.method).toBe('trial')
    expect(status.body.data.trialDaysRemaining).toBeGreaterThanOrEqual(Math.max(1, env.trialDays - 1))

    const allowed = await request(app)
      .get('/api/experiments')
      .set('Authorization', `Bearer ${token}`)
    expect(allowed.status).toBe(200)

    await getStore().access.startTrial(userId, new Date(Date.now() - 1000).toISOString())

    const response = await request(app)
      .get('/api/experiments')
      .set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(402)
    expect(response.body.error.code).toBe('SUBSCRIPTION_REQUIRED')
  })

  it('creates, lists, updates and deletes an experiment', async () => {
    const registered = await registerUser()
    const token = registered.body.data.token as string

    const created = await request(app)
      .post('/api/experiments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Acid base test',
        subject: 'chemistry',
        items: [
          {
            id: 'item-1',
            typeId: 'beaker',
            label: 'Beaker A',
            position: { x: 40, y: 60 },
            rotation: 0,
            props: { volume: 50, contents: 'hydrochloric-acid' },
          },
        ],
        connections: [],
      })
    expect(created.status).toBe(201)
    const experimentId = created.body.data.id as string
    expect(created.body.data.ownerId).toBe(registered.body.data.user.id)

    const listed = await request(app)
      .get('/api/experiments')
      .set('Authorization', `Bearer ${token}`)
    expect(listed.status).toBe(200)
    expect(listed.body.data).toHaveLength(1)

    const updated = await request(app)
      .patch(`/api/experiments/${experimentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Renamed experiment' })
    expect(updated.status).toBe(200)
    expect(updated.body.data.name).toBe('Renamed experiment')

    const removed = await request(app)
      .delete(`/api/experiments/${experimentId}`)
      .set('Authorization', `Bearer ${token}`)
    expect(removed.status).toBe(204)

    const missing = await request(app)
      .get(`/api/experiments/${experimentId}`)
      .set('Authorization', `Bearer ${token}`)
    expect(missing.status).toBe(404)
  })

  it('isolates experiments between users', async () => {
    const first = await registerUser()
    const second = await registerUser()

    const created = await request(app)
      .post('/api/experiments')
      .set('Authorization', `Bearer ${first.body.data.token}`)
      .send({ name: 'Private', subject: 'physics', items: [], connections: [] })
    expect(created.status).toBe(201)

    const list = await request(app)
      .get('/api/experiments')
      .set('Authorization', `Bearer ${second.body.data.token}`)
    expect(list.status).toBe(200)
    expect(list.body.data).toHaveLength(0)
  })
})
