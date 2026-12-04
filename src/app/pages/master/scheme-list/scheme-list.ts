import { Component, inject } from '@angular/core';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Scheme } from '../../../models/master';

@Component({
  selector: 'app-scheme-list',
  imports: [MasterTable],
  template: `
    <app-master-table
      heading="Scheme"
      subtitle="Schemes under inspection"
      icon="fa-solid fa-clipboard-list"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error()"
      emptyText="No schemes found" />
  `
})
export class SchemeList {

  private master = inject(MasterService);

  readonly list = new ListState<Scheme>();

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Scheme Name' },
    { key: 'Created_On', label: 'Created On', type: 'date' },
    { key: 'IsActive', label: 'Status', type: 'status' }
  ];

  constructor() {
    this.list.load(this.master.getSchemeList({}));
  }
}
