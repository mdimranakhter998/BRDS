import { Component, inject } from '@angular/core';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { District } from '../../../models/master';

@Component({
  selector: 'app-district-list',
  imports: [MasterTable],
  template: `
    <app-master-table
      heading="District"
      subtitle="Districts of Bihar"
      icon="fa-solid fa-map"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error()"
      emptyText="No districts found" />
  `
})
export class DistrictList {

  private master = inject(MasterService);

  readonly list = new ListState<District>();

  readonly columns: MasterColumn[] = [
    { key: 'Code', label: 'District Code' },
    { key: 'Name', label: 'District Name' },
    { key: 'NameInHindi', label: 'Name (Hindi)' }
  ];

  constructor() {
    this.list.load(this.master.getDistrictList());
  }
}
