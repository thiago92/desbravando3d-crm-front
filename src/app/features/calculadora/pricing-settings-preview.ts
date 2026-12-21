import type { HistoryEvent } from '../../shared/history/history-preview';

export interface PricingPercentage {
  id: number;
  name: string;
  percentage: number;
}

export interface EnergySetting {
  id: number;
  tariffPerKwh: number;
  averagePowerW: number;
  createdAt: string;
  actor?: string;
}

export const percentagesStorageKey = 'crm-pricing-percentages-preview';
export const energyStorageKey = 'crm-energy-settings-preview';
const examplePercentages: PricingPercentage[] = [
  { id: 1, name: 'Lojas', percentage: 100 },
  { id: 2, name: 'Amigos', percentage: 300 },
  { id: 3, name: 'Padrão', percentage: 500 },
];
const exampleEnergy: EnergySetting = { id: 0, tariffPerKwh: 0.8, averagePowerW: 150, createdAt: '2000-01-01T00:00:00.000Z' };

export const marginHistoryType = 'pricing-margin';

export interface PricingSnapshot {
  percentages: PricingPercentage[];
  history: readonly HistoryEvent[];
}

export function readPricingSnapshot(): PricingSnapshot {
  try {
    const raw = localStorage.getItem(percentagesStorageKey);
    if (raw === null) return { percentages: [...examplePercentages], history: [] };
    const parsed: unknown = JSON.parse(raw);
    const stored = Array.isArray(parsed) ? { percentages: parsed } : parsed;
    if (!stored || typeof stored !== 'object') return { percentages: [], history: [] };

    const percentages = 'percentages' in stored && Array.isArray(stored.percentages) ? stored.percentages : [];
    const history = 'history' in stored && Array.isArray(stored.history) ? stored.history : [];

    return {
      percentages: percentages.filter((item): item is PricingPercentage =>
        typeof item?.id === 'number' && Number.isSafeInteger(item.id) &&
        typeof item?.name === 'string' && item.name.trim().length > 0 &&
        typeof item?.percentage === 'number' && Number.isFinite(item.percentage) && item.percentage >= 0,
      ),
      history: history.filter((event): event is HistoryEvent =>
        typeof event?.id === 'string' && event.reference?.type === marginHistoryType &&
        typeof event.reference.id === 'string' &&
        typeof event.occurredAt === 'string' && Number.isFinite(Date.parse(event.occurredAt)) &&
        typeof event.actor === 'string' && typeof event.summary === 'string',
      ),
    };
  } catch {
    return { percentages: [], history: [] };
  }
}

export function readPercentages(): PricingPercentage[] {
  return readPricingSnapshot().percentages;
}

export function readEnergySettings(): EnergySetting[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(energyStorageKey) ?? JSON.stringify([exampleEnergy]));
    if (!Array.isArray(stored)) return [];
    return stored.filter((item): item is EnergySetting =>
      typeof item?.id === 'number' && Number.isSafeInteger(item.id) &&
      typeof item?.tariffPerKwh === 'number' && Number.isFinite(item.tariffPerKwh) && item.tariffPerKwh > 0 &&
      typeof item?.averagePowerW === 'number' && Number.isFinite(item.averagePowerW) && item.averagePowerW > 0 &&
      typeof item?.createdAt === 'string' && !Number.isNaN(Date.parse(item.createdAt)),
    );
  } catch {
    return [];
  }
}

export function latestEnergySetting(): EnergySetting | null {
  return [...readEnergySettings()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)[0] ?? null;
}
