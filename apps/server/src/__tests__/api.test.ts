import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../app'

function uniqueEmail(): string {
  return `student-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`
}

async function registerUser() {
  const response = await request(app).post('/api/auth/register').send({
    name: 'Test Student',
    email: uniqueEmail(),
    password: 'secret123',
    subjects: ['chemistry'],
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

describe('auth', () => {
  it('registers, logs in and returns the current user', async () => {
    const email = uniqueEmail()

    const registered = await request(app).post('/api/auth/register').send({
      name: 'Aline',
      email,
      password: 'secret123',
    })
    expect(registered.status).toBe(201)
    expect(registered.body.data.user.email).toBe(email)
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
})

describe('experiments', () => {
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
