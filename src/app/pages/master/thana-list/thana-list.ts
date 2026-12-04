import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Block, District, Thana } from '../../../models/master';

@Component({
  selector: 'app-thana-list',
  imports: [FormsModule, NgSelectModule, MasterTable],
  template: `
    <app-master-table
      heading="Thana"
      subtitle="Police stations by district and subdivision"
      icon="fa-solid fa-building-shield"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error() || blocks.error() || districts.error()"
      [emptyText]="subdivisionCode() ? 'No thanas found' : 'Select a district and subdivision to view thanas'">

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

      <div filters class="master-filter">
        <label>Subdivision</label>
        <ng-select
          [items]="subdivisions()"
          placeholder="Select Subdivision"
          [loading]="blocks.loading()"
          [disabled]="!districtCode()"
          [ngModel]="subdivisionCode()"
          (ngModelChange)="selectSubdivision($event)" />
      </div>

    </app-master-table>
  `
})
export class ThanaList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly blocks = new ListState<Block>();
  readonly list = new ListState<Thana>();

  readonly districtCode = signal<number | null>(null);
  readonly subdivisionCode = signal<string | null>(null);

  // There is no subdivision list API yet, so the codes come from the district's blocks
  readonly subdivisions = computed(() =>
    [...new Set(this.blocks.rows().map(b => b.SubDivCode?.trim()).filter(Boolean))].sort()
  );

  readonly columns: MasterColumn[] = [
    { key: 'PS_Code', label: 'Thana Code' },
    { key: 'Police_Station', label: 'Police Station' },
    { key: 'Subdivision_Code', label: 'Subdivision Code' },
    { key: 'Circle_Code', label: 'Circle Code' },
    { key: 'Active', label: 'Status', type: 'status' }
  ];

  constructor() {
    this.districts.load(this.master.getDistrictList());
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);
    this.selectSubdivision(null);

    if (code === null) {
      this.blocks.clear();
      return;
    }
    this.blocks.load(this.master.getBlockList(String(code)));
  }

  selectSubdivision(code: string | null): void {
    this.subdivisionCode.set(code);
    const districtCode = this.districtCode();

    if (code === null || districtCode === null) {
      this.list.clear();
      return;
    }
    this.list.load(this.master.getThanaList({
      districtCode: String(districtCode),
      subdivisionCode: code
    }));
  }
}
