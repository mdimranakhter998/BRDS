import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { District, Subdivision, Thana } from '../../../models/master';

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
      [error]="list.error() || subdivisions.error() || districts.error()"
      [emptyText]="subdivisionCode() ? 'No thanas found' : 'Select a district and subdivision to view thanas'">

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

      <div filters class="master-filter">
        <label>Subdivision</label>
        <ng-select
          [items]="subdivisions.rows()"
          bindLabel="SubDivisionName"
          bindValue="SubDivCode"
          placeholder="Select Subdivision"
          [loading]="subdivisions.loading()"
          [disabled]="!districtCode() || subdivisions.isSingle()"
          [clearable]="!subdivisions.isSingle()"
          [ngModel]="subdivisionCode()"
          (ngModelChange)="selectSubdivision($event)" />
      </div>

    </app-master-table>
  `
})
export class ThanaList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly subdivisions = new ListState<Subdivision>();
  readonly list = new ListState<Thana>();

  readonly districtCode = signal<number | null>(null);
  readonly subdivisionCode = signal<string | null>(null);

  readonly columns: MasterColumn[] = [
    { key: 'Police_Station', label: 'Police Station' },
    { key: 'Subdivision_Code', label: 'Subdivision', format: row => this.subdivisionName((row as Thana).Subdivision_Code) },
    { key: 'Circle_Code', label: 'Circle Code' },
    { key: 'Active', label: 'Status', type: 'status' }
  ];

  constructor() {
    this.districts.load(this.master.getDropdownDistrictList(), only => this.selectDistrict(only.Code));
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);
    this.selectSubdivision(null);

    if (code === null) {
      this.subdivisions.clear();
      return;
    }
    this.subdivisions.load(this.master.getSubDivisionList(String(code)), only => this.selectSubdivision(only.SubDivCode));
  }

  private subdivisionName(code: number): string {
    const match = this.subdivisions.rows().find(s => s.SubDivCode.trim() === String(code).trim());
    return match?.SubDivisionName ?? String(code);
  }

  selectSubdivision(code: string | null): void {
    this.subdivisionCode.set(code);
    const districtCode = this.districtCode();

    if (code === null || districtCode === null) {
      this.list.clear();
      return;
    }
    this.list.load(this.master.getDropdownThanaList({
      districtCode: String(districtCode),
      subdivisionCode: code
    }));
  }
}
