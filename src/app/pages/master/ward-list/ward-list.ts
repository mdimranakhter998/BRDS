import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { MasterService } from '../../../services/master-service';
import { Block, District, Panchayat, Ward } from '../../../models/master';
import { areaType } from '../area-type';

@Component({
  selector: 'app-ward-list',
  imports: [FormsModule, NgSelectModule, MasterTable],
  template: `
    <app-master-table
      heading="Ward"
      subtitle="Wards by district, block and panchayat"
      icon="fa-solid fa-map-pin"
      [columns]="columns"
      [rows]="list.rows()"
      [loading]="list.loading()"
      [error]="list.error() || panchayats.error() || blocks.error() || districts.error()"
      [emptyText]="panchayatCode() ? 'No wards found' : 'Select a district, block and panchayat to view wards'">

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

      <div filters class="master-filter">
        <label>Panchayat</label>
        <ng-select
          [items]="panchayats.rows()"
          bindLabel="Name"
          bindValue="Code"
          placeholder="Select Panchayat"
          [loading]="panchayats.loading()"
          [disabled]="!blockCode() || panchayats.isSingle()"
          [clearable]="!panchayats.isSingle()"
          [ngModel]="panchayatCode()"
          (ngModelChange)="selectPanchayat($event)" />
      </div>

    </app-master-table>
  `
})
export class WardList {

  private master = inject(MasterService);

  readonly districts = new ListState<District>();
  readonly blocks = new ListState<Block>();
  readonly panchayats = new ListState<Panchayat>();
  readonly list = new ListState<Ward>();

  readonly districtCode = signal<number | null>(null);
  readonly blockCode = signal<string | null>(null);
  readonly panchayatCode = signal<number | null>(null);

  readonly columns: MasterColumn[] = [
    { key: 'WardName', label: 'Ward Name' },
    { key: 'VillageName', label: 'Village Name' },
    { key: 'AreaType', label: 'Area Type', format: (row: Ward) => areaType(row.AreaType) }
  ];

  constructor() {
    this.districts.load(this.master.getDropdownDistrictList(), only => this.selectDistrict(Number(only.Code)));
  }

  selectDistrict(code: number | null): void {
    this.districtCode.set(code);
    this.selectBlock(null);

    if (code === null) {
      this.blocks.clear();
      return;
    }
    this.blocks.load(this.master.getDropdownBlockList(String(code)), only => this.selectBlock(String(only.BlockCode)));
  }

  selectBlock(code: string | null): void {
    this.blockCode.set(code);
    this.selectPanchayat(null);
    const districtCode = this.districtCode();

    if (code === null || districtCode === null) {
      this.panchayats.clear();
      return;
    }
    this.panchayats.load(this.master.getDropdownPanchayatList(code.trim()), only => this.selectPanchayat(Number(only.Code)));
  }

  selectPanchayat(code: number | null): void {
    this.panchayatCode.set(code);
    const districtCode = this.districtCode();
    const blockCode = this.blockCode();

    if (code === null || districtCode === null || blockCode === null) {
      this.list.clear();
      return;
    }
    this.list.load(this.master.getDropdownWardList({
      districtCode: String(districtCode),
      blockCode: blockCode.trim(),
      panchayatCode: String(code)
    }));
  }
}
