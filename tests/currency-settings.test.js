const { test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const { ObjectId } = require('mongodb')

test('currency settings PUT updates the user preference with an in-memory database', async (t) => {
  const id = new ObjectId()
  const user = { _id: id, preferredCurrency: 'USD' }
  const database = require('../database/mongo')
  const originalGetDb = database.getDb
  database.getDb = () => ({
    collection(name) {
      assert.equal(name, 'users')
      return {
        async findOne(filter) { return String(filter._id) === String(id) ? user : null },
        async updateOne(filter, update) {
          if (String(filter._id) !== String(id)) return { matchedCount: 0 }
          assert.deepEqual(Object.keys(update.$set).sort(), ['preferredCurrency', 'updatedAt'])
          Object.assign(user, update.$set)
          return { matchedCount: 1 }
        },
      }
    },
  })
  t.after(() => { database.getDb = originalGetDb })
  const app = express()
  app.use(express.json())
  app.use((req, res, next) => { req.session = { userId: String(id) }; next() })
  const { requireAuth } = require('../middleware/authMiddleware')
  app.use('/api/settings', requireAuth, require('../routes/settings'))
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  t.after(() => new Promise(resolve => server.close(resolve)))
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preferredCurrency: 'AED' }),
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { preferredCurrency: 'AED' })
  assert.equal(user.preferredCurrency, 'AED')
})
