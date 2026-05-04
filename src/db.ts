import Dexie, { type Table } from 'dexie';
import { BudgetItem } from './types';

export class AppDatabase extends Dexie {
  budgets!: Table<BudgetItem>;

  constructor() {
    super('BudgetDatabase');
    this.version(1).stores({
      budgets: '++id, number, year, date, responsible, description' // Primary key and indexed fields
    });
  }
}

export const db = new AppDatabase();
