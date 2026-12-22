const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateBalance, goalsWithBalances } = require('../lib/goalBalances');

test('goal balances use the opening amount and ledger with cent rounding', () => {
  assert.equal(calculateBalance(10, { contributed: 0.1 + 0.2, withdrawn: 2 }), 8.3);
  assert.equal(calculateBalance(undefined), 0);
});

test('report balances ignore stale caches and include only the requested goals', async () => {
  const goals = [{ _id: 'a', openingBalance: 20, savedAmount: 99 }, { _id: 'b', openingBalance: 5 }];
  let pipeline;
  const db = { collection(name) {
    assert.equal(name, 'savingsContributions');
    return { aggregate(stages) { pipeline = stages; return { toArray: async () => [
      { _id: { goalId: 'a', type: 'contribution' }, total: 12 },
      { _id: { goalId: 'a', type: 'withdrawal' }, total: 4 },
    ] }; } };
  } };
  const result = await goalsWithBalances(db, 'user', goals);
  assert.deepEqual(pipeline[0].$match, { userId: 'user', goalId: { $in: ['a', 'b'] } });
  assert.deepEqual(result.map((goal) => goal.savedAmount), [28, 5]);
  assert.equal(goals[0].savedAmount, 99);
});
