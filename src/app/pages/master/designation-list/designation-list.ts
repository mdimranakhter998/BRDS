import { Component, inject } from '@angular/core';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Designation } from '../../../models/master';

@Component({
  selector: 'app-designation-list',
  imports: [MasterTable],
  template: `
    <app-master-table
      heading="Designation"
      subtitle="Officer designations"
      icon="fa-solid fa-id-badge"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error()"
      emptyText="No designations found" />
  `
})
export class DesignationList {

  private master = inject(MasterService);

  readonly list = new ListState<Designation>();

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Designation' },
    { key: 'Created_On', label: 'Created On', type: 'date' },
    { key: 'IsActive', label: 'Status', type: 'status' }
  ];

  constructor() {
    this.list.load(this.master.getDesignationList());
  }
}
