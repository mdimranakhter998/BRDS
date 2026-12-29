import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { District, Subdivision } from '../../../models/master';

@Component({
  selector: 'app-subdivision-list',
  imports: [FormsModule, NgSelectModule, MasterTable],
  template: `
    <app-master-table
      heading="Subdivision"
      subtitle="Subdivisions by district"
      icon="fa-solid fa-sitemap"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error() || districts.error()"
      [emptyText]="districtCode() ? 'No subdivisions found' : 'Select a district to view its subdivisions'">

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
export class SubdivisionList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly list = new ListState<Subdivision>();

  readonly districtCode = signal<number | null>(null);

  readonly columns: MasterColumn[] = [
    { key: 'SubDivisionName', label: 'Subdivision Name' },
    { key: 'SubDivisionNameHindi', label: 'अनुमंडल का नाम' }
  ];

  constructor() {
    this.districts.load(this.master.getDropdownDistrictList(), only => this.selectDistrict(Number(only.Code)));
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);

    if (code === null) {
      this.list.clear();
      return;
    }
    this.list.load(this.master.getSubDivisionList(String(code)));
  }
}
