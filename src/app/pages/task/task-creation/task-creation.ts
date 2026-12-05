import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import Swal from 'sweetalert2';

import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';

@Component({
  selector: 'app-task-creation',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgSelectModule],
  templateUrl: './task-creation.html',
  styleUrls: ['../../../components/user/user.css', './task-creation.css']
})
export class TaskCreation implements OnInit {

  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private master = inject(MasterService);

  categories: any[] = [];
  schemes: any[] = [];
  officers: any[] = [];
  districts: any[] = [];
  blocks: any[] = [];
  panchayats: any[] = [];
  checklists: any[] = [];
  locationTypes: any[] = [];

  readonly addressLocationId = 1;

  isSaving = false;

  private delegatedFields: Record<string, any> = {
    district: null,
    block: null,
    panchayat: null,
    address: '',
    duration: null,
    checklist: [],
    officers: []
  };

  form = this.fb.group({
    subject: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.required],
    category: [null, Validators.required],
    scheme: [null, Validators.required],
    isDelegated: [false],
    locationType: [this.addressLocationId],
    district: [null],
    block: [null],
    panchayat: [null],
    address: [''],
    duration: [null as number | null],
    checklist: [[] as number[]],
    officers: [[] as number[]]
  });

  get f() {
    return this.form.controls;
  }

  ngOnInit(): void {
    this.master.getTaskCategory().subscribe(res => this.categories = res.data ?? []);
    this.master.getSchemeList({}).subscribe(res => this.schemes = res.data ?? []);
    this.master.getProfileList().subscribe(res =>
      this.officers = (res.data ?? []).map(o => ({ ...o, label: `${o.Name} (${o.ProfileId})` })));
    this.master.getCheckList().subscribe(res => this.checklists = res.data ?? []);
    this.master.getLocation().subscribe(res =>
      this.locationTypes = [...(res.data ?? [])].sort((a, b) => a.Id - b.Id));
    this.master.getDistrictList().subscribe(res => this.districts = res.data ?? []);
  }

  onDelegatedChange(): void {
    const delegated = this.f.isDelegated.value;

    Object.entries(this.delegatedFields).forEach(([name, empty]) => {
      const control = this.form.get(name)!;
      const validators = name === 'duration' ? [Validators.required, Validators.min(1)] : [Validators.required];
      control.setValidators(delegated ? validators : null);
      if (!delegated) {
        control.reset(empty);
      }
      control.updateValueAndValidity();
    });

    this.blocks = [];
    this.panchayats = [];
  }

  onDistrictChange(): void {
    this.f.block.reset();
    this.f.panchayat.reset();
    this.blocks = [];
    this.panchayats = [];

    const district = this.f.district.value;
    if (district) {
      this.master.getBlockList(String(district)).subscribe(res => this.blocks = res.data ?? []);
    }
  }

  onBlockChange(): void {
    this.f.panchayat.reset();
    this.panchayats = [];

    const district = this.f.district.value;
    const block = this.f.block.value;
    if (district && block) {
      this.master.getPanchayatList(String(district), String(block))
        .subscribe(res => this.panchayats = res.data ?? []);
    }
  }

  clearForm(): void {
    this.form.reset({ isDelegated: false, locationType: this.addressLocationId, checklist: [], officers: [] });
    this.onDelegatedChange();
  }

  save(): void {
    if (this.form.invalid || this.isSaving) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const user = this.auth.user();

    const payload = {
      deptId: String((user as any)?.Department?.Id ?? ''),
      userId: String(user?.UserId ?? ''),
      refNo: '',
      subject: v.subject ?? '',
      description: v.description ?? '',
      categoryId: String(v.category ?? ''),
      schemeId: String(v.scheme ?? ''),
      durationInDays: String(v.duration ?? ''),
      isDelegated: v.isDelegated ? 'Y' : 'N',
      locationType: v.isDelegated ? String(v.locationType ?? '') : '',
      districtId: String(v.district ?? ''),
      blockId: String(v.block ?? ''),
      panchayatId: String(v.panchayat ?? ''),
      address: v.address ?? '',
      checklistIds: (v.checklist ?? []).join(','),
      delegatedToProfileId: (v.officers ?? []).join(','),
      created_AppType: 'Web',
      created_BrowserType: navigator.userAgent
    };

    this.isSaving = true;

    this.master.createTask(payload).subscribe({
      next: res => {
        this.isSaving = false;

        if (res.statuscode === '200') {
          Swal.fire({ icon: 'success', title: 'Success!', text: res.message || 'Task created successfully.', confirmButtonColor: '#15803d' });
          this.clearForm();
          return;
        }

        Swal.fire({ icon: 'error', title: 'Failed!', text: res.message || 'Unable to create task.', confirmButtonColor: '#dc2626' });
      },
      error: err => {
        this.isSaving = false;
        Swal.fire({ icon: 'error', title: 'Error!', text: err?.error?.message || 'Something went wrong.', confirmButtonColor: '#dc2626' });
      }
    });
  }
}
