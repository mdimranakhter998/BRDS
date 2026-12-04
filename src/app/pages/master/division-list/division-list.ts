import { Component, inject } from '@angular/core';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Division } from '../../../models/master';

@Component({
  selector: 'app-division-list',
  imports: [MasterTable],
  template: `
    <app-master-table
      heading="Division"
      subtitle="Administrative divisions"
      icon="fa-solid fa-sitemap"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error()"
      emptyText="No divisions found" />
  `
})
export class DivisionList {

  private master = inject(MasterService);

  readonly list = new ListState<Division>();

  readonly columns: MasterColumn[] = [
    { key: 'Code', label: 'Division Code' },
    { key: 'Name', label: 'Division Name' },
    { key: 'Created_On', label: 'Created On', type: 'date' },
    { key: 'IsActive', label: 'Status', type: 'status' }
  ];

  constructor() {
    this.list.load(this.master.getDivisionList({}));
  }
}
