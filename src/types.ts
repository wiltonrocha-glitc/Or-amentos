export interface Supplier {
  name: string;
  price: number;
}

export interface BudgetItem {
  id: string;
  number: string; // Format: 001/2026
  year: number;
  date: string;
  time: string;
  responsible: string;
  buyer: string;
  sede: string;
  purpose: string;
  description: string;
  unit: string;
  quantity: number;
  suppliers: [Supplier, Supplier, Supplier];
  totalValue: number;
  winningSupplierIndex: number;
}

export interface BudgetState {
  budgets: BudgetItem[];
  lastNumber: number;
  lastYear: number;
}
