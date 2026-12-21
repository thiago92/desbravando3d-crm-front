import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';
import { Encomendas } from './encomendas';
import { OrdersPreview } from './orders-preview';
import { FilamentsPreview } from '../insumos/filaments-preview';
import { ProductsPreview } from '../produtos/products-preview';

describe('Encomendas: prévia do kanban', () => {
  let fixture: ComponentFixture<Encomendas>;
  let root: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    localStorage.removeItem('crm-pricing-percentages-preview');
    localStorage.removeItem('crm-energy-settings-preview');
    localStorage.removeItem('crm-print-calculator-preview');
    await TestBed.configureTestingModule({ imports: [Encomendas], providers: [provideSpartanHlm()] }).compileComponents();
    fixture = TestBed.createComponent(Encomendas);
    document.body.append(fixture.nativeElement);
    root = document.body;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('distribui cartões em cinco etapas com orçamento calculado e pagamento independente da entrega', () => {
    const columns = root.querySelectorAll('.kanban-column');
    expect([...columns].map((column) => column.querySelector('h2')?.textContent)).toEqual([
      'Em orçamento', 'Confirmadas', 'Em impressão', 'Prontas para entrega', 'Entregues',
    ]);
    expect(root.querySelectorAll('.order-card')).toHaveLength(10);
    expect(root.querySelector('.kanban-board img')).toBeNull();
    expect(root.querySelector('[data-stage="request"] .order-card')?.textContent).toContain('5 peças');
    expect(root.querySelector('[data-stage="request"] .order-card')?.textContent).toContain('R$');
    expect(root.querySelector('[data-stage="request"]')?.textContent).toContain('Ana Costa');
    expect(root.querySelector('[data-stage="request"]')?.textContent).toContain('Aguardando cliente');
    expect(root.querySelector('[data-stage="confirmed"] .order-card')?.textContent).toContain('Pagamento recebido');
    expect(root.querySelector('[data-stage="delivered"] .order-card')?.textContent).toContain('Pagamento pendente');
  });

  it('ajusta a altura ao espaço disponível em vez de somar a altura dos filtros à janela', () => {
    const board = root.querySelector<HTMLElement>('.kanban-board')!;
    const rect = vi.spyOn(board, 'getBoundingClientRect').mockReturnValue({ top: 450 } as DOMRect);
    window.dispatchEvent(new Event('resize'));
    expect(parseFloat(board.style.getPropertyValue('--kanban-height'))).toBe(Math.max(480, window.innerHeight - 450 - window.scrollY - 32));
    rect.mockReturnValue({ top: 150 } as DOMRect);
    window.dispatchEvent(new Event('resize'));
    expect(parseFloat(board.style.getPropertyValue('--kanban-height'))).toBe(Math.max(480, window.innerHeight - 150 - window.scrollY - 32));
    rect.mockRestore();
  });

  it('mantém o quadro alto no celular quando os filtros ocupam a tela', () => {
    const width = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
    const height = vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);
    const board = root.querySelector<HTMLElement>('.kanban-board')!;
    const rect = vi.spyOn(board, 'getBoundingClientRect').mockReturnValue({ top: 500 } as DOMRect);
    window.dispatchEvent(new Event('resize'));
    expect(parseFloat(board.style.getPropertyValue('--kanban-height'))).toBe(624);
    rect.mockRestore();
    height.mockRestore();
    width.mockRestore();
  });

  async function clickText(label: string): Promise<void> {
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function openOrder(number: string): Promise<void> {
    root.querySelector<HTMLButtonElement>(`[aria-label^="Ver encomenda ${number} "]`)!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('fecha a modal de encomenda em impressão mesmo quando o seletor de produto é limpo', async () => {
    await openOrder('#009');
    expect(root.querySelector('[role="dialog"] #failure-item')).not.toBeNull();
    (fixture.componentInstance as unknown as { failureItemIndex: number | undefined }).failureItemIndex = undefined;
    fixture.detectChanges();
    await clickText('Fechar');
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('registra peça inteira pelo consumo cadastrado para a quantidade perdida', async () => {
    const orders = TestBed.inject(OrdersPreview);
    const catalog = TestBed.inject(ProductsPreview);
    await openOrder('#009');
    const wholeButton = [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Peça inteira')!;
    expect(wholeButton.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.componentInstance['failureMaterialMode']).toBe('whole');
    const quantity = root.querySelector<HTMLInputElement>('[name="failureQuantity"]')!;
    quantity.value = '2';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    await clickText('Registrar falha de impressão');
    const wholeFailure = orders.orders().find((order) => order.number === '#009')!.failures!.at(-1)!;
    expect(wholeFailure.materialMode).toBe('whole');
    const size = catalog.products().find((product) => product.id === 'preview-2')!.sizes.find((option) => option.id === 'stand-standard')!;
    expect(wholeFailure.materials).toEqual(size.materials.map((line) => expect.objectContaining({ filamentId: line.filamentId, grams: line.gramsPerUnit * 2 })));

  });

  it('permite informar filamento e gramas perdidas manualmente', async () => {
    const orders = TestBed.inject(OrdersPreview);
    await openOrder('#008');
    await clickText('Informar filamento e gramas');
    expect(root.querySelector('[name="failureQuantity"]')).toBeNull();
    const filament = root.querySelector<HTMLSelectElement>('#failure-filament-0')!;
    filament.value = 'filament-preview-1';
    filament.dispatchEvent(new Event('change'));
    const grams = root.querySelector<HTMLInputElement>('#failure-grams-0')!;
    grams.value = '7.5';
    grams.dispatchEvent(new Event('input'));
    const hours = root.querySelector<HTMLInputElement>('[name="failureHours"]')!;
    hours.value = '1';
    hours.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    await clickText('Registrar falha de impressão');
    const manualFailure = orders.orders().find((order) => order.number === '#008')!.failures!.at(-1)!;
    expect(manualFailure.materialMode).toBe('manual');
    expect(manualFailure.quantity).toBe(0);
    expect(manualFailure.materials[0].grams).toBe(7.5);
  });

  it('mantém a encomenda cancelada consultável fora das cinco colunas', async () => {
    await openOrder('#013');
    const reason = root.querySelector<HTMLInputElement>('#order-cancel-reason')!;
    reason.value = 'Cliente desistiu';
    reason.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    await clickText('Cancelar encomenda');
    expect(root.querySelectorAll('.kanban-column')).toHaveLength(5);
    expect(root.querySelectorAll('.order-card')).toHaveLength(9);
    const cancelled = root.querySelector<HTMLElement>('[aria-labelledby="cancelled-orders-heading"]')!;
    expect(cancelled.textContent).toContain('#013');
    cancelled.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Cancelada');
    expect(dialog.textContent).toContain('Cliente desistiu');
    expect(dialog.querySelector('#order-discount')).toBeNull();
    await clickText('Histórico');
    const history = root.querySelectorAll('[role="dialog"]')[1]!;
    expect(history.textContent).toContain('Encomenda cancelada');
    expect(history.textContent).toContain('Cliente desistiu');
  });

  it('mostra campos de consumo real somente ao marcar cada produto e mantém o preço', async () => {
    await openOrder('#013');
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    const price = TestBed.inject(OrdersPreview).priceFor(TestBed.inject(OrdersPreview).orders().find((order) => order.number === '#013')!)!.total;
    expect(dialog.querySelector('#real-grams-0-0')).toBeNull();
    dialog.querySelector<HTMLElement>('#real-consumption-0')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.textContent).toContain('Informe o total usado');
    expect(dialog.querySelector<HTMLInputElement>('#real-grams-0-0')?.value).toBe('200');
    const grams = dialog.querySelector<HTMLInputElement>('#real-grams-0-0')!;
    grams.value = '110';
    grams.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    await clickText('Salvar consumo de estoque');
    const updated = TestBed.inject(OrdersPreview).orders().find((order) => order.number === '#013')!;
    expect(updated.items[0].filamentConsumptionOverride).toEqual([{ filamentId: 'filament-preview-1', grams: 110 }]);
    expect(TestBed.inject(OrdersPreview).priceFor(updated)?.total).toBe(price);
  });

  it('abre a calculadora sobre os detalhes e volta à encomenda com os valores preservados', async () => {
    await openOrder('#014');
    await clickText('Abrir calculadora');
    let dialogs = root.querySelectorAll<HTMLElement>('[role="dialog"]');
    expect(dialogs).toHaveLength(2);
    expect(dialogs[0].textContent).toContain('Encomenda #014');
    expect(dialogs[1].textContent).toContain('Calculadora de impressão 3D');

    const input = dialogs[1].querySelector<HTMLInputElement>('#calc-filament-price')!;
    input.value = '120';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    dialogs[1].querySelector<HTMLButtonElement>('button[hlmdialogclose]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain('Encomenda #014');

    await clickText('Abrir calculadora');
    dialogs = root.querySelectorAll<HTMLElement>('[role="dialog"]');
    expect(dialogs[1].querySelector<HTMLInputElement>('#calc-filament-price')?.value).toBe('120');
  });

  it('aplica desconto no total sem mudar a etapa nem os preços dos produtos', async () => {
    await openOrder('#014');
    const before = TestBed.inject(OrdersPreview).priceFor(TestBed.inject(OrdersPreview).orders()[0])!;
    const discount = root.querySelector<HTMLInputElement>('#order-discount')!;
    discount.value = '10';
    discount.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await clickText('Salvar desconto');
    const after = TestBed.inject(OrdersPreview).priceFor(TestBed.inject(OrdersPreview).orders()[0])!;
    expect(after.items).toEqual(before.items);
    expect(after.total).toBeLessThan(before.total);
    expect(TestBed.inject(OrdersPreview).orders()[0].stage).toBe('request');
    expect(root.querySelector('[data-stage="request"]')?.textContent).toContain('Maria Silva');

    const orderDialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    const opener = orderDialog.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!;
    opener.focus();
    await clickText('Histórico');
    const dialogs = root.querySelectorAll<HTMLElement>('[role="dialog"]');
    expect(dialogs).toHaveLength(2);
    const history = dialogs[1];
    expect(history.textContent).toContain('Encomenda #014');
    const rows = history.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Desconto de 0% para 10%');
    expect(rows[0].textContent).toContain('Usuário não identificado');
    expect(rows[0].querySelector('time[datetime]')).not.toBeNull();
    expect(rows[1].textContent).toContain('Usuário de exemplo');

    history.querySelector<HTMLButtonElement>('[hlmdialogclose]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(root.querySelector('[role="dialog"]')).toBe(orderDialog);
    expect(document.activeElement).toBe(opener);
    await clickText('Fechar');

    await openOrder('#015');
    await clickText('Histórico');
    expect(root.querySelectorAll('[role="dialog"]')[1]?.textContent).toContain('Nenhum evento registrado.');
  });

  it('mostra os botões de progressão na modal e move o cartão até Entregues com pagamento pendente', async () => {
    await openOrder('#011');
    await clickText('Iniciar impressão');
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(root.querySelector('[data-stage="printing"]')?.textContent).toContain('Pedro Almeida');
    await openOrder('#011');
    await clickText('Marcar como pronta para entrega');
    expect(root.querySelector('[data-stage="ready"]')?.textContent).toContain('Pedro Almeida');
    await openOrder('#011');
    await clickText('Marcar como entregue');
    expect(root.querySelector('[data-stage="delivered"]')?.textContent).toContain('Pedro Almeida');
    expect(TestBed.inject(OrdersPreview).orders().find((order) => order.number === '#011')?.payment).toBe('pending');
    await openOrder('#011');
    expect(root.querySelector('[role="dialog"]')?.textContent).not.toContain('Marcar como entregue');
  });

  function scrollBoard(): HTMLElement {
    const board = root.querySelector<HTMLElement>('.kanban-board')!;
    Object.defineProperties(board, { clientWidth: { value: 600 }, clientHeight: { value: 600 }, scrollWidth: { value: 2000 } });
    board.setPointerCapture = vi.fn();
    board.hasPointerCapture = vi.fn().mockReturnValue(true);
    board.releasePointerCapture = vi.fn();
    return board;
  }

  function pointer(target: HTMLElement, type: string, x: number, y: number, pointerType = 'mouse', button = 0): void {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button, buttons: type === 'pointerup' ? 0 : 1 });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: pointerType } });
    target.dispatchEvent(event);
    fixture.detectChanges();
  }

  it('arrasta o quadro a partir do cartão sem abrir detalhes e preserva o próximo clique', async () => {
    const board = scrollBoard();
    const card = root.querySelector<HTMLButtonElement>('.order-card button')!;
    pointer(card, 'pointerdown', 200, 100);
    pointer(board, 'pointermove', 100, 100);
    expect(board.scrollLeft).toBe(100);
    expect(board.classList.contains('is-dragging')).toBe(true);
    expect(board.setPointerCapture).toHaveBeenCalledWith(1);
    pointer(board, 'pointerup', 100, 100);
    card.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    fixture.detectChanges();
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(board.classList.contains('is-dragging')).toBe(false);
    expect(board.releasePointerCapture).toHaveBeenCalledWith(1);
    pointer(card, 'pointerdown', 100, 100);
    pointer(card, 'pointermove', 98, 100);
    pointer(card, 'pointerup', 98, 100);
    card.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('mantém toque e movimento vertical nativos e encerra um arraste cancelado', () => {
    const board = scrollBoard();
    pointer(board, 'pointerdown', 200, 100, 'touch');
    pointer(board, 'pointermove', 100, 100, 'touch');
    expect(board.scrollLeft).toBe(0);
    pointer(board, 'pointerdown', 200, 100);
    pointer(board, 'pointermove', 200, 150);
    pointer(board, 'pointermove', 100, 150);
    expect(board.scrollLeft).toBe(0);
    expect(board.setPointerCapture).not.toHaveBeenCalled();
    pointer(board, 'pointerdown', 200, 100);
    pointer(board, 'pointermove', 100, 100);
    pointer(board, 'pointercancel', 100, 100);
    expect(board.classList.contains('is-dragging')).toBe(false);
    pointer(board, 'pointermove', 50, 100);
    expect(board.scrollLeft).toBe(100);
  });

  it('pesquisa número ou cliente sem acentos e preserva as cinco colunas quando não há resultados', async () => {
    const query = root.querySelector<HTMLInputElement>('#order-search')!;
    const search = async (value: string) => {
      query.value = value;
      query.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await search('JOAO');
    expect(root.querySelectorAll('.order-card')).toHaveLength(1);
    expect(root.querySelector('.order-card')?.textContent).toContain('João Oliveira');
    expect(root.querySelector('[data-stage="request"] .column-count')?.textContent).toBe('1');
    await search('#013');
    expect(root.querySelectorAll('.order-card')).toHaveLength(1);
    expect(root.querySelector('.order-card')?.textContent).toContain('Carlos Santos');
    await search('inexistente');
    expect(root.textContent).toContain('Nenhuma encomenda encontrada');
    expect(root.querySelectorAll('.kanban-column')).toHaveLength(5);
    expect(root.querySelectorAll('.empty-column')).toHaveLength(5);
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Limpar pesquisa')!.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('.order-card')).toHaveLength(10);
  });

  it('abre os itens e quantidades em Dialog, fecha por Escape e restaura o foco no cartão', async () => {
    const opener = root.querySelector<HTMLButtonElement>('[aria-label="Ver encomenda #014 de Maria Silva"]')!;
    opener.focus();
    opener.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toContain('#014');
    expect(dialog.querySelector('h3')?.textContent).toBe('Maria Silva');
    expect(dialog.querySelectorAll('li')).toHaveLength(3);
    expect(dialog.textContent).toContain('5 peças no total');
    expect(dialog.textContent).toContain('Total do orçamento');
    expect(dialog.textContent).toContain('Pagamento a definir');
    expect(dialog.querySelectorAll('li img')).toHaveLength(3);
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
    root.querySelector<HTMLButtonElement>('[aria-label="Ver encomenda #006 de Rafael Rocha"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain('Entregues');
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain('Total do orçamento');
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain('Pagamento pendente');
  });

  it('seleciona um tamanho cadastrado e confirma usando o consumo dele', async () => {
    await openOrder('#013');
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Vaso geométrico');
    expect(dialog.textContent).toContain('50 g · 10 × 6 × 6 cm');
    expect(dialog.textContent).not.toContain('Pequeno');
    expect(dialog.querySelector<HTMLSelectElement>('#order-size-0 option[value="vase-medium"]')?.textContent).toContain('100 g · 15 × 9 × 9 cm');
    expect(dialog.textContent).toContain('4 unidades');
    expect(dialog.textContent).toContain('Prazo para entrega');
    expect(dialog.textContent).toContain('Preço por unidade');
    const before = TestBed.inject(FilamentsPreview).filaments().find((filament) => filament.id === 'filament-preview-2')!.balanceGrams;

    expect(dialog.querySelector('#filament-0-0')).toBeNull();
    const size = dialog.querySelector<HTMLSelectElement>('#order-size-0')!;
    size.value = 'vase-medium';
    size.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    [...dialog.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Salvar tamanho e margem')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.textContent).toContain('100 g · 15 × 9 × 9 cm');
    await clickText('Confirmar encomenda');
    expect(root.querySelector('[data-stage="confirmed"]')?.textContent).toContain('Carlos Santos');
    expect(TestBed.inject(FilamentsPreview).filaments().find((filament) => filament.id === 'filament-preview-2')!.balanceGrams).toBe(before - 560);
    await openOrder('#013');
    expect(root.querySelector('[role="dialog"] #order-size-0')).toBeNull();
    await clickText('Voltar para Em orçamento');
    expect(root.querySelector('[data-stage="request"]')?.textContent).toContain('Carlos Santos');
    expect(TestBed.inject(FilamentsPreview).filaments().find((filament) => filament.id === 'filament-preview-2')!.balanceGrams).toBe(before);
    await openOrder('#013');
    expect(root.querySelector('[role="dialog"] #order-size-0')).not.toBeNull();
  });

  it('cadastra um tamanho na modal e o seleciona na encomenda e no produto', async () => {
    await openOrder('#013');
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    const product = TestBed.inject(ProductsPreview).products().find((entry) => entry.id === 'preview-1')!;
    const previousCount = product.sizes.length;
    await clickText('+ Novo tamanho');
    expect(dialog.textContent).toContain('Novo tamanho de Vaso geométrico');

    const fill = (name: string, value: string) => {
      const input = dialog.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    fill('newSizeName', 'Sob medida');
    fill('newSizeWeight', '120');
    fill('newSizeHeight', '17');
    fill('newSizeWidth', '10');
    fill('newSizeDepth', '10');
    fill('newSizePrice', '45');
    fill('newSizeHours', '5');
    const grams = dialog.querySelector<HTMLInputElement>('#new-size-grams-0')!;
    grams.value = '120';
    grams.dispatchEvent(new Event('input', { bubbles: true }));
    const filament = dialog.querySelector<HTMLSelectElement>('#new-size-filament-0')!;
    filament.value = 'filament-preview-1';
    filament.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    await clickText('Salvar novo tamanho');

    const saved = TestBed.inject(ProductsPreview).products().find((entry) => entry.id === 'preview-1')!.sizes.at(-1)!;
    expect(saved).toMatchObject({ name: 'Sob medida', weightGrams: 120, heightCm: 17, widthCm: 10, depthCm: 10, price: 45, printHours: 5, materials: [{ filamentId: 'filament-preview-1', gramsPerUnit: 120 }] });
    expect(TestBed.inject(ProductsPreview).products().find((entry) => entry.id === 'preview-1')!.sizes).toHaveLength(previousCount + 1);
    expect(TestBed.inject(OrdersPreview).orders().find((entry) => entry.number === '#013')!.items[0].sizeId).toBe(saved.id);
    expect(dialog.querySelector<HTMLSelectElement>('#order-size-0')!.value).toBe(saved.id);
    expect(dialog.textContent).toContain('120 g · 17 × 10 × 10 cm');
  });

  it('cria uma encomenda na mesma modal e abre os detalhes do orçamento', async () => {
    await clickText('+ Nova encomenda');
    const dialog = root.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Nova encomenda');
    const customer = dialog.querySelector<HTMLInputElement>('#create-order-customer')!;
    customer.value = 'Cliente Novo';
    customer.dispatchEvent(new Event('input', { bubbles: true }));
    const product = dialog.querySelector<HTMLButtonElement>('#create-product-0')!;
    product.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const option = [...root.querySelectorAll<HTMLElement>('[data-slot="select-item"]')].find((item) => item.textContent?.includes('Vaso geométrico'))!;
    expect(option.querySelector('img')?.getAttribute('src')).toBe('/products/vase.svg');
    option.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.querySelector('#create-product-0 img')?.getAttribute('src')).toBe('/products/vase.svg');
    const size = dialog.querySelector<HTMLSelectElement>('#create-size-0')!;
    size.value = 'vase-small';
    size.dispatchEvent(new Event('change', { bubbles: true }));
    const quantity = dialog.querySelector<HTMLInputElement>('#create-quantity-0')!;
    quantity.value = '3';
    quantity.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    await clickText('Salvar encomenda');

    const created = TestBed.inject(OrdersPreview).orders().find((entry) => entry.customer === 'Cliente Novo')!;
    expect(created).toMatchObject({ number: '#016', stage: 'request', payment: 'not-defined' });
    expect(created.items[0]).toMatchObject({ productId: 'preview-1', sizeId: 'vase-small', quantity: 3 });
    expect(root.querySelector('[data-stage="request"]')?.textContent).toContain('Cliente Novo');
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain('Encomenda #016');
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain('Pagamento a definir');
  });
});

describe('Encomendas: acesso por Clientes e lojas', () => {
  it('abre diretamente a modal do registro indicado', async () => {
    await TestBed.configureTestingModule({ imports: [Encomendas], providers: [provideSpartanHlm(), { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ abrir: 'order-preview-1' }) } } }] }).compileComponents();
    const fixture = TestBed.createComponent(Encomendas);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector<HTMLElement>('[role="dialog"]')?.textContent).toContain('Encomenda #014');
  });
});
