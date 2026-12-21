import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmPagination, HlmPaginationContent, HlmPaginationItem } from '@spartan-ng/helm/pagination';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HistoryEvent, HistoryPreview, HistoryReference } from '../../history/history-preview';
import { formatDateTime } from '../../utils/presentation';

@Component({
  selector: 'app-record-history-dialog',
  imports: [
    HlmButton,
    ...HlmDialogImports,
    ...HlmNativeSelectImports,
    HlmPagination,
    HlmPaginationContent,
    HlmPaginationItem,
    ...HlmTableImports,
  ],
  templateUrl: './record-history-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordHistoryDialog {
  private readonly dialog = viewChild.required(HlmDialog);
  private readonly history = inject(HistoryPreview);
  readonly events = input<readonly HistoryEvent[]>();
  protected readonly record = signal<{ reference: HistoryReference; label: string } | null>(null);
  protected readonly pageSizes = [10, 20, 30] as const;
  protected readonly pageSize = signal<number>(this.pageSizes[0]);
  protected readonly page = signal(1);
  protected readonly results = computed(() => {
    const record = this.record();
    return record ? this.history.list(record.reference, this.page(), this.pageSize(), this.events()) : null;
  });
  protected readonly lastPage = computed(() => Math.max(1, Math.ceil((this.results()?.total ?? 0) / this.pageSize())));
  protected readonly dateTime = formatDateTime;

  open(reference: HistoryReference, label: string): void {
    this.page.set(1);
    this.pageSize.set(this.pageSizes[0]);
    this.record.set({ reference, label });
    this.dialog().open();
  }

  protected changePage(page: number, scrollArea: HTMLElement): void {
    if (page < 1 || page > this.lastPage()) return;
    this.page.set(page);
    scrollArea.scrollTop = 0;
  }

  protected changePageSize(value: string | null | undefined, scrollArea: HTMLElement): void {
    const size = this.pageSizes.find((pageSize) => String(pageSize) === value);
    if (size === undefined) return;
    this.pageSize.set(size);
    this.changePage(1, scrollArea);
  }
}
