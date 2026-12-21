import { Injectable, inject, signal } from '@angular/core';
import { HistoryPreview } from '../../shared/history/history-preview';
import { formatMoney } from '../../shared/utils/presentation';

export interface ProductSize {
  id: string;
  name: string;
  weightGrams?: number | null;
  heightCm: number;
  widthCm: number;
  depthCm: number;
  price: number;
  printHours: number;
  materials: { filamentId: string; gramsPerUnit: number }[];
  unitMaterials?: { supplyId: string; unitsPerUnit: number }[];
}

export interface ProductPreview {
  id: string;
  name: string;
  description: string;
  image: string | null;
  gallery: (string | null)[] | null;
  sizes: ProductSize[];
  customSizes: boolean;
}

function describeProductChanges(previous: ProductPreview, saved: ProductPreview): string[] {
  const changes: string[] = [];
  if (previous.name !== saved.name) changes.push(`Nome de “${previous.name}” para “${saved.name}”`);
  if (previous.description !== saved.description) changes.push('Descrição alterada');
  if (previous.image !== saved.image) {
    changes.push(saved.image ? (previous.image ? 'Imagem principal trocada' : 'Imagem principal adicionada') : 'Imagem principal removida');
  }
  const previousGallery = previous.gallery ?? [];
  const savedGallery = saved.gallery ?? [];
  if (previousGallery.length !== savedGallery.length || previousGallery.some((image, index) => image !== savedGallery[index])) {
    changes.push('Imagens da galeria alteradas');
  }
  if (previous.customSizes !== saved.customSizes) {
    changes.push(saved.customSizes ? 'Medidas personalizadas habilitadas' : 'Medidas personalizadas desabilitadas');
  }

  const previousSizes = new Map(previous.sizes.map((size) => [size.id, size]));
  const savedIds = new Set(saved.sizes.map((size) => size.id));
  for (const size of saved.sizes) {
    const old = previousSizes.get(size.id);
    if (!old) {
      changes.push(`Tamanho “${size.name}” adicionado`);
      continue;
    }
    const fields: string[] = [];
    if (old.name !== size.name) fields.push(`nome de “${old.name}” para “${size.name}”`);
    if (old.heightCm !== size.heightCm || old.widthCm !== size.widthCm || old.depthCm !== size.depthCm) {
      fields.push(`medidas de ${old.heightCm} × ${old.widthCm} × ${old.depthCm} cm para ${size.heightCm} × ${size.widthCm} × ${size.depthCm} cm`);
    }
    if ((old.weightGrams ?? null) !== (size.weightGrams ?? null)) fields.push('peso alterado');
    if (old.price !== size.price) fields.push(`preço de ${formatMoney(old.price)} para ${formatMoney(size.price)}`);
    if (old.printHours !== size.printHours) fields.push(`tempo de impressão de ${old.printHours} h para ${size.printHours} h`);
    if (JSON.stringify(old.materials) !== JSON.stringify(size.materials)) fields.push('filamentos ou consumo alterados');
    if (JSON.stringify(old.unitMaterials ?? []) !== JSON.stringify(size.unitMaterials ?? [])) fields.push('insumos por unidade ou consumo alterados');
    if (fields.length) changes.push(`Tamanho “${old.name}” · ${fields.join(', ')}`);
  }
  for (const size of previous.sizes) {
    if (!savedIds.has(size.id)) changes.push(`Tamanho “${size.name}” removido`);
  }
  return changes;
}

@Injectable({ providedIn: 'root' })
export class ProductsPreview {
  private readonly history = inject(HistoryPreview);
  readonly products = signal<ProductPreview[]>([
    { id: 'preview-1', name: 'Vaso geométrico', description: 'Vaso decorativo com formas geométricas. Produto fictício para explorar a prévia do catálogo.', image: '/products/vase.svg', gallery: ['/products/vase-detail.svg', null], sizes: [
      { id: 'vase-small', name: 'Pequeno', weightGrams: 50, heightCm: 10, widthCm: 6, depthCm: 6, price: 25, printHours: 2, materials: [{ filamentId: 'filament-preview-1', gramsPerUnit: 50 }] },
      { id: 'vase-medium', name: 'Médio', weightGrams: 100, heightCm: 15, widthCm: 9, depthCm: 9, price: 40, printHours: 4, materials: [{ filamentId: 'filament-preview-2', gramsPerUnit: 100 }] },
      { id: 'vase-large', name: 'Grande', weightGrams: 180, heightCm: 20, widthCm: 12, depthCm: 12, price: 65, printHours: 6, materials: [{ filamentId: 'filament-preview-1', gramsPerUnit: 180 }] },
      { id: 'vase-extra', name: 'Extra', weightGrams: 250, heightCm: 25, widthCm: 15, depthCm: 15, price: 90, printHours: 8, materials: [{ filamentId: 'filament-preview-2', gramsPerUnit: 100 }, { filamentId: 'filament-preview-3', gramsPerUnit: 100 }, { filamentId: 'filament-preview-1', gramsPerUnit: 50 }] },
    ], customSizes: true },
    { id: 'preview-2', name: 'Suporte para celular', description: 'Suporte de mesa para apoiar o celular. Produto fictício para explorar a prévia do catálogo.', image: '/products/stand.svg', gallery: null, sizes: [{ id: 'stand-standard', name: 'Padrão', weightGrams: 80, heightCm: 12, widthCm: 8, depthCm: 10, price: 30, printHours: 2, materials: [{ filamentId: 'filament-preview-2', gramsPerUnit: 80 }] }], customSizes: false },
    { id: 'preview-3', name: 'Organizador de mesa', description: 'Organizador para lápis, canetas e pequenos objetos. Produto fictício para explorar a prévia do catálogo.', image: '/products/organizer.svg', gallery: [], sizes: [{ id: 'organizer-standard', name: 'Padrão', weightGrams: 60, heightCm: 10, widthCm: 12, depthCm: 8, price: 25, printHours: 3, materials: [{ filamentId: 'filament-preview-2', gramsPerUnit: 60 }] }], customSizes: true },
  ]);

  save(product: Omit<ProductPreview, 'id'>, id?: string): ProductPreview {
    const saved = { ...product, id: id ?? crypto.randomUUID() };
    const previous = id ? this.products().find((item) => item.id === id) : undefined;
    this.products.update((items) => id ? items.map((item) => item.id === id ? saved : item) : [...items, saved]);

    const reference = { type: 'product', id: saved.id };
    if (!id) this.history.record(reference, `Produto “${saved.name}” cadastrado`);
    if (previous) {
      const changes = describeProductChanges(previous, saved);
      if (changes.length) this.history.record(reference, changes.join(' · '));
    }
    return saved;
  }
}
