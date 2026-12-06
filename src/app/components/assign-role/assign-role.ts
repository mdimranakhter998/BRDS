
import { Component, OnInit,ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MasterService } from '../../services/master-service';
import Swal from 'sweetalert2';

interface LookupOption {
  id: string;
  name: string;
}

interface UserInfo {
  userId: string;
  name: string;
  email: string;
  phone: string;
}

interface AssignedRoleRecord {
  roles: LookupOption[];
  district: LookupOption;
  block: LookupOption;
  panchayat: LookupOption;
  designation: LookupOption;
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

  userId: string | null = null;

  userInfo: UserInfo = {
    userId: '',
    name: '',
    email: '',
    phone: ''
  };

  assignRoleForm!: FormGroup;

  roles: LookupOption[] = [];
  designations: LookupOption[] = [];
  districts: LookupOption[] = [];
  blockList: LookupOption[] = [];
  panchayatList: LookupOption[] = [];

  assignedRoles: AssignedRoleRecord[] = [];

  showAdditionalDetails = false;
  editingIndex: number | null = null;
  saving = false;

  roleLoading = false;
  designationLoading = false;
  districtLoading = false;
  blockLoading = false;
  panchayatLoading = false;

  private blockRequestId = 0;
  private panchayatRequestId = 0;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private masterService: MasterService,
     private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initializeForm();

    this.userId =
      this.route.snapshot.paramMap.get('id') ||
      this.route.snapshot.queryParamMap.get('id');

    this.loadUserInformation();

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.loadRoles();
    this.loadDesignations();
    this.loadDistricts();
  }

  initializeForm(): void {
    this.assignRoleForm = this.fb.group({
      roles: [[], Validators.required],
      district: [null],
      block: [null],
      panchayat: [null],
      designation: [null]
    });
  }

  get f() {
    return this.assignRoleForm.controls;
  }

  get selectedRoleCount(): number {
    return (this.f['roles'].value || []).length;
  }

  get allRolesSelected(): boolean {
    const selected: string[] = this.f['roles'].value || [];

    return this.roles.length > 0 &&
      this.roles.every(role => selected.includes(role.id));
  }

  loadUserInformation(): void {
    let user: any = {};

    const storedUser = sessionStorage.getItem('assignRoleUser');

    if (storedUser) {
      try {
        user = JSON.parse(storedUser);
      } catch (error) {
        console.error('Invalid assignRoleUser data:', error);
      }
    }

    if (!user || Object.keys(user).length === 0) {
      const state = history.state || {};
      user = state.userInfo || state.user || {};
    }

    this.userInfo = {
      userId: String(
        user.userId ??
        user.UserId ??
        user.id ??
        user.Id ??
        this.userId ??
        ''
      ),
      name: String(
        user.name ??
        user.Name ??
        user.fullName ??
        user.FullName ??
        ''
      ),
      email: String(
        user.email ??
        user.Email ??
        user.emailId ??
        user.EmailId ??
        ''
      ),
      phone: String(
        user.phone ??
        user.Phone ??
        user.mobileNo ??
        user.MobileNo ??
        ''
      )
    };
  }

  private getResponseList(response: any): any[] {
    if (Array.isArray(response)) {
      return response;
    }

    if (Array.isArray(response?.data)) {
      return response.data;
    }

    if (Array.isArray(response?.Data)) {
      return response.Data;
    }

    if (Array.isArray(response?.result)) {
      return response.result;
    }

    if (Array.isArray(response?.Result)) {
      return response.Result;
    }

    return [];
  }

  private getValue(item: any, keys: string[]): any {
    for (const key of keys) {
      const actualKey = Object.keys(item || {}).find(
        x => x.toLowerCase() === key.toLowerCase()
      );

      if (
        actualKey &&
        item[actualKey] !== null &&
        item[actualKey] !== undefined
      ) {
        return item[actualKey];
      }
    }

    return null;
  }

  private normalizeList(
    response: any,
    codeKeys: string[],
    nameKeys: string[]
  ): LookupOption[] {

    const data = this.getResponseList(response);

    return data.map(item => ({
      id: String(this.getValue(item, codeKeys) ?? '').trim(),
      name: String(this.getValue(item, nameKeys) ?? '').trim()
    })).filter(item => item.id && item.name);
  }

  private addAllOption(list: LookupOption[]): LookupOption[] {
    return [
      { id: 'ALL', name: 'All' },
      ...list.filter(x => x.id !== 'ALL')
    ];
  }

 loadRoles(): void {
  this.roleLoading = true;
  this.roles = [];
  this.cdr.detectChanges();

  this.masterService.getRoleList().subscribe({
    next: (response: any) => {
      console.log('Role API Response:', response);

      const data = this.getResponseList(response);

      this.roles = this.normalizeList(
        data,
        ['Id', 'RoleId', 'Code'],
        ['Name', 'RoleName', 'Title']
      );

      this.roleLoading = false;
      this.cdr.detectChanges();

      console.log('Loaded Roles:', this.roles);
    },

    error: (error: any) => {
      console.error('Role API Error:', error);

      this.roles = [];
      this.roleLoading = false;
      this.cdr.detectChanges();
    }
  });
}
  loadDesignations(): void {
    this.designationLoading = true;

    this.masterService.getDesignationList().subscribe({
      next: response => {
        this.designations = this.normalizeList(
          response,
          ['Id'],
          ['Name']
        );

        this.designationLoading = false;
      },
      error: error => {
        console.error('Designation API Error:', error);
        this.designations = [];
        this.designationLoading = false;
      }
    });
  }

  loadDistricts(): void {
    this.districtLoading = true;

    this.masterService.getDistrictList().subscribe({
      next: response => {
        const list = this.normalizeList(
          response,
          ['Code'],
          ['Name']
        );

        this.districts = this.addAllOption(list);
        this.districtLoading = false;
      },
      error: error => {
        console.error('District API Error:', error);
        this.districts = this.addAllOption([]);
        this.districtLoading = false;
      }
    });
  }

  onDistrictChange(): void {
    const districtCode = this.f['district'].value;

    this.blockRequestId++;
    this.panchayatRequestId++;

    this.blockLoading = false;
    this.panchayatLoading = false;

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.assignRoleForm.patchValue({
      block: null,
      panchayat: null
    });

    if (!districtCode || districtCode === 'ALL') {
      this.assignRoleForm.patchValue({
        block: 'ALL',
        panchayat: 'ALL'
      });

      return;
    }

    const requestId = this.blockRequestId;
    this.blockLoading = true;

    this.masterService.getBlockList(
      String(districtCode).trim()
    ).subscribe({
      next: response => {
        if (requestId !== this.blockRequestId) {
          return;
        }

        const list = this.normalizeList(
          response,
          ['BlockCode'],
          ['Name']
        );

        this.blockList = this.addAllOption(list);
        this.blockLoading = false;
      },
      error: error => {
        if (requestId !== this.blockRequestId) {
          return;
        }

        console.error('Block API Error:', error);
        this.blockList = this.addAllOption([]);
        this.blockLoading = false;
      }
    });
  }

  onBlockChange(): void {
    const districtCode = this.f['district'].value;
    const blockCode = this.f['block'].value;

    this.panchayatRequestId++;
    this.panchayatLoading = false;
    this.panchayatList = this.addAllOption([]);

    this.assignRoleForm.patchValue({
      panchayat: null
    });

    if (
      !districtCode ||
      districtCode === 'ALL' ||
      !blockCode ||
      blockCode === 'ALL'
    ) {
      this.assignRoleForm.patchValue({
        panchayat: 'ALL'
      });

      return;
    }

    const requestId = this.panchayatRequestId;
    this.panchayatLoading = true;

    this.masterService.getPanchayatList(
      String(districtCode).trim(),
      String(blockCode).trim()
    ).subscribe({
      next: response => {
        if (requestId !== this.panchayatRequestId) {
          return;
        }

        const list = this.normalizeList(
          response,
          ['Code'],
          ['Name']
        );

        this.panchayatList = this.addAllOption(list);
        this.panchayatLoading = false;
      },
      error: error => {
        if (requestId !== this.panchayatRequestId) {
          return;
        }

        console.error('Panchayat API Error:', error);
        this.panchayatList = this.addAllOption([]);
        this.panchayatLoading = false;
      }
    });
  }

  isRoleSelected(roleId: string): boolean {
    const selected: string[] = this.f['roles'].value || [];
    return selected.includes(roleId);
  }

  toggleRole(roleId: string, event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    const selected: string[] = [...(this.f['roles'].value || [])];

    if (checkbox.checked) {
      if (!selected.includes(roleId)) {
        selected.push(roleId);
      }
    } else {
      const index = selected.indexOf(roleId);

      if (index >= 0) {
        selected.splice(index, 1);
      }
    }

    this.f['roles'].setValue(selected);
    this.f['roles'].markAsTouched();
    this.f['roles'].updateValueAndValidity();
  }

  selectAllRoles(event: Event): void {
    const checkbox = event.target as HTMLInputElement;

    this.f['roles'].setValue(
      checkbox.checked ? this.roles.map(x => x.id) : []
    );

    this.f['roles'].markAsTouched();
  }

  toggleAdditionalDetails(event: Event): void {
    const checkbox = event.target as HTMLInputElement;

    this.showAdditionalDetails = checkbox.checked;

    if (!this.showAdditionalDetails) {
      this.resetLocationFields();
    }
  }

  addAdditionalAssignment(): void {
    const raw = this.assignRoleForm.getRawValue();

    const requiredFields = [
      'district',
      'block',
      'panchayat',
      'designation'
    ];

    let invalid = false;

    requiredFields.forEach(field => {
      if (!raw[field]) {
        this.f[field].markAsTouched();
        invalid = true;
      }
    });

    if (invalid) {
      Swal.fire(
        'Required!',
        'Please select District, Block, Panchayat and Designation.',
        'warning'
      );
      return;
    }

    const district = this.districts.find(x => x.id === raw.district);
    const block = this.blockList.find(x => x.id === raw.block);
    const panchayat = this.panchayatList.find(x => x.id === raw.panchayat);
    const designation = this.designations.find(x => x.id === raw.designation);

    if (!district || !block || !panchayat || !designation) {
      Swal.fire(
        'Invalid Selection!',
        'Selected location or designation is invalid.',
        'warning'
      );
      return;
    }

    const selectedRoleIds: string[] = raw.roles || [];

    const record: AssignedRoleRecord = {
      roles: this.roles.filter(role =>
        selectedRoleIds.includes(role.id)
      ),
      district,
      block,
      panchayat,
      designation
    };

    const duplicate = this.assignedRoles.some((item, index) => {
      if (index === this.editingIndex) {
        return false;
      }

      return item.district.id === record.district.id &&
        item.block.id === record.block.id &&
        item.panchayat.id === record.panchayat.id &&
        item.designation.id === record.designation.id;
    });

    if (duplicate) {
      Swal.fire(
        'Already Added!',
        'This additional location assignment already exists.',
        'warning'
      );
      return;
    }

    if (this.editingIndex !== null) {
      this.assignedRoles = this.assignedRoles.map(
        (item, index) =>
          index === this.editingIndex ? record : item
      );
    } else {
      this.assignedRoles = [
        ...this.assignedRoles,
        record
      ];
    }

    this.resetLocationFields();
    this.editingIndex = null;
  }

  editAssignment(item: AssignedRoleRecord): void {
    this.editingIndex = this.assignedRoles.indexOf(item);
    this.showAdditionalDetails = true;

    this.assignRoleForm.patchValue({
      roles: item.roles.map(x => x.id),
      district: item.district.id,
      block: null,
      panchayat: null,
      designation: item.designation.id
    });

    const districtCode = item.district.id;
    const blockCode = item.block.id;
    const panchayatCode = item.panchayat.id;

    if (districtCode === 'ALL') {
      this.blockList = this.addAllOption([]);
      this.panchayatList = this.addAllOption([]);

      this.assignRoleForm.patchValue({
        block: 'ALL',
        panchayat: 'ALL'
      });

      return;
    }

    const blockRequest = ++this.blockRequestId;
    this.blockLoading = true;

    this.masterService.getBlockList(districtCode).subscribe({
      next: response => {
        if (blockRequest !== this.blockRequestId) {
          return;
        }

        this.blockList = this.addAllOption(
          this.normalizeList(response, ['BlockCode'], ['Name'])
        );

        this.blockLoading = false;
        this.assignRoleForm.patchValue({ block: blockCode });

        if (blockCode === 'ALL') {
          this.panchayatList = this.addAllOption([]);
          this.assignRoleForm.patchValue({ panchayat: 'ALL' });
          return;
        }

        const panchayatRequest = ++this.panchayatRequestId;
        this.panchayatLoading = true;

        this.masterService.getPanchayatList(
          districtCode,
          blockCode
        ).subscribe({
          next: panchayatResponse => {
            if (panchayatRequest !== this.panchayatRequestId) {
              return;
            }

            this.panchayatList = this.addAllOption(
              this.normalizeList(panchayatResponse, ['Code'], ['Name'])
            );

            this.panchayatLoading = false;
            this.assignRoleForm.patchValue({
              panchayat: panchayatCode
            });
          },
          error: error => {
            if (panchayatRequest !== this.panchayatRequestId) {
              return;
            }

            console.error('Panchayat API Error:', error);
            this.panchayatLoading = false;
          }
        });
      },
      error: error => {
        if (blockRequest !== this.blockRequestId) {
          return;
        }

        console.error('Block API Error:', error);
        this.blockLoading = false;
      }
    });
  }

  removeAssignment(index: number): void {
    Swal.fire({
      title: 'Are you sure?',
      text: 'Do you want to remove this additional assignment?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Remove',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626'
    }).then(result => {
      if (!result.isConfirmed) {
        return;
      }

      this.assignedRoles = this.assignedRoles.filter(
        (_, i) => i !== index
      );

      if (this.editingIndex === index) {
        this.cancelEdit();
      } else if (
        this.editingIndex !== null &&
        this.editingIndex > index
      ) {
        this.editingIndex--;
      }
    });
  }

  cancelEdit(): void {
    this.editingIndex = null;
    this.resetLocationFields();
  }

  private resetLocationFields(): void {
    this.assignRoleForm.patchValue({
      district: null,
      block: null,
      panchayat: null,
      designation: null
    });

    this.blockRequestId++;
    this.panchayatRequestId++;

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.blockLoading = false;
    this.panchayatLoading = false;
  }

  submitRoleAssignment(): void {
    const selectedRoleIds: string[] = this.f['roles'].value || [];

    if (selectedRoleIds.length === 0) {
      this.f['roles'].markAsTouched();

      Swal.fire(
        'Required!',
        'Please select at least one role.',
        'warning'
      );
      return;
    }

    if (this.editingIndex !== null) {
      Swal.fire(
        'Pending Changes!',
        'Please update or cancel the current additional assignment first.',
        'warning'
      );
      return;
    }

    if (this.showAdditionalDetails) {
      const raw = this.assignRoleForm.getRawValue();

      const hasPartialLocation =
        !!raw.district ||
        !!raw.block ||
        !!raw.panchayat ||
        !!raw.designation;

      if (hasPartialLocation) {
        Swal.fire(
          'Incomplete Assignment!',
          'Please click Add Assignment or clear the additional location details.',
          'warning'
        );
        return;
      }
    }

    const payload = {
      userId: this.userInfo.userId,
      roleIds: selectedRoleIds,
      assignments: this.assignedRoles.map(item => ({
        districtCode: item.district.id,
        blockCode: item.block.id,
        panchayatCode: item.panchayat.id,
        designationId: item.designation.id
      }))
    };

    console.log('Final Role Assignment Payload:', payload);

    Swal.fire(
      'Ready!',
      'Payload is ready. Connect your save API to complete the submission.',
      'info'
    );
  }

  goBack(): void {
    this.router.navigate(['/admin/users']);
  }
}
