import { TestBed } from '@angular/core/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';
import { Calculadora } from './calculadora';
import { percentagesStorageKey, readPercentages } from './pricing-settings-preview';

describe('Calculadora: cadastro de percentuais', () => {
  beforeEach(async () => {
    localStorage.removeItem(percentagesStorageKey);
    await TestBed.configureTestingModule({ imports: [Calculadora], providers: [provideSpartanHlm()] }).compileComponents();
  });

  afterEach(() => localStorage.removeItem(percentagesStorageKey));

  it('cadastra percentuais diferentes e mantém os dados no navegador', async () => {
    const fixture = TestBed.createComponent(Calculadora);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('Precificação');
    expect(root.querySelector('h2')?.textContent).toBe('Margem de lucro');
    const name = root.querySelector<HTMLInputElement>('#percentage-name')!;
    const percentage = root.querySelector<HTMLInputElement>('#percentage-value')!;

    name.value = 'Consignado';
    name.dispatchEvent(new Event('input'));
    percentage.value = '100';
    percentage.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root.querySelector('tbody')?.querySelectorAll('tr')).toHaveLength(4);
    expect(root.querySelector('tbody')?.textContent).toContain('Consignado');
    expect(root.querySelector('tbody')?.textContent).toContain('100%');
    expect(readPercentages()).toContainEqual({ id: 4, name: 'Consignado', percentage: 100 });
  });

  it('preserva os cadastros antigos e consulta os eventos de criação e edição da margem salva', async () => {
    const previous = { id: 7, name: 'Lojas', percentage: 100 };
    localStorage.setItem(percentagesStorageKey, JSON.stringify([previous]));
    const fixture = TestBed.createComponent(Calculadora);
    const root = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    const refresh = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const fill = (selector: string, value: string) => {
      const input = root.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const edit = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('tbody button')].find((button) => button.textContent?.trim() === `Editar ${name}`)!.click();
    const save = async () => {
      await refresh();
      root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      await refresh();
    };

    await refresh();
    fill('#percentage-name', 'Consignado');
    fill('#percentage-value', '100');
    await save();

    edit('Consignado');
    await refresh();
    fill('#percentage-name', 'Consignação');
    fill('#percentage-value', '120.5');
    await save();
    edit('Consignação');
    await save();

    expect(readPercentages()).toEqual([previous, { id: 8, name: 'Consignação', percentage: 120.5 }]);
    fixture.destroy();

    const reopened = TestBed.createComponent(Calculadora);
    document.body.append(reopened.nativeElement);
    reopened.detectChanges();
    await reopened.whenStable();
    reopened.nativeElement.querySelector('[aria-label="Histórico de Consignação"]').click();
    reopened.detectChanges();
    await reopened.whenStable();

    const history = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(history.textContent).toContain('Consignação');
    expect(history.querySelector('tbody tr')?.textContent).toContain('Usuário não identificado');
    expect(history.querySelectorAll('tbody time[datetime]')).toHaveLength(2);
    expect([...history.querySelectorAll('tbody tr')].map((row) => row.lastElementChild?.textContent)).toEqual([
      'Nome de “Consignado” para “Consignação” · Percentual de 100% para 120,5%',
      'Margem “Consignado” cadastrada com 100%',
    ]);

    history.querySelector<HTMLButtonElement>('[hlmdialogclose]')!.click();
    reopened.detectChanges();
    await reopened.whenStable();
    reopened.nativeElement.querySelector('[aria-label="Histórico de Lojas"]').click();
    reopened.detectChanges();
    await reopened.whenStable();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Nenhum evento registrado.');
  });
});
