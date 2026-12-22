const round = (n) => Math.round(Number(n) * 100) / 100;

function calculateBalance(openingBalance, totals = {}) {
  return round((Number(openingBalance) || 0) + (Number(totals.contributed) || 0) - (Number(totals.withdrawn) || 0));
}

// Reports use the same ledger-derived balance as the goal screen, including
// older goals that may not have a cached savedAmount.
async function goalsWithBalances(db, userId, goals) {
  if (!goals.length) return goals;
  const rows = await db.collection('savingsContributions').aggregate([
    { $match: { userId, goalId: { $in: goals.map((goal) => goal._id) } } },
    { $group: { _id: { goalId: '$goalId', type: '$type' }, total: { $sum: '$amount' } } },
  ]).toArray();
  const totals = new Map();
  for (const row of rows) {
    const key = String(row._id.goalId);
    const entry = totals.get(key) || {};
    if (row._id.type === 'contribution') entry.contributed = row.total;
    if (row._id.type === 'withdrawal') entry.withdrawn = row.total;
    totals.set(key, entry);
  }
  return goals.map((goal) => ({ ...goal, savedAmount: calculateBalance(goal.openingBalance, totals.get(String(goal._id))) }));
}

module.exports = { calculateBalance, goalsWithBalances };
