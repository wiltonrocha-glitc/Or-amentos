import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function generateBudgetNumber(lastNumber: number, year: number) {
  const nextNumber = lastNumber + 1;
  return `${nextNumber.toString().padStart(3, '0')}/${year}`;
}
