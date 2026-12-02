const finite = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const round = (value) => Math.round(finite(value) * 100) / 100;
function calculateSummary({ income = 0, spent = 0, budget = 0, count = 0, month, year }) {
  const totalIncome = round(income), totalExpenses = round(spent), totalBudget = round(budget);
  const net = round(totalIncome - totalExpenses);
  const remaining = round(totalBudget - totalExpenses);
  return { month, year, income: totalIncome, spent: totalExpenses, budget: totalBudget, remaining, net, savingsRate: totalIncome > 0 ? round(net / totalIncome * 1000) / 10 : null, percent: totalBudget > 0 ? round(totalExpenses / totalBudget * 1000) / 10 : 0, count: Math.max(0, Math.trunc(finite(count))) };
}
module.exports = { calculateSummary, finite, round };
