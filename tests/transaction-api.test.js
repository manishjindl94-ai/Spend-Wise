const { test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const { ObjectId } = require('mongodb')

test('expense and income APIs support unified list and CRUD with an authenticated fixture', async (t) => {
  const userId = new ObjectId()
  const collections = { users: [{ _id: userId }], expenses: [], incomes: [] }
  function matches(row, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (value instanceof ObjectId) return String(row[key]) === String(value)
      if (value && typeof value === 'object') {
        if (value.$regex !== undefined) return new RegExp(value.$regex, value.$options).test(row[key])
        return (value.$gte === undefined || row[key] >= value.$gte) &&
          (value.$lt === undefined || row[key] < value.$lt) &&
          (value.$lte === undefined || row[key] <= value.$lte)
      }
      return row[key] === value
    })
  }
  function collection(name) {
    const rows = collections[name]
    const matching = filter => rows.filter(row => matches(row, filter))
    return {
      async findOne(filter) { return matching(filter)[0] || null },
      find(filter) {
        let result = matching(filter)
        return {
          sort() { result.sort((a, b) => b.date.localeCompare(a.date) || String(b._id).localeCompare(String(a._id))); return this },
          skip(n) { result = result.slice(n); return this },
          limit(n) { result = result.slice(0, n); return this },
          async toArray() { return result },
        }
      },
      async countDocuments(filter) { return matching(filter).length },
      aggregate(pipeline) {
        return { async toArray() { return [{ amount: matching(pipeline[0].$match).reduce((sum, row) => sum + row.amount, 0) }] } }
      },
      async insertOne(doc) { const _id = new ObjectId(); rows.push({ ...doc, _id }); return { insertedId: _id } },
      async findOneAndUpdate(filter, update) {
        const row = matching(filter)[0]
        return row ? Object.assign(row, update.$set) : null
      },
      async deleteOne(filter) {
        const index = rows.findIndex(row => matches(row, filter))
        if (index < 0) return { deletedCount: 0 }
        rows.splice(index, 1)
        return { deletedCount: 1 }
      },
    }
  }
  const dbModule = require('../database/mongo')
  const original = dbModule.getDb
  dbModule.getDb = () => ({ collection })
  t.after(() => { dbModule.getDb = original })
  const app = express()
  app.use(express.json())
  app.use((req, res, next) => { req.session = { userId: String(userId) }; next() })
  const { requireAuth } = require('../middleware/authMiddleware')
  app.use('/api/expenses', requireAuth, require('../routes/expenses'))
  app.use('/api/income', requireAuth, require('../routes/income'))
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise(resolve => server.close(resolve)))
  async function request(path, method = 'GET', body) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method, headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    return { status: response.status, body: await response.json() }
  }
  for (const [path, key, category] of [['/api/expenses', 'expense', 'Food'], ['/api/income', 'income', 'Salary']]) {
    const payload = { title: 'Monthly ' + key, amount: 25.5, category, date: '2025-03-01' }
    const created = await request(path, 'POST', payload)
    assert.equal(created.status, 201)
    const id = created.body[key].id
    const listed = await request(path + '?page=1&pageSize=10&search=Monthly&from=2025-03-01&to=2025-03-31')
    assert.equal(listed.status, 200)
    assert.equal(listed.body.total, 1)
    assert.equal((await request(path + '?page=1&pageSize=10&search=missing')).body.total, 0)
    const updated = await request(path + '/' + id, 'PUT', { ...payload, amount: 30 })
    assert.equal(updated.status, 200)
    assert.equal(updated.body[key].amount, 30)
    assert.equal((await request(path + '/' + id, 'DELETE')).status, 200)
    assert.equal((await request(path + '?page=1&pageSize=10')).body.total, 0)
  }
})
