import { Component, computed, effect, input, output, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';

export interface MasterColumn {
  key: string;
  label: string;
  type?: 'date' | 'status';
  format?: (row: any) => string;
  /** Renders the cell as a coloured badge: 'ok' | 'warn' | 'danger' | 'done'. */
  tone?: (row: any) => string;
  /** Value used when sorting by this column, instead of the displayed text. */
  sortValue?: (row: any) => number | string;
}

export type MasterAction = 'view' | 'edit' | 'delete';

@Component({
  selector: 'app-master-table',
  imports: [
    DatePipe,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatButtonModule,
    MatProgressBarModule
  ],
  templateUrl: './master-table.html',
  styleUrl: './master-table.css'
})
export class MasterTable {

  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly icon = input('fa-solid fa-table-list');
  readonly columns = input.required<MasterColumn[]>();
  readonly rows = input<object[]>([]);
  readonly loading = input(false);
  readonly error = input('');
  readonly emptyText = input('No records found');
  readonly createLabel = input('Create New');
  readonly canCreate = input(false);
  readonly canEdit = input(false);
  readonly canDelete = input(false);
  readonly actions = input<MasterAction[]>(['edit', 'delete']);

  readonly create = output<void>();
  readonly view = output<object>();
  readonly edit = output<object>();
  readonly remove = output<object>();

  readonly searchTerm = signal('');

  readonly displayedColumns = computed(() => [
    'serial',
    ...this.columns().map(c => c.key),
    ...(this.availableActions().length ? ['actions'] : [])
  ]);

  readonly availableActions = computed(() =>
    this.actions().filter(action =>
      action === 'view' ||
      (action === 'edit' && this.canEdit()) ||
      (action === 'delete' && this.canDelete())
    )
  );

  readonly dataSource = new MatTableDataSource<object>([]);

  private sort = viewChild(MatSort);
  readonly paginator = viewChild(MatPaginator);

  constructor() {
    this.dataSource.filterPredicate = (row, filter) =>
      this.columns().some(col => this.display(row, col).toLowerCase().includes(filter));

    this.dataSource.sortingDataAccessor = (row, key) => {
      const col = this.columns().find(c => c.key === key);
      if (col?.sortValue) {
        return col.sortValue(row);
      }
      if (col?.format) {
        return this.display(row, col).toLowerCase();
      }
      const value = (row as Record<string, unknown>)[key];
      return typeof value === 'number' ? value : String(value ?? '').trim().toLowerCase();
    };

    effect(() => {
      this.dataSource.data = this.rows();
      this.paginator()?.firstPage();
    });

    effect(() => {
      this.dataSource.sort = this.sort() ?? null;
      this.dataSource.paginator = this.paginator() ?? null;
    });
  }

  display(row: object, col: MasterColumn): string {
    if (col.format) {
      return col.format(row);
    }
    const value = (row as Record<string, unknown>)[col.key];
    return value === null || value === undefined ? '' : String(value).trim();
  }

  isActive(row: object, col: MasterColumn): boolean {
    return this.display(row, col).toUpperCase() === 'Y';
  }

  search(value: string): void {
    this.searchTerm.set(value);
    this.dataSource.filter = value.trim().toLowerCase();
    this.paginator()?.firstPage();
  }
}
