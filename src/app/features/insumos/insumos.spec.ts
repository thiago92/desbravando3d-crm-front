import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';
import { Insumos } from './insumos';
import { FilamentsPreview } from './filaments-preview';
import { CashLedgerPreview } from '../financeiro/cash-ledger-preview';

describe('Insumos', () => {
  let fixture: ComponentFixture<Insumos>;
  const root = () => document.body;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Insumos], providers: [provideSpartanHlm()] }).compileComponents();
    fixture = TestBed.createComponent(Insumos);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  async function click(text: string): Promise<void> {
    [...root().querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === text)!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function fill(id: string, value: string): Promise<void> {
    const input = root().querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openActions(name: string, keyboard = false): Promise<HTMLButtonElement> {
    const trigger = root().querySelector<HTMLButtonElement>(`[aria-label="Ações de ${name}"]`)!;
    trigger.focus();
    if (keyboard) {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', keyCode: 40, bubbles: true }));
    } else {
      trigger.click();
    }
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return trigger;
  }

  async function editFirst(): Promise<void> {
    await openActions('Filamento vermelho');
    await click('Editar estoque');
  }

  it('mostra o saldo atual e soma somente a quantidade adicionada, atualizando o preço', async () => {
    await editFirst();
    expect(root().querySelector('[role="dialog"]')?.textContent).toContain('Saldo atual: 500 g');
    await fill('filament-quantity', '1000');
    expect(root().querySelector('[data-balance-preview]')?.textContent).toContain('1.500 g');
    await fill('filament-price', '130');
    const form = root().querySelector('form')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(TestBed.inject(FilamentsPreview).filaments()[0]).toMatchObject({ balanceGrams: 1500, pricePerKg: 130 });
    expect(root().querySelector('[role="dialog"]')).toBeNull();
    expect(root().querySelector('tbody tr')?.textContent).toContain('1.500 g');
    expect(root().querySelector('tbody tr')?.textContent).toContain('130,00');
    const trigger = await openActions('Filamento vermelho', true);
    expect(document.activeElement?.textContent).toBe('Registrar compra');
    expect([...root().querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual([
      'Registrar compra', 'Editar estoque', 'Histórico',
    ]);
    await click('Histórico');
    const history = root().querySelector('[role="dialog"]')!;
    expect(root().querySelector('[role="menu"]')).toBeNull();
    expect(history.textContent).toContain('Filamento vermelho');
    expect([...history.querySelectorAll('tbody tr')].map((row) => row.lastElementChild?.textContent)).toEqual([
      'Saldo de 500 g para 1.500 g · Preço por kg de R$\u00a0120,00 para R$\u00a0130,00', 'Filamento cadastrado com 500 g',
    ]);

    history.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root().querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('limpa a quantidade ao mudar de operação, permite corrigir para zero e cancelar sem salvar', async () => {
    await editFirst();
    await fill('filament-quantity', '1000');
    await click('Corrigir saldo total');
    expect(root().querySelector<HTMLInputElement>('#filament-quantity')?.value).toBe('');
    await fill('filament-quantity', '0');
    expect(root().querySelector('[data-balance-preview]')?.textContent).toContain('0 g');
    await click('Cancelar');
    expect(TestBed.inject(FilamentsPreview).filaments()[0].balanceGrams).toBe(500);
    await editFirst();
    await click('Corrigir saldo total');
    await fill('filament-quantity', '0');
    await click('Salvar alterações');
    expect(TestBed.inject(FilamentsPreview).filaments()[0].balanceGrams).toBe(0);
  });

  it('cadastra um filamento, pesquisa por cor sem acentos e bloqueia cadastros duplicados', async () => {
    await click('+ Cadastrar filamento');
    await fill('filament-name', 'Filamento azul');
    await fill('filament-material', 'PLA');
    await fill('filament-color', 'Azul');
    await fill('filament-price', '125.50');
    await fill('filament-quantity', '1000');
    await click('Cadastrar filamento');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(4);
    await fill('filament-search', 'AZÚL');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(1);
    expect(root().querySelector('tbody tr')?.textContent).toContain('Filamento azul');
    await fill('filament-search', 'inexistente');
    expect(root().textContent).toContain('Nenhum filamento encontrado');
    await click('Limpar pesquisa');
    await click('+ Cadastrar filamento');
    await fill('filament-name', 'Outro azul');
    await fill('filament-material', 'pla');
    await fill('filament-color', 'azul');
    await fill('filament-price', '135');
    await fill('filament-quantity', '500');
    await click('Cadastrar filamento');
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('Já existe um filamento');
    expect(TestBed.inject(FilamentsPreview).filaments()).toHaveLength(4);
  });

  it('mantém o estoque ao atualizar apenas o preço e permite fechar por Escape', async () => {
    await editFirst();
    await fill('filament-price', '140');
    await click('Salvar alterações');
    expect(TestBed.inject(FilamentsPreview).filaments()[0]).toMatchObject({ balanceGrams: 500, pricePerKg: 140 });
    await editFirst();
    await fill('filament-quantity', '200');
    root().querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root().querySelector('[role="dialog"]')).toBeNull();
    expect(TestBed.inject(FilamentsPreview).filaments()[0].balanceGrams).toBe(500);
  });

  it('registra a compra pelo menu do filamento e mostra a saída financeira e o histórico', async () => {
    await openActions('Filamento vermelho');
    await click('Registrar compra');
    expect(root().querySelector<HTMLInputElement>('#purchase-price-kg')?.value).toBe('120');
    expect(root().querySelector<HTMLSelectElement>('#purchase-filament')?.value).toBe('filament-preview-1');
    await fill('purchase-quantity-kg', '1');
    await fill('purchase-price-kg', '130');
    await fill('purchase-date', '2026-11-16');
    expect(root().querySelector('[role="dialog"]')?.textContent).toContain('R$\u00a0130,00');
    const purchaseForm = root().querySelector('form')!;
    purchaseForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    purchaseForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(TestBed.inject(FilamentsPreview).filaments()[0]).toMatchObject({ balanceGrams: 1500, pricePerKg: 130 });
    const expenses = TestBed.inject(CashLedgerPreview).transactions();
    expect(expenses).toHaveLength(1);
    expect(expenses[0]).toMatchObject({ kind: 'expense', amount: 130, category: 'Insumos', date: '2026-11-16', purchase: { filamentId: 'filament-preview-1', quantityGrams: 1000, pricePerKg: 130 } });
    expect(root().querySelector('[aria-labelledby="filament-purchases-heading"]')?.textContent).toContain('1 kg');
    await openActions('Filamento vermelho');
    await click('Histórico');
    const history = root().querySelector('[role="dialog"]')!;
    expect(history.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(history.querySelector('tbody tr')?.textContent).toContain('Compra registrada · 1.000 g adicionados');
  });

  it('mostra edição e histórico no menu dos insumos por unidade', async () => {
    await click('+ Cadastrar insumo por unidade');
    await fill('unit-name', 'Argola');
    await fill('unit-price', '0.50');
    await fill('unit-quantity', '20');
    await click('Cadastrar insumo');
    await openActions('Argola');
    expect([...root().querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)).toEqual([
      'Editar estoque', 'Histórico',
    ]);
    await click('Editar estoque');
    expect(root().querySelector<HTMLInputElement>('#unit-name')?.value).toBe('Argola');
    await click('Cancelar');
    await openActions('Argola');
    await click('Histórico');
    const history = root().querySelector('[role="dialog"]')!;
    expect(history.textContent).toContain('Argola');
    expect(history.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(history.querySelector('tbody tr')?.textContent).toContain('Insumo cadastrado');
  });

  it('não altera estoque nem caixa quando a compra separada é inválida', async () => {
    await click('+ Registrar compra');
    const select = root().querySelector<HTMLSelectElement>('#purchase-filament')!;
    select.value = 'filament-preview-1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    await fill('purchase-quantity-kg', '1');
    await fill('purchase-price-kg', '0');
    root().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('preço por kg');
    expect(TestBed.inject(FilamentsPreview).filaments()[0].balanceGrams).toBe(500);
    expect(TestBed.inject(CashLedgerPreview).transactions()).toHaveLength(0);
  });
});
