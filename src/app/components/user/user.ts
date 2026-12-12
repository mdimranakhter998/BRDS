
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
  private fb = inject(FormBuilder);
  private masterService = inject(MasterService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  userForm!: FormGroup;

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

  departmentLoading = false;
  designationLoading = false;
  districtLoading = false;
  blockLoading = false;
  panchayatLoading = false;

  // Logged-in user district assigned status
  isDistrictAssigned = false;

  private blockRequestId = 0;
  private panchayatRequestId = 0;

  genders = [
    { value: 'M', label: 'Male' },
    { value: 'F', label: 'Female' },
    { value: 'O', label: 'Other' }
  ];

  employmentTypes = [
    { value: 'Y', label: 'Permanent' },
    { value: 'N', label: 'Contractual' }
  ];

  get f() {
    return this.userForm.controls;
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
      employmentType: ['Y', Validators.required],
      dob: [null, Validators.required],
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
          Validators.pattern(/^[0-9]{12}$/)
        ]
      ],
      department: [null, Validators.required],
      designation: [null, Validators.required],
      district: ['ALL', Validators.required],
      block: ['ALL', Validators.required],
      panchayat: ['ALL', Validators.required]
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

      for (const key of codeKeys) {
        if (item[key] !== null && item[key] !== undefined) {
          code = item[key];
          break;
        }
      }

      for (const key of nameKeys) {
        if (item[key] !== null && item[key] !== undefined) {
          name = item[key];
          break;
        }
      }

      return {
        code: String(code).trim(),
        name: String(name).trim()
      };
    }).filter(item => item.code && item.name);
  }

  private addAllOption(list: MasterOption[]): MasterOption[] {
    return [
      { code: 'ALL', name: 'All' },
      ...list
    ];
  }

  loadDepartments(): void {
    this.departmentLoading = true;

    this.masterService.getDepartmentList().subscribe({
      next: response => {
        this.departments = this.normalizeList(
          response,
          ['DepartmentId'],
          ['DepartmentName']
        );

        const deptId = String(
          (this.auth.user() as any)?.Department?.Id ?? ''
        );

      

        this.userForm.patchValue({
          department: deptId
        });

        this.departmentLoading = false;
      },
      error: error => {
        console.error('Department API Error:', error);
        this.departmentLoading = false;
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

  // DISTRICT LOGIC
loadDistricts(): void {
  this.districtLoading = true;

  // Get logged-in user's assigned district
  const loggedInUser = this.auth.user() as any;
  const userDistrictId = loggedInUser?.District?.Id ?? null;

  // Check whether district is assigned
  this.isDistrictAssigned =
    userDistrictId !== null &&
    userDistrictId !== undefined &&
    Number(userDistrictId) !== 0;

  

  this.masterService.getDistrictList().subscribe({
    next: (response) => {

      const list = this.normalizeList(
        response,
        ['Code'],
        ['Name']
      );

      if (this.isDistrictAssigned) {

        // Show only the district assigned to logged-in user
        this.districts = list.filter(
          district =>
            Number(district.code) === Number(userDistrictId)
        );
       
        if (this.districts.length > 0) {

          // Auto-select assigned district
          this.userForm.patchValue({
            district: this.districts[0].code,
            block: 'ALL',
            panchayat: 'ALL'
          });

          // Automatically load blocks of assigned district
          this.onDistrictChange();

        } else {

          console.error(
            'District not found in district master:',
            userDistrictId
          );

          this.districts = [];

          this.userForm.patchValue({
            district: null,
            block: 'ALL',
            panchayat: 'ALL'
          });
        }

      } else {

        // No district assigned: show all districts with All option
        this.districts = this.addAllOption(list);

        this.userForm.patchValue({
          district: 'ALL',
          block: 'ALL',
          panchayat: 'ALL'
        });
      }

      this.districtLoading = false;
    },

    error: (error) => {
      console.error('District API Error:', error);

      this.districts = this.isDistrictAssigned
        ? []
        : this.addAllOption([]);

      this.districtLoading = false;
    }
  });
}
  onDistrictChange(): void {

    const districtCode = this.userForm.get('district')?.value;

    this.blockRequestId++;
    this.panchayatRequestId++;

    this.blockLoading = false;
    this.panchayatLoading = false;

    if (!districtCode || districtCode === 'ALL') {

      this.blockList = this.addAllOption([]);
      this.panchayatList = this.addAllOption([]);

      this.userForm.patchValue({
        block: 'ALL',
        panchayat: 'ALL'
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

    const districtCode = this.userForm.get('district')?.value;
    const blockCode = this.userForm.get('block')?.value;

    this.panchayatRequestId++;
    this.panchayatLoading = false;

    if (
      !districtCode ||
      districtCode === 'ALL' ||
      !blockCode ||
      blockCode === 'ALL'
    ) {

      this.panchayatList = this.addAllOption([]);

      this.userForm.patchValue({
        panchayat: 'ALL'
      });

      return;
    }

    this.panchayatList = this.addAllOption([]);

    this.userForm.patchValue({
      panchayat: null
    });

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

  toggleAadhaarVisibility(): void {
    this.showAadhaar = !this.showAadhaar;
  }

  openAddForm(): void {
    this.isEditMode = false;
    this.editingId = null;
    this.showAadhaar = false;

    this.resetDependentLists();
    this.userForm.reset(this.defaultFormValues());

    if (this.isDistrictAssigned) {
      this.onDistrictChange();
    }

    this.showForm = true;
  }

  private loadEditDependentLists(user: UserRecord): void {

    const districtCode = user.district;

    if (!districtCode || districtCode === 'ALL') {
      this.blockList = this.addAllOption([]);
      this.panchayatList = this.addAllOption([]);
      return;
    }

    const requestId = ++this.blockRequestId;
    this.blockLoading = true;

    this.masterService.getBlockList(districtCode).subscribe({
      next: response => {

        if (requestId !== this.blockRequestId) return;

        const blocks = this.normalizeList(
          response,
          ['BlockCode'],
          ['Name']
        );

        this.blockList = this.addAllOption(blocks);
        this.blockLoading = false;

        if (!user.block || user.block === 'ALL') return;

        this.userForm.patchValue({
          block: user.block
        });

        const panchayatId = ++this.panchayatRequestId;
        this.panchayatLoading = true;

        this.masterService.getPanchayatList(
          districtCode,
          user.block
        ).subscribe({
          next: panchayatResponse => {

            if (panchayatId !== this.panchayatRequestId) return;

            const panchayats = this.normalizeList(
              panchayatResponse,
              ['Code'],
              ['Name']
            );

            this.panchayatList = this.addAllOption(panchayats);
            this.panchayatLoading = false;

            this.userForm.patchValue({
              panchayat: user.panchayat || 'ALL'
            });
          },

          error: error => {
            console.error('Panchayat API Error:', error);
            this.panchayatLoading = false;
          }
        });
      },

      error: error => {
        console.error('Block API Error:', error);
        this.blockLoading = false;
      }
    });
  }

  openUserPosting(user: UserRecord): void {

  

    if (!user.profileId || !user.deptId) {

      Swal.fire(
        'Missing Information!',
        'Profile ID or Department ID is missing.',
        'warning'
      );

      return;
    }

    sessionStorage.setItem(
      'assignRoleUser',
      JSON.stringify(user)
    );

    this.router.navigate(['/admin/user-posting']);
  }

  editUser(user: UserRecord): void {

    this.masterService.getUserProfileById(String(user.id)).subscribe({
      next: response => {

        const item = response.data;
        console.log('Fetched User Details:', item);
        if (!item) {
          Swal.fire('Error!', 'User details not found.', 'error');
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
          department: String(item.DeptId ?? ''),
          designation: String(item.DesignationId ?? ''),
          district: item.DistrictId
            ? String(item.DistrictId)
            : 'ALL',
          block: item.BlockId
            ? String(item.BlockId)
            : 'ALL',
          panchayat: item.PanchayatId
            ? String(item.PanchayatId)
            : 'ALL'
        });

        this.showForm = true;

        const editRecord: UserRecord = {
          ...user,
          district: item.DistrictId
            ? String(item.DistrictId)
            : 'ALL',
          block: item.BlockId
            ? String(item.BlockId)
            : 'ALL',
          panchayat: item.PanchayatId
            ? String(item.PanchayatId)
            : 'ALL'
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

    this.blockLoading = false;
    this.panchayatLoading = false;
  }

  private defaultFormValues(): any {

  const loggedInUser = this.auth.user() as any;
  const userDistrictId = loggedInUser?.District?.Id ?? null;

  return {
    name: '',
    gender: null,
   employmentType: 'Y',
    dob: null,
    email: '',
    phone: '',
    altPhone: '',
    aadhaar: '',

    department: String(
      loggedInUser?.Department?.Id ?? ''
    ),

    designation: null,

    // Assigned district automatically select hoga
    district: this.isDistrictAssigned
      ? String(userDistrictId)
      : 'ALL',

    block: 'ALL',
    panchayat: 'ALL'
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

    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    if (this.isSaving) {
      return;
    }

    const formValue = this.userForm.getRawValue();

    const payload = {
      id: this.isEditMode ? String(this.editingId) : '',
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

      deptId: String(formValue.department || ''),
      designationId: String(formValue.designation || ''),

      isPermanent: String(formValue.employmentType || ''),

      photo: '',
      stateId: '',

      districtId: formValue.district === 'ALL'
        ? null
        : String(formValue.district),

      blockId: formValue.block === 'ALL'
        ? null
        : String(formValue.block),

      panchayatId: formValue.panchayat === 'ALL'
        ? null
        : String(formValue.panchayat),

      appType: 'W'
    };

   
    this.isSaving = true;

    const request$ = this.isEditMode
      ? this.masterService.updateUserProfile(payload)
      : this.masterService.saveUserProfile(payload);

    request$.subscribe({
  next: (response: any) => {

    this.isSaving = false;

    console.log('API Response:', response);

    if (response?.status === true) {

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
        this.userList?.loadUsers();

      });

    } else {

      Swal.fire({
        icon: 'error',
        title: 'Failed!',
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
    // Clear both input and FormControl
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

    this.resetDependentLists();

    this.showAadhaar = false;
  }

  deleteUser(user: UserRecord): void {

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
              'Failed!',
              response.message || 'Unable to delete user.',
              'error'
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
