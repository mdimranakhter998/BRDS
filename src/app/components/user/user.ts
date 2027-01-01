
import { Component, OnInit, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  MatNativeDateModule,
  MAT_DATE_LOCALE,
  DateAdapter,
  NativeDateAdapter,
  MAT_DATE_FORMATS
} from '@angular/material/core';

import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { MasterService } from '../../services/master-service';
import { UserList } from '../user-list/user-list';
import Swal from 'sweetalert2';

export const APP_DATE_FORMATS = {
  parse: { dateInput: 'DD/MM/YYYY' },
  display: {
    dateInput: {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    },
    monthYearLabel: { month: 'short', year: 'numeric' },
    dateA11yLabel: {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    },
    monthYearA11yLabel: {
      month: 'long',
      year: 'numeric'
    }
  }
};

export class CustomDateAdapter extends NativeDateAdapter {
  override parse(value: any): Date | null {
    if (value instanceof Date && !isNaN(value.getTime())) {
      return value;
    }

    if (typeof value !== 'string' || !value.trim()) {
      return null;
    }

    const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (!match) return null;

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }
}

export interface MasterOption {
  code: string;
  name: string;
}

export interface UserRecord {
  id: number;
  username?: string;
  profileId?: number | string;
  deptId?: number | string;
  profileTypeId?: number | string;
  name: string;
  gender: string;
  employmentType: string;
  dob: Date | string | null;
  email: string;
  phone: string;
  altPhone: string;
  aadhaar: string;
  department: string;
  designation: string;
  district: string;
  block: string;
  panchayat: string;
  panchayatName?: string;
  isActive?: string;
}

@Component({
  selector: 'app-user',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NgSelectModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatNativeDateModule,
    UserList
  ],
  providers: [
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' },
    {
      provide: DateAdapter,
      useClass: CustomDateAdapter,
      deps: [MAT_DATE_LOCALE]
    },
    { provide: MAT_DATE_FORMATS, useValue: APP_DATE_FORMATS }
  ],
  templateUrl: './user.html',
  styleUrl: './user.css'
})
export class User implements OnInit {

  private auth = inject(AuthService);
  readonly loggedInUser = this.auth.user;
  private fb = inject(FormBuilder);
  private masterService = inject(MasterService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  userForm!: FormGroup;
showConfirmAadhaar = false;
  users: UserRecord[] = [];

  showForm = false;
  isEditMode = false;
  editingId: number | null = null;

  @ViewChild(UserList) userList!: UserList;

  isSaving = false;
  showAadhaar = false;

  minDobDate = new Date(1900, 0, 1);
  maxDobDate = new Date();

  departments: MasterOption[] = [];
  designations: MasterOption[] = [];
  districts: MasterOption[] = [];
  blockList: MasterOption[] = [];
  panchayatList: MasterOption[] = [];

  isDepartmentAssigned = false;
  isDistrictAssigned = false;

  private blockRequestId = 0;
  private panchayatRequestId = 0;

  genders = [
    { value: 'M', label: 'Male' },
    { value: 'F', label: 'Female' },
    { value: 'O', label: 'Other' }
  ];

  employmentTypes = [
    { value: 'R', label: 'Regular' },
    { value: 'C', label: 'Contractual' },
    { value: 'O', label: 'OutSource' }

  ];

  get f() {
    return this.userForm.controls;
  }

  get canCreateUser(): boolean {
    return this.auth.hasPermission('USER_ADD');
  }

  get canEditUser(): boolean {
    return this.auth.hasPermission('USER_EDIT');
  }

  get canDeleteUser(): boolean {
    return this.auth.hasPermission('USER_DELETE');
  }

  get canManagePosting(): boolean {
    return this.auth.hasPermission('USER_POSTING');
  }

  ngOnInit(): void {
    this.initializeForm();

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.loadDepartments();
    this.loadDesignations();
    this.loadDistricts();

    if (this.route.snapshot.data['mode'] === 'create') {
      this.openAddForm();
    }
  }

  initializeForm(): void {
    this.userForm = this.fb.group({
      name: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.maxLength(100),
          Validators.pattern(/^[a-zA-Z ]+$/)
        ]
      ],
      gender: [null, Validators.required],
      employmentType: [null, Validators.required],
      dob: [null],
      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.maxLength(254)
        ]
      ],
      phone: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[6-9][0-9]{9}$/)
        ]
      ],
      altPhone: [
        '',
        Validators.pattern(/^[6-9][0-9]{9}$/)
      ],
      aadhaar: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{12}$/),
          control => {
            const value = String(control.value ?? '');

            if (!value || !/^[0-9]{12}$/.test(value)) {
              return null;
            }

            return this.isValidAadhaar(value)
              ? null
              : { invalidAadhaar: true };
          }
        ]
      ],
      confirmAadhaar: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{12}$/)
        ]
      ],
      department: [null, Validators.required],
      designation: [null, Validators.required],
     district: ['0', Validators.required],
      block: ['0', Validators.required],
      panchayat: ['0', Validators.required]
    });
  }

  private getResponseList(response: any): any[] {
    if (Array.isArray(response)) {
      return response;
    }

    if (Array.isArray(response?.data)) {
      return response.data;
    }

    return [];
  }

  private normalizeList(
    response: any,
    codeKeys: string[],
    nameKeys: string[]
  ): MasterOption[] {

    const data = this.getResponseList(response);

    return data.map(item => {
      let code: any = '';
      let name: any = '';
      const itemKeys = Object.keys(item ?? {});

      for (const key of codeKeys) {
        const actualKey = itemKeys.find(
          itemKey => itemKey.toLowerCase() === key.toLowerCase()
        );
        if (actualKey && item[actualKey] !== null && item[actualKey] !== undefined) {
          code = item[actualKey];
          break;
        }
      }

      for (const key of nameKeys) {
        const actualKey = itemKeys.find(
          itemKey => itemKey.toLowerCase() === key.toLowerCase()
        );
        if (actualKey && item[actualKey] !== null && item[actualKey] !== undefined) {
          name = item[actualKey];
          break;
        }
      }

      return {
        code: String(code).trim(),
        name: String(name).trim()
      };
    }).filter(item => item.code && item.name);
  }

  private normalizeBlocks(response: any): MasterOption[] {
    return this.getResponseList(response)
      .map(block => ({
        code: String(block?.BlockCode ?? '').trim(),
        name: String(block?.Name ?? '').trim()
      }))
      .filter(block => block.code !== '' && block.name !== '');
  }

 private addAllOption(list: MasterOption[]): MasterOption[] {
  return [
    { code: '0', name: 'All' },
    ...list.filter(x => x.code !== '0' && x.code !== 'ALL')
  ];
}

  loadDepartments(): void {
    const userDepartmentId = this.getLoggedInDepartmentId();
    this.isDepartmentAssigned = false;

    this.masterService.getDropdownDepartmentList().subscribe({
      next: response => {
        const departments = this.normalizeList(
          response,
          ['DepartmentId'],
          ['DepartmentName']
        );
        this.departments = departments;

        if (!userDepartmentId) {
          this.isDepartmentAssigned = false;
          this.userForm.patchValue({ department: null });
          return;
        }

        const matchingDepartment = departments.find(
          department =>
            department.code === userDepartmentId ||
            Number(department.code) === Number(userDepartmentId)
        );

        this.isDepartmentAssigned = Boolean(matchingDepartment);
        this.userForm.patchValue({
          department: matchingDepartment?.code ?? null
        });

        if (!matchingDepartment) {
          console.error(
            'Logged-in department not found in department master:',
            userDepartmentId
          );
        }

      },
      error: error => {
        console.error('Department API Error:', error);
      }
    });
  }

  private getLoggedInDepartmentId(): string | null {
    const user = this.loggedInUser();
    const departmentId =
      user?.Department?.Id ??
      user?.DeptId ??
      user?.Departments?.[0]?.Id ??
      this.auth.deptId;
    const normalizedId = String(departmentId ?? '').trim();

    return normalizedId && Number(normalizedId) > 0
      ? normalizedId
      : null;
  }

  loadDesignations(): void {
    this.masterService.getDropdownDesignationList().subscribe({
      next: response => {
        console.log(response)
        this.designations = this.normalizeList(
          response,
          ['Id'],
          ['Name']
        );

      },
      error: error => {
        console.error('Designation API Error:', error);
        this.designations = [];
      }
    });
  }

loadDistricts(): void {
  const userDistrictId = this.getLoggedInDistrictCode();

  this.isDistrictAssigned = userDistrictId !== null;

  

  this.masterService.getDropdownDistrictList().subscribe({
    next: (response) => {
    console.log(response)
      const list = this.normalizeList(
        response,
        ['Code'],
        ['Name']
      );

      if (this.isDistrictAssigned) {
        console.log(userDistrictId,this.districts)
        this.districts = list.filter(
          district =>
            Number(district.code) === Number(userDistrictId)
        );
       
        if (this.districts.length > 0) {

          this.userForm.patchValue({
            district: this.districts[0].code,
            block: '0',
            panchayat: '0'
          });

          this.onDistrictChange();

        } else {

          console.error(
            'District not found in district master:',
            userDistrictId
          );

          this.districts = [];

          this.userForm.patchValue({
            district: null,
            block: '0',
            panchayat: '0'
          });
        }

      } else {

        this.districts = this.addAllOption(list);

        this.userForm.patchValue({
            district: '0',
            block: '0',
            panchayat: '0'
          });
          }

    },

    error: (error) => {
      console.error('District API Error:', error);

      this.districts = this.isDistrictAssigned
        ? []
        : this.addAllOption([]);

    }
  });
}

private getLoggedInDistrictCode(): string | null {
  const currentPosting = this.auth.currentPosting();
  const districtId =
    currentPosting?.District?.Id ??
    currentPosting?.DistrictCode ??
    this.loggedInUser()?.District?.Id;
  const districtCode = String(districtId ?? '').trim();

  return districtCode && Number(districtCode) > 0
    ? districtCode
    : null;
}

  onDistrictChange(): void {

    const districtCode = this.userForm.get('district')?.value;

    this.blockRequestId++;
    this.panchayatRequestId++;

    if (!districtCode || districtCode === '0') {
  this.blockList = this.addAllOption([]);
  this.panchayatList = this.addAllOption([]);

  this.userForm.patchValue({
    block: '0',
    panchayat: '0'
  });

  return;
}
    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.userForm.patchValue({
      block: null,
      panchayat: null
    });

    const requestId = this.blockRequestId;

    this.masterService.getDropdownBlockList(
      String(districtCode).trim()
    ).subscribe({
      next: response => {
        if (requestId !== this.blockRequestId) {
          return;
        }

        this.blockList = this.addAllOption(
          this.normalizeBlocks(response)
        );
      },

      error: error => {

        if (requestId !== this.blockRequestId) {
          return;
        }

        console.error('Block API Error:', error);

        this.blockList = this.addAllOption([]);
      }
    });
  }

  onBlockChange(): void {

    const districtCode = this.userForm.get('district')?.value;
    const blockCode = this.userForm.get('block')?.value;

    this.panchayatRequestId++;
    if (
  !districtCode ||
  districtCode === '0' ||
  !blockCode ||
  blockCode === '0'
) {
  this.panchayatList = this.addAllOption([]);

  this.userForm.patchValue({
    panchayat: '0'
  });

  return;
}

    this.panchayatList = this.addAllOption([]);

    this.userForm.patchValue({
      panchayat: null
    });

    const requestId = this.panchayatRequestId;

    this.masterService.getDropdownPanchayatList(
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
      },

      error: error => {

        if (requestId !== this.panchayatRequestId) {
          return;
        }

        console.error('Panchayat API Error:', error);

        this.panchayatList = this.addAllOption([]);
      }
    });
  }

  allowOnlyNameCharacters(event: Event): void {
    const input = event.target as HTMLInputElement;

    input.value = input.value.replace(/[^a-zA-Z ]/g, '');

    this.userForm.get('name')?.setValue(input.value);
  }

  allowOnlyNumbers(event: Event): void {
    const input = event.target as HTMLInputElement;

    input.value = input.value.replace(/[^0-9]/g, '').slice(0, 10);

    const controlName = input.getAttribute('formControlName');

    if (controlName) {
      this.userForm.get(controlName)?.setValue(input.value);
    }
  }

  allowOnlyAadhaarNumbers(event: Event): void {
    const input = event.target as HTMLInputElement;

    input.value = input.value.replace(/[^0-9]/g, '').slice(0, 12);

    this.userForm.get('aadhaar')?.setValue(input.value);
  }

  allowOnlyConfirmAadhaarNumbers(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = input.value.replace(/[^0-9]/g, '').slice(0, 12);
    this.userForm.get('confirmAadhaar')?.setValue(input.value);
  }

  isValidAadhaar(aadhaar: string): boolean {
    const number = String(aadhaar ?? '').trim();
    if (!/^[0-9]{12}$/.test(number)) return false;

    const d = [
      [0,1,2,3,4,5,6,7,8,9],
      [1,2,3,4,0,6,7,8,9,5],
      [2,3,4,0,1,7,8,9,5,6],
      [3,4,0,1,2,8,9,5,6,7],
      [4,0,1,2,3,9,5,6,7,8],
      [5,9,8,7,6,0,4,3,2,1],
      [6,5,9,8,7,1,0,4,3,2],
      [7,6,5,9,8,2,1,0,4,3],
      [8,7,6,5,9,3,2,1,0,4],
      [9,8,7,6,5,4,3,2,1,0]
    ];

    const p = [
      [0,1,2,3,4,5,6,7,8,9],
      [1,5,7,6,2,8,3,0,9,4],
      [5,8,0,3,7,9,6,1,4,2],
      [8,9,1,6,0,4,3,5,2,7],
      [9,4,5,3,1,2,6,8,7,0],
      [4,2,8,6,5,7,3,9,0,1],
      [2,7,9,3,8,0,6,4,1,5],
      [7,0,4,6,9,1,3,2,5,8]
    ];

    let checksum = 0;
    number.split('').reverse().map(Number).forEach((digit, index) => {
      checksum = d[checksum][p[index % 8][digit]];
    });

    return checksum === 0;
  }

  toggleAadhaarVisibility(): void {
    this.showAadhaar = !this.showAadhaar;
  }

  openAddForm(): void {
    if (!this.canCreateUser) {
      return;
    }

    this.isEditMode = false;
    this.editingId = null;
    this.showAadhaar = false;

    this.resetDependentLists();
    this.userForm.reset(this.defaultFormValues());
    this.userForm.get('aadhaar')?.enable();

    if (this.isDistrictAssigned) {
      this.onDistrictChange();
    }

    this.showForm = true;
  }


private loadEditDependentLists(user: UserRecord): void {
  const districtCode = String(user.district ?? '').trim();
  const blockCode = String(user.block ?? '').trim();
  const panchayatCode = String(user.panchayat ?? '').trim();
  const panchayatName = String(user.panchayatName ?? '').trim();

  this.resetDependentLists();

  if (!districtCode || districtCode === '0' || districtCode.toUpperCase() === 'ALL') {
    return;
  }

  const blockRequestId = ++this.blockRequestId;

  this.masterService.getDropdownBlockList(districtCode).subscribe({
    next: response => {
      if (blockRequestId !== this.blockRequestId) return;

      const blocks = this.normalizeBlocks(response);
      this.blockList = this.addAllOption(blocks);

      const selectedBlock = blocks.find(
        x => String(x.code).trim() === blockCode
      );

      if (!selectedBlock) {
        console.error('Block not found in block master:', blockCode, response);
        return;
      }

      this.userForm.patchValue({
        block: selectedBlock.code
      }, { emitEvent: false });

      if (!panchayatCode || panchayatCode === '0' || panchayatCode.toUpperCase() === 'ALL') {
        return;
      }

      const profilePanchayat: MasterOption = {
        code: panchayatCode,
        name: panchayatName || 'Selected Panchayat'
      };

      // Display the profile's Panchayat immediately while the master list loads.
      this.panchayatList = this.addAllOption([profilePanchayat]);
      this.userForm.patchValue({
        panchayat: panchayatCode
      }, { emitEvent: false });

      const panchayatRequestId = ++this.panchayatRequestId;

      this.masterService.getDropdownPanchayatList(selectedBlock.code).subscribe({
        next: panchayatResponse => {
          if (panchayatRequestId !== this.panchayatRequestId) return;

          const masterPanchayats = this.normalizeList(
            panchayatResponse,
            ['Code', 'PanchayatCode', 'PanchayatId', 'Id'],
            ['Name', 'PanchayatName']
          );

          const matchedPanchayat = masterPanchayats.find(
            x => String(x.code).trim() === panchayatCode
          );

          const finalPanchayats = matchedPanchayat
            ? masterPanchayats
            : [...masterPanchayats, profilePanchayat];

          this.panchayatList = this.addAllOption(finalPanchayats);
          this.userForm.patchValue({
            panchayat: matchedPanchayat?.code ?? profilePanchayat.code
          }, { emitEvent: false });

          if (!matchedPanchayat) {
            console.warn(
              'Selected Panchayat not found in master API; using profile value.',
              profilePanchayat,
              panchayatResponse
            );
          }
        },
        error: error => {
          console.error('Panchayat API Error:', error);
          this.panchayatList = this.addAllOption([profilePanchayat]);
          this.userForm.patchValue({
            panchayat: profilePanchayat.code
          }, { emitEvent: false });
        }
      });
    },
    error: error => {
      console.error('Block API Error:', error);
      this.blockList = this.addAllOption([]);
    }
  });
}

  openUserPosting(user: UserRecord): void {

    if (!this.canManagePosting) {
      return;
    }

    const userId = String(user.id ?? '').trim();
    const deptId = String(user.deptId || this.auth.deptId).trim();

    if (!userId || !deptId) {

      Swal.fire(
        'Missing Information!',
        'User ID or Department ID is missing.',
        'warning'
      );

      return;
    }

    sessionStorage.setItem(
      'assignRoleUser',
      JSON.stringify({
        ...user,
        id: userId,
        deptId
      })
    );

    this.router.navigate(['/admin/user-posting']);
  }

  editUser(user: UserRecord): void {
    if (!this.canEditUser) {
      return;
    }

    this.masterService.getUserProfileById(
        String(user.id)
    ).subscribe({
      next: response => {
        console.log("profile",response)
        const item = response.data;
        console.log('Fetched User Details:', item);
        if (!item) {
          Swal.fire('Information!', 'User details not found.', 'info');
          return;
        }

        this.isEditMode = true;
        this.editingId = user.id;

        this.resetDependentLists();

        this.userForm.patchValue({
          name: item.Name ?? '',
          gender: item.Gender?.toUpperCase() ?? null,
          employmentType: item.IsPermanent ?? null,
          dob: item.DOB ? this.parseDobValue(item.DOB) : null,
          email: item.Email?.trim() ?? '',
          stateId:"0",
          phone: item.MobileNo?.trim() ?? '',
          altPhone: item.AlternateMobileNo?.trim() ?? '',
          aadhaar: item.AadhaarNo ?? '',
          confirmAadhaar: item.AadhaarNo ?? '',
          department: String(item.DeptId ?? ''),
          designation: String(item.DesignationId ?? ''),
          district: item.DistrictId
            ? String(item.DistrictId)
            : '0',
          block: item.BlockId
            ? String(item.BlockId)
            : '0',
         panchayat: item.PanchayatId
            ? String(item.PanchayatId)
            : '0'
        });

        this.showForm = true;

        const editRecord: UserRecord = {
          ...user,
          district: item.DistrictId
            ? String(item.DistrictId)
            : '0',
          block: item.BlockId
            ? String(item.BlockId)
            : '0',
          panchayat: item.PanchayatId
            ? String(item.PanchayatId)
            : '0',
          panchayatName: item.PanchayatName ?? ''
        };

        this.loadEditDependentLists(editRecord);
      },

      error: error => {
        console.error('Get User By ID Error:', error);

        Swal.fire(
          'Error!',
          'Unable to fetch user details.',
          'error'
        );
      }
    });
  }

  private resetDependentLists(): void {
    this.blockRequestId++;
    this.panchayatRequestId++;

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

  }

  private defaultFormValues(): any {

  const userDistrictId = this.getLoggedInDistrictCode();

  return {
    name: '',
    gender: null,
   employmentType: null,
    dob: null,
    email: '',
    phone: '',
    altPhone: '',
    aadhaar: '',
    confirmAadhaar: '',

    department: this.getLoggedInDepartmentId(),

    designation: null,

    district: this.isDistrictAssigned && userDistrictId
  ? userDistrictId
  : '0',

block: '0',
panchayat: '0'
  };
}

  clearForm(): void {
    this.userForm.reset(this.defaultFormValues());

    this.resetDependentLists();

    if (this.isDistrictAssigned) {
      this.onDistrictChange();
    }

    this.showAadhaar = false;
  }

  private parseDobValue(value: any): Date | null {
    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      return isNaN(value.getTime())
        ? null
        : new Date(
            value.getFullYear(),
            value.getMonth(),
            value.getDate()
          );
    }

    const text = String(value).trim();

    if (!text) {
      return null;
    }

    let year: number;
    let month: number;
    let day: number;

    const dmy = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (dmy) {
      day = Number(dmy[1]);
      month = Number(dmy[2]);
      year = Number(dmy[3]);
    } else if (iso) {
      year = Number(iso[1]);
      month = Number(iso[2]);
      day = Number(iso[3]);
    } else {
      const parsed = new Date(text);

      if (isNaN(parsed.getTime())) {
        return null;
      }

      return new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate()
      );
    }

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  private formatDate(value: any): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
      return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  saveUser(): void {
    if (this.isEditMode ? !this.canEditUser : !this.canCreateUser) {
      return;
    }

    const aadhaar = String(this.userForm.get('aadhaar')?.value ?? '').trim();
    const confirmAadhaar = String(this.userForm.get('confirmAadhaar')?.value ?? '').trim();

    if (aadhaar !== confirmAadhaar) {
      this.userForm.get('confirmAadhaar')?.markAsTouched();
      Swal.fire(
        'Aadhaar Mismatch!',
        'Aadhaar Number and Confirm Aadhaar Number must be the same.',
        'warning'
      );
      return;
    }

    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    if (this.isSaving) {
      return;
    }

    const formValue = this.userForm.getRawValue();

    const profilePayload = {
      userId: '',
      roleId: '',
      userTypeId: '',

      name: String(formValue.name || ''),
      gender: String(formValue.gender || ''),
      dob: this.formatDate(formValue.dob),

      mobileNo: String(formValue.phone || ''),
      alternateMobileNo: String(formValue.altPhone || ''),

      email: String(formValue.email || ''),
      aadhaarNo: String(formValue.aadhaar || ''),

      deptId: String(formValue.department || '36'),
      designationId: String(formValue.designation || ''),

      isPermanent: String(formValue.employmentType || ''),

      photo: '',
      stateId: '',

      districtId: String(formValue.district ?? '0'),
    blockId: String(formValue.block ?? '0'),
    panchayatId: String(formValue.panchayat ?? '0'),

      appType: 'W'
    };

    const payload = this.isEditMode
      ? { ...profilePayload, id: String(this.editingId) }
      : profilePayload;

    this.isSaving = true;

    const request$ = this.isEditMode
      ? this.masterService.updateUserProfile(payload)
      : this.masterService.saveUserProfile(payload);

    request$.subscribe({
  next: (response: any) => {

    this.isSaving = false;

    console.log('API Response:', response);

    const succeeded = response?.status === true ||
      (
        response?.status !== false &&
        (
          response?.statuscode === '200' ||
          response?.statusCode === '200' ||
          response?.statusCode === 200
        )
      );

    if (succeeded) {

      Swal.fire({
        icon: 'success',
        title: 'Success!',
        text: response.message ||
          (this.isEditMode
            ? 'User updated successfully.'
            : 'User created successfully.'),
        confirmButtonText: 'OK',
        confirmButtonColor: '#15803d'
      }).then(() => {

        this.cancelForm();
        this.loadDepartments();
        this.loadDesignations();
        this.loadDistricts();
        this.userList?.loadUsers();

      });

    } else {

     Swal.fire({
      icon: 'info',
      title: 'Information!',
      text: response?.message || 'Unable to save user.',
      confirmButtonText: 'OK'
    });

    }
  },

  error: (error: any) => {

    this.isSaving = false;

    console.error('Save User Error:', error);

    Swal.fire({
      icon: 'error',
      title: 'Error!',
      text: error?.error?.message ||
        'Something went wrong.',
      confirmButtonText: 'OK'
    });

  }
});
  }
  private dobAlertShown = false;
formatDobInput(event: Event): void {
  const input = event.target as HTMLInputElement;

  let digits = input.value.replace(/\D/g, '').slice(0, 8);

  let formatted = digits;

  if (digits.length > 4) {
    formatted =
      digits.substring(0, 2) + '/' +
      digits.substring(2, 4) + '/' +
      digits.substring(4);
  } else if (digits.length > 2) {
    formatted =
      digits.substring(0, 2) + '/' +
      digits.substring(2);
  }

  input.value = formatted;

  if (digits.length === 8) {
    const day = Number(digits.substring(0, 2));
    const month = Number(digits.substring(2, 4));
    const year = Number(digits.substring(4, 8));

    const currentYear = new Date().getFullYear();
    const date = new Date(year, month - 1, day);

    const validDate =
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day;

    if (year > currentYear) {
      this.userForm.get('dob')?.setErrors({ futureDate: true });

      if (!this.dobAlertShown) {
        this.dobAlertShown = true;

        Swal.fire({
          icon: 'warning',
          title: 'Invalid Date of Birth!',
          html: `Future date of birth is not allowed.<br>
          <b>Allowed Year:</b> 1900–${currentYear}<br>
          <b>Allowed Format:</b> DD/MM/YYYY<br>
          <b>Example:</b> 01/01/1990`
        });
      }

      return;
    }

    if (year < 1900 || !validDate) {
      this.userForm.get('dob')?.setErrors({ invalidDob: true });

      if (!this.dobAlertShown) {
        this.dobAlertShown = true;

        Swal.fire({
          icon: 'warning',
          title: 'Invalid Date!',
          text: 'Please enter a valid DOB in DD/MM/YYYY format.'
        });
      }

      return;
    }

    this.dobAlertShown = false;
    this.userForm.get('dob')?.setErrors(null);
  } else {
    this.dobAlertShown = false;
  }
}
validateDobInput(event: Event): void {
  const input = event.target as HTMLInputElement;
  const control = this.userForm.get('dob');

  const value = input.value.trim();

  if (!value) return;

  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  let errorMessage = '';

  if (!match) {
    errorMessage = 'Please enter DOB in DD/MM/YYYY format.';
  } else {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);

    const dob = new Date(year, month - 1, day);
    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const validDate =
      dob.getFullYear() === year &&
      dob.getMonth() === month - 1 &&
      dob.getDate() === day;

    if (year < 1900) {
      errorMessage = 'Year must be 1900 or later.';
    } else if (!validDate) {
      errorMessage = 'Please enter a valid date. Check day and month.';
    } else if (dob > today) {
      errorMessage = 'Future date of birth is not allowed.';
    }
  }

  if (errorMessage) {
    input.value = '';
    control?.reset(null);
    control?.markAsTouched();
    control?.updateValueAndValidity();

    Swal.fire({
      icon: 'warning',
      title: 'Invalid Date of Birth!',
      html: `
        ${errorMessage}<br><br>
        <b>Allowed Format:</b> DD/MM/YYYY<br>
        <b>Day:</b> 01–31 (according to month)<br>
        <b>Month:</b> 01–12<br>
        <b>Year:</b> 1900 to today's date<br><br>
        <b>Example:</b> 15/08/1990
      `,
      confirmButtonText: 'OK'
    }).then(() => {
      input.focus();
    });
  }
}
  cancelForm(): void {
    this.showForm = false;
    this.isEditMode = false;
    this.editingId = null;
    this.isSaving = false;

    this.userForm.reset(this.defaultFormValues());
     this.userForm.get('aadhaar')?.enable();
    this.resetDependentLists();

    this.showAadhaar = false;
  }

  deleteUser(user: UserRecord): void {
    if (!this.canDeleteUser) {
      return;
    }

    Swal.fire({
      title: 'Are you sure?',
      text: `Do you want to delete ${user.name}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b'
    }).then(result => {

      if (!result.isConfirmed) return;

      this.masterService.deleteUserProfile(user.id).subscribe({
        next: response => {

          if (response.statuscode === '200') {

            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: response.message || 'User deleted successfully.',
              confirmButtonColor: '#15803d'
            });

            this.userList?.loadUsers();

          } else {

           Swal.fire(
          'Information!',
          response.message || 'Unable to delete user.',
          'info'
        );
          }
        },

        error: error => {

          console.error('Delete User Error:', error);

          Swal.fire(
            'Error!',
            error?.error?.message || 'Unable to delete user.',
            'error'
          );
        }
      });
    });
  }
}
