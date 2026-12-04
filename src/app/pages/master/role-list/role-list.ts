import { Component, inject } from '@angular/core';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Role } from '../../../models/master';

@Component({
  selector: 'app-role-list',
  imports: [MasterTable],
  template: `
    <app-master-table
      heading="Role"
      subtitle="User roles in the portal"
      icon="fa-solid fa-user-shield"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error()"
      emptyText="No roles found" />
  `
})
export class RoleList {

  private master = inject(MasterService);

  readonly list = new ListState<Role>();

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Role Name' },
    { key: 'DeptId', label: 'Department ID' },
    { key: 'Created_On', label: 'Created On', type: 'date' },
    { key: 'IsActive', label: 'Status', type: 'status' }
  ];

  constructor() {
    this.list.load(this.master.getRoleList());
  }
}
