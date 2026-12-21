import { Component, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideEllipsisVertical } from '@ng-icons/lucide';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { RecordHistoryDialog } from '../../shared/components/record-history-dialog/record-history-dialog';
import { HistoryPreview } from '../../shared/history/history-preview';
import { formatMeasure, formatMoney, normalizeSearch } from '../../shared/utils/presentation';
import { FilamentPreview, FilamentsPreview, StockMode, calculateStockBalance } from './filaments-preview';
import { UnitSupplyPreview, UnitSuppliesPreview, UnitStockMode, calculateUnitStockBalance } from './unit-supplies-preview';
import { type PaymentMethodPreview } from '../financeiro/cash-ledger-preview';
import { FilamentPurchasesPreview } from './filament-purchases-preview';

@Component({
  selector: 'app-insumos',
  imports: [
    FormsModule, HlmButton, HlmInput, NgIcon, RecordHistoryDialog,
    HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger,
    ...HlmDialogImports, ...HlmNativeSelectImports, ...HlmTableImports, ...HlmToggleGroupImports,
  ],
  providers: [provideIcons({ lucideEllipsisVertical })],
  templateUrl: './insumos.html',
})
export class Insumos {
  @ViewChild('filamentDialog') private dialog?: HlmDialog;
  @ViewChild('unitDialog') private unitDialog?: HlmDialog;
  @ViewChild('purchaseDialog') private purchaseDialog?: HlmDialog;
  private readonly inventory = inject(FilamentsPreview);
  private readonly unitInventory = inject(UnitSuppliesPreview);
  private readonly purchasePreview = inject(FilamentPurchasesPreview);
  private readonly history = inject(HistoryPreview);
  protected readonly query = signal('');
  protected readonly selected = signal<FilamentPreview | null>(null);
  protected readonly mode = signal<StockMode>('add');
  protected readonly quantity = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly saved = signal(false);
  protected readonly filaments = computed(() => {
    const term = normalizeSearch(this.query().trim());
    return this.inventory.filaments().filter((item) => [item.name, item.material, item.color].some((value) => normalizeSearch(value).includes(term)));
  });
  protected readonly allFilaments = this.inventory.filaments;
  protected readonly units = computed(() => {
    const term = normalizeSearch(this.query().trim());
    return this.unitInventory.supplies().filter((item) => normalizeSearch(item.name).includes(term));
  });
  protected readonly nextBalance = computed(() => calculateStockBalance(this.selected()?.balanceGrams ?? 0, {
    mode: this.selected() ? this.mode() : 'replace', grams: this.quantity(),
  }));
  protected readonly measure = formatMeasure;
  protected readonly money = formatMoney;
  protected name = '';
  protected material = '';
  protected color = '';
  protected pricePerKg: number | null = null;
  protected purchaseFilamentId = '';
  protected purchaseQuantityKg: number | null = null;
  protected purchasePricePerKg: number | null = null;
  protected purchaseDate = new Date().toLocaleDateString('en-CA');
  protected purchaseMethod: PaymentMethodPreview = 'Pix';
  protected readonly purchaseError = signal('');
  protected readonly purchaseSaved = signal(false);
  protected readonly purchases = this.purchasePreview.purchases;
  protected readonly selectedUnit = signal<UnitSupplyPreview | null>(null);
  protected readonly unitMode = signal<UnitStockMode>('add');
  protected readonly unitQuantity = signal<number | null>(null);
  protected readonly unitError = signal('');
  protected readonly unitSaved = signal(false);
  protected unitName = '';
  protected unitPrice: number | null = null;
  protected readonly nextUnitBalance = computed(() => calculateUnitStockBalance(this.selectedUnit()?.balanceUnits ?? 0, {
    mode: this.selectedUnit() ? this.unitMode() : 'replace', units: this.unitQuantity(),
  }));

  protected afterMenuCloses(openDialog: () => void): void {
    // O menu devolve o foco ao botão da linha depois de emitir a ação.
    queueMicrotask(openDialog);
  }

  protected open(item?: FilamentPreview): void {
    this.selected.set(item ?? null);
    this.name = item?.name ?? '';
    this.material = item?.material ?? '';
    this.color = item?.color ?? '';
    this.pricePerKg = item?.pricePerKg ?? null;
    this.mode.set('add');
    this.quantity.set(null);
    this.error.set('');
    this.notice.set('');
    this.saved.set(false);
    this.dialog?.open();
  }

  protected setMode(value: unknown): void {
    if (value !== 'add' && value !== 'replace') return;
    if (value === this.mode()) return;
    this.mode.set(value);
    this.quantity.set(null);
    this.error.set('');
  }

  protected close(): void { this.dialog?.close(); }
  protected openUnit(item?: UnitSupplyPreview): void {
    this.selectedUnit.set(item ?? null);
    this.unitName = item?.name ?? '';
    this.unitPrice = item?.pricePerUnit ?? null;
    this.unitMode.set('add');
    this.unitQuantity.set(null);
    this.unitError.set('');
    this.unitSaved.set(false);
    this.unitDialog?.open();
  }
  protected setUnitMode(value: unknown): void {
    if (value !== 'add' && value !== 'replace') return;
    if (value === this.unitMode()) return;
    this.unitMode.set(value);
    this.unitQuantity.set(null);
    this.unitError.set('');
  }
  protected saveUnit(): void {
    if (this.unitSaved()) return;
    if (this.unitPrice === null) { this.unitError.set('Informe o preço por unidade.'); return; }
    const previous = this.unitInventory.supplies().find((item) => item.id === this.selectedUnit()?.id);
    const result = this.unitInventory.save(this.unitName, this.unitPrice, {
      mode: this.selectedUnit() ? this.unitMode() : 'replace', units: this.unitQuantity(),
    }, this.selectedUnit()?.id);
    if ('error' in result) { this.unitError.set(result.error); return; }
    this.unitSaved.set(true);
    const { saved } = result;
    const changes = previous ? [
      previous.name !== saved.name ? `Nome de “${previous.name}” para “${saved.name}”` : '',
      previous.balanceUnits !== saved.balanceUnits ? `Saldo de ${previous.balanceUnits} un. para ${saved.balanceUnits} un.` : '',
      previous.pricePerUnit !== saved.pricePerUnit ? `Preço por unidade de ${this.money(previous.pricePerUnit)} para ${this.money(saved.pricePerUnit)}` : '',
    ].filter(Boolean) : [`Insumo cadastrado com ${saved.balanceUnits} un. a ${this.money(saved.pricePerUnit)} por unidade`];
    if (changes.length) this.history.record({ type: 'unit-supply', id: saved.id }, changes.join(' · '));
    this.notice.set(`${result.saved.name} ${this.selectedUnit() ? 'atualizado' : 'cadastrado'}. Saldo disponível: ${result.saved.balanceUnits} un.`);
    this.unitDialog?.close();
  }

  protected save(): void {
    if (this.saved()) return;
    if (this.pricePerKg === null) { this.error.set('Informe o preço do filamento por kg.'); return; }
    const previous = this.inventory.filaments().find((item) => item.id === this.selected()?.id);
    const result = this.inventory.save({ name: this.name, material: this.material, color: this.color, pricePerKg: this.pricePerKg }, {
      mode: this.selected() ? this.mode() : 'replace', grams: this.quantity(),
    }, this.selected()?.id);
    if ('error' in result) { this.error.set(result.error); return; }
    this.saved.set(true);
    const { saved } = result;
    const changes = previous ? [
      previous.name !== saved.name ? `Nome de “${previous.name}” para “${saved.name}”` : '',
      previous.material !== saved.material ? `Material de “${previous.material}” para “${saved.material}”` : '',
      previous.color !== saved.color ? `Cor de “${previous.color}” para “${saved.color}”` : '',
      previous.balanceGrams !== saved.balanceGrams ? `Saldo de ${this.measure(previous.balanceGrams)} g para ${this.measure(saved.balanceGrams)} g` : '',
      previous.pricePerKg !== saved.pricePerKg ? `Preço por kg de ${this.money(previous.pricePerKg)} para ${this.money(saved.pricePerKg)}` : '',
    ].filter(Boolean) : [`Filamento ${saved.material} ${saved.color} cadastrado com ${this.measure(saved.balanceGrams)} g a ${this.money(saved.pricePerKg)}/kg`];
    if (changes.length) this.history.record({ type: 'filament', id: saved.id }, changes.join(' · '));
    this.notice.set(`${result.saved.name} ${this.selected() ? 'atualizado' : 'cadastrado'}. Saldo disponível: ${this.measure(result.saved.balanceGrams)} g.`);
    this.close();
  }

  protected openPurchase(item?: FilamentPreview): void {
    this.purchaseFilamentId = item?.id ?? '';
    this.purchaseQuantityKg = null;
    this.purchasePricePerKg = item?.pricePerKg ?? null;
    this.purchaseDate = new Date().toLocaleDateString('en-CA');
    this.purchaseMethod = 'Pix';
    this.purchaseError.set('');
    this.purchaseSaved.set(false);
    this.purchaseDialog?.open();
  }

  protected savePurchase(): void {
    if (this.purchaseSaved()) return;
    const result = this.purchasePreview.record({ filamentId: this.purchaseFilamentId, quantityKg: this.purchaseQuantityKg!, pricePerKg: this.purchasePricePerKg!, date: this.purchaseDate, paymentMethod: this.purchaseMethod });
    if ('error' in result) { this.purchaseError.set(result.error); return; }
    this.purchaseSaved.set(true);
    this.history.record({ type: 'filament', id: result.saved.filamentId }, `Compra registrada · ${this.measure(result.saved.quantityGrams)} g adicionados a ${this.money(result.saved.pricePerKg)}/kg`);
    this.notice.set(`Compra de ${result.saved.filamentName}: ${this.measure(result.saved.quantityGrams)} g adicionados ao estoque e ${this.money(result.saved.amount)} registrados no Financeiro.`);
    this.purchaseDialog?.close();
  }
}
