import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Block, District, Panchayat } from '../../../models/master';
import { areaType } from '../area-type';

@Component({
  selector: 'app-panchayat-list',
  imports: [FormsModule, NgSelectModule, MasterTable],
  template: `
    <app-master-table
      heading="Panchayat"
      subtitle="Panchayats by district and block"
      icon="fa-solid fa-people-roof"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error() || blocks.error() || districts.error()"
      [emptyText]="blockCode() ? 'No panchayats found' : 'Select a district and block to view panchayats'">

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
        <label>Block</label>
        <ng-select
          [items]="blocks.rows()"
          bindLabel="Name"
          bindValue="BlockCode"
          placeholder="Select Block"
          [loading]="blocks.loading()"
          [disabled]="!districtCode() || blocks.isSingle()"
          [clearable]="!blocks.isSingle()"
          [ngModel]="blockCode()"
          (ngModelChange)="selectBlock($event)" />
      </div>

    </app-master-table>
  `
})
export class PanchayatList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly blocks = new ListState<Block>();
  readonly list = new ListState<Panchayat>();

  readonly districtCode = signal<number | null>(null);
  readonly blockCode = signal<string | null>(null);

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Panchayat Name' },
    { key: 'NameInHindi', label: 'पंचायत का नाम' },
    { key: 'AreaType', label: 'Area Type', format: (row: Panchayat) => areaType(row.AreaType) }
  ];

  constructor() {
    this.districts.load(this.master.getDropdownDistrictList(), only => this.selectDistrict(only.Code));
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);
    this.selectBlock(null);

    if (code === null) {
      this.blocks.clear();
      return;
    }
    this.blocks.load(this.master.getDropdownBlockList(String(code)), only => this.selectBlock(only.BlockCode));
  }

  selectBlock(code: string | null): void {
    this.blockCode.set(code);
    const districtCode = this.districtCode();

    if (code === null || districtCode === null) {
      this.list.clear();
      return;
    }
    this.list.load(this.master.getDropdownPanchayatList(code.trim()));
  }
}
