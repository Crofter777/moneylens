// Centralized category lists used by both Budgets and Transactions
// Keep display labels Title Cased. Persisted value is the same string.

export const incomeCategories = [
  "Salary",
  "Freelance",
  "Investment",
  "Gift",
  "Other",
] as const;

export const expenseCategories = [
  "Groceries",
  "Utilities",
  "Rent/Mortgage",
  "Transport",
  "Entertainment",
  "Dining Out",
  "Shopping",
  "Healthcare",
  "Education",
  "Travel",
  "Personal Care",
  "Subscriptions",
  "Gifts",
  "Insurance",
  "Debt Payment",
  "Other",
] as const;

export type IncomeCategory = typeof incomeCategories[number];
export type ExpenseCategory = typeof expenseCategories[number];
