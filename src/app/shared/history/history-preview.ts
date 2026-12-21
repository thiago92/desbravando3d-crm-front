import { Injectable, signal } from '@angular/core';

export interface HistoryReference {
  type: string;
  id: string;
}

export interface HistoryEvent {
  id: string;
  reference: HistoryReference;
  occurredAt: string;
  actor: string;
  summary: string;
}

export const unidentifiedHistoryActor = 'Usuário não identificado';

export function createHistoryEvent(reference: HistoryReference, summary: string): HistoryEvent {
  return {
    id: crypto.randomUUID(),
    reference,
    occurredAt: new Date().toISOString(),
    actor: unidentifiedHistoryActor,
    summary,
  };
}

const vaseExampleEvents: HistoryEvent[] = [
  'Produto cadastrado',
  'Descrição atualizada',
  'Imagem principal adicionada',
  'Tamanho Pequeno cadastrado',
  'Tamanho Médio cadastrado',
  'Medidas do tamanho Médio atualizadas',
  'Foto adicionada à galeria',
  'Tamanho Grande cadastrado',
  'Preço do tamanho Grande atualizado',
  'Medidas personalizadas habilitadas',
  'Tamanho Extra cadastrado',
  'Consumo do tamanho Extra atualizado',
].map((summary, index) => ({
  id: `history-example-${index + 1}`,
  reference: { type: 'product', id: 'preview-1' },
  occurredAt: new Date(Date.UTC(2026, 10, index + 1, 14, 30)).toISOString(),
  actor: 'Usuário de exemplo',
  summary,
}));

@Injectable({ providedIn: 'root' })
export class HistoryPreview {
  private readonly events = signal<readonly HistoryEvent[]>([
    ...vaseExampleEvents,
    {
      id: 'history-example-contact-maria',
      reference: { type: 'contact', id: 'person:Maria Silva' },
      occurredAt: '2026-11-04T14:00:00.000Z',
      actor: 'Usuário de exemplo',
      summary: 'Contato cadastrado · Tipo Pessoa',
    },
    {
      id: 'history-example-contact-aurora',
      reference: { type: 'contact', id: 'store:Loja Aurora' },
      occurredAt: '2026-11-04T15:00:00.000Z',
      actor: 'Usuário de exemplo',
      summary: 'Contato cadastrado · Tipo Loja',
    },
    {
      id: 'history-example-consignment-010',
      reference: { type: 'consignment', id: '#C-010' },
      occurredAt: '2026-11-05T15:00:00.000Z',
      actor: 'Usuário de exemplo',
      summary: 'Consignação criada para Loja Aurora · 12 unidades de Vaso geométrico',
    },
    {
      id: 'history-example-order-014',
      reference: { type: 'order', id: 'order-preview-1' },
      occurredAt: '2026-11-05T14:00:00.000Z',
      actor: 'Usuário de exemplo',
      summary: 'Encomenda criada para Maria Silva · Em orçamento',
    },
    {
      id: 'history-example-red-filament',
      reference: { type: 'filament', id: 'filament-preview-1' },
      occurredAt: '2026-11-04T13:00:00.000Z',
      actor: 'Usuário de exemplo',
      summary: 'Filamento cadastrado com 500 g',
    },
    {
      id: 'history-example-stand',
      reference: { type: 'product', id: 'preview-2' },
      occurredAt: '2026-11-03T13:00:00.000Z',
      actor: 'Usuário de exemplo',
      summary: 'Suporte para celular cadastrado',
    },
  ]);

  list(reference: HistoryReference, page: number, pageSize: number, source = this.events()) {
    const events = source
      .filter((event) => event.reference.type === reference.type && event.reference.id === reference.id)
      .sort((first, second) => second.occurredAt.localeCompare(first.occurredAt));
    const start = (page - 1) * pageSize;
    return { events: events.slice(start, start + pageSize), total: events.length };
  }

  record(reference: HistoryReference, summary: string): void {
    const event = createHistoryEvent(reference, summary);
    this.events.update((events) => [event, ...events]);
  }
}
