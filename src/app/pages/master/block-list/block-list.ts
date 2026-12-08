import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Block, District } from '../../../models/master';

@Component({
  selector: 'app-block-list',
  imports: [FormsModule, NgSelectModule, MasterTable],
  template: `
    <app-master-table
      heading="Block"
      subtitle="Blocks by district"
      icon="fa-solid fa-cubes"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error() || districts.error()"
      [emptyText]="districtCode() ? 'No blocks found' : 'Select a district to view its blocks'">

      <div filters class="master-filter">
        <label>District</label>
        <ng-select
          [items]="districts.rows()"
          bindLabel="Name"
          bindValue="Code"
          placeholder="Select District"
          [loading]="districts.loading()"
          [ngModel]="districtCode()"
          (ngModelChange)="selectDistrict($event)" />
      </div>

    </app-master-table>
  `
})
export class BlockList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly list = new ListState<Block>();

  readonly districtCode = signal<number | null>(null);

  readonly columns: MasterColumn[] = [
    { key: 'BlockCode', label: 'Block Code' },
    { key: 'Name', label: 'Block Name' },
    { key: 'NameInHindi', label: 'प्रखंड का नाम' },
    { key: 'SubDivCode', label: 'Subdivision Code' },
    { key: 'LGBlkCode', label: 'LGD Code' }
  ];

  constructor() {
    this.districts.load(this.master.getDistrictList());
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);

    if (code === null) {
      this.list.clear();
      return;
    }
    this.list.load(this.master.getBlockList(String(code)));
  }
}
