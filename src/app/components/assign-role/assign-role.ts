import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';

export interface AssignedRoleRecord {
  userId: string;
  district: string;
  designation: string;
  status: string;
  reason?: string | null;
}

@Component({
  selector: 'app-assign-role',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NgSelectModule
  ],
  templateUrl: './assign-role.html',
  styleUrl: './assign-role.css'
})
export class AssignRole implements OnInit {
  assignRoleForm: FormGroup;
  userId: string | null = null;
  saved = false;
  editingIndex: number | null = null;

  assignedRoles: AssignedRoleRecord[] = [
    {
      userId: '101',
      district: 'Patna',
      designation: 'District Officer',
      status: 'active'
    },
    {
      userId: '101',
      district: 'Gaya',
      designation: 'Inspector',
      status: 'inactive',
      reason: 'Transfer'
    }
  ];

  inactiveReasons: string[] = [
    'Resigned',
    'Transfer',
    'Suspend',
    'Release from Additional charges'
  ];

  districts: string[] = [
    'Patna',
    'Gaya',
    'Muzaffarpur',
    'Bhagalpur',
    'Darbhanga'
  ];

  designations: string[] = [
    'District Officer',
    'Block Officer',
    'District Coordinator',
    'Block Coordinator',
    'Inspector',
    'Assistant Inspector',
    'Data Entry Operator',
    'Administrator'
  ];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.assignRoleForm = this.fb.group({
      userId: [{ value: '', disabled: true }],
      district: [null, Validators.required],
      designation: [null, Validators.required],
      status: ['active', Validators.required],
      reason: [null]
    });

    this.assignRoleForm.get('status')?.valueChanges.subscribe((status) => {
      const reasonControl = this.assignRoleForm.get('reason');
      if (status === 'inactive') {
        reasonControl?.setValidators([Validators.required]);
      } else {
        reasonControl?.clearValidators();
        reasonControl?.setValue(null);
      }
      reasonControl?.updateValueAndValidity();
    });
  }

  ngOnInit(): void {
    this.userId =
      this.route.snapshot.paramMap.get('id') ||
      this.route.snapshot.queryParamMap.get('id');
    this.assignRoleForm.patchValue({
      userId: this.userId ?? ''
    });
  }

  get f() {
    return this.assignRoleForm.controls;
  }

  get filteredAssignedRoles(): AssignedRoleRecord[] {
    if (!this.userId) {
      return this.assignedRoles;
    }
    return this.assignedRoles.filter(item => item.userId === this.userId);
  }

  editRole(item: AssignedRoleRecord): void {
    const index = this.assignedRoles.indexOf(item);
    if (index === -1) {
      return;
    }
    this.editingIndex = index;
    this.saved = false;
    this.assignRoleForm.patchValue({
      district: item.district,
      designation: item.designation,
      status: item.status,
      reason: item.reason ?? null
    });
  }

  saveRole(): void {
    if (this.assignRoleForm.invalid) {
      this.assignRoleForm.markAllAsTouched();
      return;
    }

    const raw = this.assignRoleForm.getRawValue();
    const record: AssignedRoleRecord = {
      userId: raw.userId || '-',
      district: raw.district,
      designation: raw.designation,
      status: raw.status,
      reason: raw.status === 'inactive' ? raw.reason : null
    };

    if (this.editingIndex !== null) {
      this.assignedRoles = this.assignedRoles.map((item, idx) =>
        idx === this.editingIndex ? record : item
      );
      this.editingIndex = null;
    } else {
      this.assignedRoles = [...this.assignedRoles, record];
    }

    this.saved = true;
    this.assignRoleForm.patchValue({
      district: null,
      designation: null,
      status: 'active',
      reason: null
    });
    this.assignRoleForm.markAsUntouched();
  }

  goBack(): void {
    this.router.navigate(['/admin/users']);
  }
}
