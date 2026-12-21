import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { EnergySettings } from './energy-settings/energy-settings';
import { PrintCalculator } from './print-calculator/print-calculator';
import { RecordHistoryDialog } from '../../shared/components/record-history-dialog/record-history-dialog';
import { createHistoryEvent } from '../../shared/history/history-preview';
import { PricingPercentage, PricingSnapshot, marginHistoryType, percentagesStorageKey, readPricingSnapshot } from './pricing-settings-preview';

const percentageFormat = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 21 });

function describeMarginSave(entry: PricingPercentage, previous?: PricingPercentage): string {
  const percentage = percentageFormat.format(entry.percentage);
  if (!previous) return `Margem “${entry.name}” cadastrada com ${percentage}%`;

  const changes: string[] = [];
  if (previous.name !== entry.name) changes.push(`Nome de “${previous.name}” para “${entry.name}”`);
  if (previous.percentage !== entry.percentage) changes.push(`Percentual de ${percentageFormat.format(previous.percentage)}% para ${percentage}%`);
  return changes.join(' · ');
}

@Component({
  selector: 'app-calculadora',
  imports: [FormsModule, EnergySettings, PrintCalculator, RecordHistoryDialog, HlmButton, HlmInput, ...HlmTableImports],
  templateUrl: './calculadora.html',
})
export class Calculadora {
  private readonly snapshot = signal(readPricingSnapshot());
  protected readonly percentages = computed(() => this.snapshot().percentages);
  protected readonly events = computed(() => this.snapshot().history);
  protected readonly marginHistoryType = marginHistoryType;
  protected readonly editingId = signal<number | null>(null);
  protected readonly error = signal('');
  protected name = '';
  protected percentage: number | null = null;

  protected save(): void {
    const name = this.name.trim();
    const percentage = Number(this.percentage);
    if (!name || this.percentage === null || !Number.isFinite(percentage) || percentage < 0) {
      this.error.set('Informe um nome e um percentual maior ou igual a zero.');
      return;
    }
    if (this.percentages().some((item) => item.id !== this.editingId() && item.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
      this.error.set('Já existe um percentual com esse nome.');
      return;
    }

    const { percentages: entries, history } = this.snapshot();
    const editingId = this.editingId();
    const previous = entries.find((item) => item.id === editingId);
    if (editingId !== null && !previous) {
      this.error.set('Esta margem não está mais disponível.');
      return;
    }

    const id = editingId ?? Math.max(0, ...entries.map((item) => item.id)) + 1;
    const entry = { id, name, percentage };
    const summary = describeMarginSave(entry, previous);
    const next: PricingSnapshot = {
      percentages: previous ? entries.map((item) => item.id === id ? entry : item) : [...entries, entry],
      history: summary ? [createHistoryEvent({ type: marginHistoryType, id: String(id) }, summary), ...history] : history,
    };

    this.snapshot.set(next);
    this.cancel();
    this.persist(next);
  }

  protected edit(item: PricingPercentage): void {
    this.editingId.set(item.id);
    this.name = item.name;
    this.percentage = item.percentage;
    this.error.set('');
  }

  protected cancel(): void {
    this.editingId.set(null);
    this.name = '';
    this.percentage = null;
    this.error.set('');
  }

  private persist(snapshot: PricingSnapshot): void {
    try {
      localStorage.setItem(percentagesStorageKey, JSON.stringify(snapshot));
    } catch {
      this.error.set('O navegador não permitiu salvar os dados. Eles ficarão disponíveis apenas nesta visita.');
    }
  }
}
