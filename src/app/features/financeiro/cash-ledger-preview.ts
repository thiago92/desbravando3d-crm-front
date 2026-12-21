import { Injectable, inject, signal } from '@angular/core';
import { HistoryPreview } from '../../shared/history/history-preview';
import { formatCalendarDate, formatMoney } from '../../shared/utils/presentation';

export const cashHistoryReference = { type: 'finance', id: 'ledger' };
export const cashScopeLabels = { business: 'Empresa', personal: 'Pessoal' } as const;
export type CashScope = keyof typeof cashScopeLabels;

export type PaymentMethodPreview = 'Pix' | 'Dinheiro' | 'Cartão' | 'Transferência' | 'Outro' | 'Não informado';
export type CashEntryPreview = {
  id: string;
  date: string;
  kind: 'receipt' | 'expense';
  scope?: CashScope;
  amount: number;
  description: string;
  origin: 'order' | 'consignment' | 'expense' | 'manual';
  reference: string | null;
  party: string | null;
  method: PaymentMethodPreview;
  category: string | null;
  note: string | null;
  purchase?: { filamentId: string; filamentName: string; quantityGrams: number; pricePerKg: number };
};
export type CashResult = { saved: CashEntryPreview } | { error: string };

type ManualMovement = {
  date: string;
  amount: number;
  description: string;
  category: string;
  method: PaymentMethodPreview;
  note?: string | null;
  purchase?: CashEntryPreview['purchase'];
};

const cents = (value: number): number => Math.round(value * 100) / 100;
export const validMoney = (value: number): boolean => Number.isFinite(value) && value > 0 && Number.isSafeInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
export const validCashDate = (date: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}` === date;
};

@Injectable({ providedIn: 'root' })
export class CashLedgerPreview {
  private readonly history = inject(HistoryPreview);
  private readonly entries = signal<readonly CashEntryPreview[]>([]);
  readonly transactions = this.entries.asReadonly();

  addReceipt(input: { date: string; amount: number; origin: 'order' | 'consignment'; reference: string; party: string; method: PaymentMethodPreview; note?: string | null }): CashResult {
    if (!validMoney(input.amount)) return { error: 'Informe um valor maior que zero, com até duas casas decimais.' };
    if (!validCashDate(input.date)) return { error: 'Informe uma data válida para o recebimento.' };
    const saved: CashEntryPreview = {
      id: crypto.randomUUID(), date: input.date, kind: 'receipt', scope: 'business', amount: cents(input.amount),
      description: input.origin === 'order' ? 'Recebimento de encomenda' : 'Repasse de consignado',
      origin: input.origin, reference: input.reference, party: input.party, method: input.method,
      category: null, note: input.note?.trim() || null,
    };
    return this.append(saved);
  }

  addExpense(input: ManualMovement): CashResult {
    return this.addMovement('expense', input);
  }

  addMovement(kind: CashEntryPreview['kind'], input: ManualMovement, scope: CashScope = 'business'): CashResult {
    const description = input.description.trim();
    const category = input.category.trim();
    if (!description || !category) return { error: 'Informe a descrição e a categoria do lançamento.' };
    if (!validMoney(input.amount)) return { error: 'Informe um valor maior que zero, com até duas casas decimais.' };
    if (!validCashDate(input.date)) return { error: 'Informe uma data válida para o lançamento.' };
    const saved: CashEntryPreview = {
      id: crypto.randomUUID(), date: input.date, kind, scope, amount: cents(input.amount),
      description, origin: kind === 'expense' ? 'expense' : 'manual', reference: null, party: null, method: input.method,
      category, note: input.note?.trim() || null, purchase: input.purchase,
    };
    return this.append(saved);
  }

  private append(saved: CashEntryPreview): CashResult {
    this.entries.update((entries) => [...entries, saved]);
    const direction = saved.kind === 'receipt' ? 'Entrada' : 'Saída';
    const details = [
      `${direction} registrada`, cashScopeLabels[saved.scope ?? 'business'], saved.description, formatMoney(saved.amount),
      formatCalendarDate(saved.date), saved.category, saved.reference, saved.method,
    ];
    this.history.record(cashHistoryReference, details.filter(Boolean).join(' · '));
    return { saved };
  }
}
