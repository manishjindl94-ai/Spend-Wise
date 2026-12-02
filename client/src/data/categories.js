import { Utensils, Bus, ShoppingBag, GraduationCap, Clapperboard, HeartPulse, Ellipsis, Landmark, Wallet, House } from 'lucide-react'

// Canonical expense and income categories matching the Express backend.
export const EXPENSE_CATEGORIES = ['Food', 'Transportation', 'Shopping', 'Education', 'Entertainment', 'Healthcare', 'Other']

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investments', 'Rental Income', 'Other']

export const INCOME_ONLY_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investments', 'Rental Income']

export const CATEGORIES = {
  Food: { icon: Utensils, color: 'var(--chart-purple)' },
  Transportation: { icon: Bus, color: 'var(--chart-cyan)' },
  Shopping: { icon: ShoppingBag, color: 'var(--chart-pink)' },
  Education: { icon: GraduationCap, color: 'var(--chart-yellow)' },
  Entertainment: { icon: Clapperboard, color: 'var(--chart-green)' },
  Healthcare: { icon: HeartPulse, color: 'var(--expense)' },
  Other: { icon: Ellipsis, color: 'var(--brand-lavender)' },
  Income: { icon: Landmark, color: 'var(--income)' },
  Salary: { icon: Landmark, color: 'var(--income)' },
  Freelance: { icon: Wallet, color: 'var(--chart-cyan)' },
  Business: { icon: ShoppingBag, color: 'var(--chart-purple)' },
  Investments: { icon: Landmark, color: 'var(--chart-yellow)' },
  'Rental Income': { icon: House, color: 'var(--chart-pink)' },
}

export function isExpenseCategory(category) {
  return EXPENSE_CATEGORIES.includes(category)
}

export function normalizeExpenseCategory(category) {
  return isExpenseCategory(category) ? category : 'Other'
}
