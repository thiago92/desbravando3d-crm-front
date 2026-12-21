import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';
import { CashLedgerPreview } from './cash-ledger-preview';
import { Financeiro } from './financeiro';

describe('Financeiro', () => {
  it('mostra cobranças e atualiza os indicadores com recebimento parcial e despesa', async () => {
    await TestBed.configureTestingModule({ imports: [Financeiro], providers: [provideRouter([]), provideSpartanHlm()] }).compileComponents();
    const fixture = TestBed.createComponent(Financeiro);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = document.body;
    const ledger = TestBed.inject(CashLedgerPreview);
    const fill = async (selector: string, value: string) => {
      const input = root.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await fixture.whenStable();
    };
    expect(root.querySelector('[aria-label="Resumo financeiro"]')?.textContent).toContain('A receber agora');
    expect(root.querySelector('[aria-label="Registrar recebimento de #011"]')).not.toBeNull();
    await fill('#finance-from', '2026-11-01');
    await fill('#finance-to', '2026-11-30');
    root.querySelector<HTMLButtonElement>('[aria-label="Registrar recebimento de #011"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    await fill('#finance-receipt-amount', '10');
    await fill('#finance-receipt-date', '2026-11-12');
    root.querySelector<HTMLButtonElement>('[role="dialog"] button[type="submit"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(ledger.transactions()).toMatchObject([{ kind: 'receipt', amount: 10, reference: '#011' }]);
    expect(root.querySelector('[aria-label="Resumo financeiro"]')?.textContent).toContain('R$\u00a010,00');

    [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === '+ Registrar saída')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    await fill('#finance-movement-description', 'Compra de argolas');
    await fill('#finance-movement-category', 'Insumos');
    await fill('#finance-movement-amount', '4.5');
    await fill('#finance-movement-date', '2026-11-12');
    root.querySelector<HTMLButtonElement>('[role="dialog"] button[type="submit"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(ledger.transactions()).toHaveLength(2);
    expect(root.querySelector('[aria-label="Resumo financeiro"]')?.textContent).toContain('R$\u00a04,50');
    expect(root.querySelector('[aria-label="Resumo financeiro"]')?.textContent).toContain('R$\u00a05,50');

    [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Movimentações')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(root.querySelector('tbody')?.textContent).toContain('Compra de argolas');
    await fill('#finance-from', '2026-12-01');
    await fill('#finance-to', '2026-12-31');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(0);
    expect(root.querySelector('[aria-label="Resumo financeiro"]')?.textContent).toContain('A receber agora');
  });

  it('separa os lançamentos pessoais e da empresa e inclui ambos no histórico geral', async () => {
    await TestBed.configureTestingModule({ imports: [Financeiro], providers: [provideRouter([]), provideSpartanHlm()] }).compileComponents();
    const fixture = TestBed.createComponent(Financeiro);
    document.body.append(fixture.nativeElement);
    const root = document.body;
    const ledger = TestBed.inject(CashLedgerPreview);
    const refresh = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const fill = (id: string, value: string, event = 'input') => {
      const input = root.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event(event, { bubbles: true }));
    };
    const click = async (text: string) => {
      [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === text)!.click();
      await refresh();
    };
    const launch = async (kind: 'entrada' | 'saída', title: string, category: string, amount: string) => {
      await click(`+ Registrar ${kind}`);
      fill('finance-movement-scope', 'personal', 'change');
      fill('finance-movement-description', title);
      fill('finance-movement-category', category);
      fill('finance-movement-amount', amount);
      fill('finance-movement-date', '2026-11-12');
      await refresh();
      await click(`Salvar ${kind}`);
    };

    await refresh();
    fill('finance-from', '2026-11-01');
    fill('finance-to', '2026-11-30');
    await refresh();
    ledger.addExpense({ date: '2026-11-10', amount: 20, description: 'Manutenção da impressora', category: 'Manutenção', method: 'Pix' });
    await launch('entrada', 'Salário', 'Salários', '3000');
    await launch('entrada', 'Salário da esposa', 'Salários', '2500');
    await launch('saída', 'Conta de luz', 'Moradia', '160');
    expect(ledger.transactions().map(({ kind, scope }) => ({ kind, scope }))).toEqual([
      { kind: 'expense', scope: 'business' },
      { kind: 'receipt', scope: 'personal' },
      { kind: 'receipt', scope: 'personal' },
      { kind: 'expense', scope: 'personal' },
    ]);

    await click('Movimentações');
    expect(root.querySelectorAll('tbody tr')).toHaveLength(4);
    const summary = () => root.querySelector('[aria-label="Resumo financeiro"]')!.textContent;
    expect(summary()).toContain('R$\u00a05.320,00');

    fill('finance-scope', 'personal', 'change');
    await refresh();
    expect(root.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(root.querySelector('tbody')?.textContent).toContain('Salário da esposa');
    expect(summary()).toContain('R$\u00a05.340,00');

    fill('finance-scope', 'business', 'change');
    await refresh();
    expect(root.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(root.querySelector('tbody')?.textContent).toContain('Manutenção da impressora');
    expect(summary()).toContain('R$\u00a020,00');

    await click('Histórico geral');
    const history = root.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(history.querySelectorAll('tbody time[datetime]')).toHaveLength(4);
    expect(history.textContent).toContain('Usuário não identificado');
    expect(history.textContent).toContain('Entrada registrada · Pessoal · Salário da esposa');
    expect(history.textContent).toContain('Saída registrada · Empresa · Manutenção da impressora');
  });
});
