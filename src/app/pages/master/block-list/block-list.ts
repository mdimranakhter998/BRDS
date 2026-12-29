import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Block, District, Subdivision } from '../../../models/master';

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
      [error]="list.error() || subdivisions.error() || districts.error()"
      [emptyText]="districtCode() ? 'No blocks found' : 'Select a district to view its blocks'">

      <div filters class="master-filter">
        <label>District</label>
        <ng-select
          [items]="districts.rows()"
          bindLabel="Name"
          bindValue="Code"
          placeholder="Select District"
          [loading]="districts.loading()"
          [disabled]="districts.isSingle()"
          [clearable]="!districts.isSingle()"
          [ngModel]="districtCode()"
          (ngModelChange)="selectDistrict($event)" />
      </div>

    </app-master-table>
  `
})
export class BlockList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly subdivisions = new ListState<Subdivision>();
  readonly list = new ListState<Block>();

  readonly districtCode = signal<number | null>(null);

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Block Name' },
    { key: 'NameInHindi', label: 'प्रखंड का नाम' },
    { key: 'SubDivCode', label: 'Subdivision', format: row => this.subdivisionName((row as Block).SubDivCode) }
  ];

  constructor() {
    this.districts.load(this.master.getDropdownDistrictList(), only => this.selectDistrict(only.Code));
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);

    if (code === null) {
      this.list.clear();
      this.subdivisions.clear();
      return;
      
    }
    this.subdivisions.load(this.master.getSubDivisionList(String(code)));
    this.list.load(this.master.getDropdownBlockList(String(code)));
  }

  private subdivisionName(code: string | null | undefined): string {
    const key = String(code ?? '').trim();
    const match = this.subdivisions.rows().find(s => String(s.SubDivCode ?? '').trim() === key);
    return match?.SubDivisionName?.trim() || key;
  }
}
