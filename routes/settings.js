const express = require('express')
const { getDb, userRef } = require('../database/mongo')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()
const SUPPORTED_CURRENCIES = Object.freeze(['USD', 'INR', 'EUR', 'GBP', 'AED', 'JPY', 'CAD', 'AUD'])

function validatePreferredCurrency(value) {
  return typeof value === 'string' && SUPPORTED_CURRENCIES.includes(value)
    ? value
    : null
}

router.put('/', asyncHandler(async (req, res) => {
  const preferredCurrency = validatePreferredCurrency(req.body?.preferredCurrency)
  if (!preferredCurrency) return res.status(400).json({ error: 'Choose a supported currency.' })
  const result = await getDb().collection('users').updateOne(
    { _id: userRef(req.session.userId) },
    { $set: { preferredCurrency, updatedAt: new Date() } },
  )
  if (!result.matchedCount) return res.status(404).json({ error: 'Account not found.' })
  res.json({ preferredCurrency })
}))

module.exports = router
module.exports.SUPPORTED_CURRENCIES = SUPPORTED_CURRENCIES
module.exports.validatePreferredCurrency = validatePreferredCurrency
