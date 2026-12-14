export type Transaction = { id: string; kind: 'income' | 'expense'; name: string; amount: number; date: string }
export type Commitment = { id: string; name: string; amount: number; date: string; icon: 'car' | 'energy' | 'cart' | 'other'; recurrence?: 'monthly' | 'biweekly' }
