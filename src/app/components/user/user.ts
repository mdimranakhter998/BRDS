
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';

import { NgSelectModule } from '@ng-select/ng-select';
import { UserList } from '../user-list/user-list';

import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import {
  MatNativeDateModule,
  MAT_DATE_LOCALE
} from '@angular/material/core';

interface DistrictMaster {
  name: string;
  blocks: {
    name: string;
    panchayats: string[];
  }[];
}

export interface UserRecord {
  id: number;
  userId: string;
  role: string;
  name: string;
  designation: string;
  district: string;
  block: string;
  panchayat: string;
  aadhaar: string;
  dob: string;
  gender: string;
  email: string;
  phone: string;
  altPhone: string;
}

@Component({
  selector: 'app-user',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NgSelectModule,
    UserList,
    MatDatepickerModule,
    MatInputModule,
    MatFormFieldModule,
    MatNativeDateModule
  ],
  providers: [
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' }
  ],
  templateUrl: './user.html',
  styleUrl: './user.css'
})
export class User {

  userForm: FormGroup;

  showForm = false;
  isEditMode = false;
  editingId: number | null = null;

  minDobDate = new Date(1950, 0, 1);
  maxDobDate = new Date();

  showAadhaar = false;

  users: UserRecord[] = [];

  roles = [
    'District Officer',
    'Block Officer',
    'District Coordinator',
    'Block Coordinator',
    'Inspector',
    'Assistant Inspector',
    'Data Entry Operator',
    'Administrator'
  ];

  genders = ['Male', 'Female', 'Other'];

  designations = [
    'District Officer',
    'Block Officer',
    'District Coordinator',
    'Block Coordinator',
    'Inspector',
    'Assistant Inspector',
    'Data Entry Operator',
    'Administrator'
  ];

  districts: DistrictMaster[] = [
    {
      name: 'Patna',
      blocks: [
        {
          name: 'Patna Sadar',
          panchayats: ['Pahari', 'Sabzibagh', 'Mahuabagh']
        },
        {
          name: 'Danapur',
          panchayats: ['Danapur', 'Lodipur', 'Kothwan']
        },
        {
          name: 'Phulwari Sharif',
          panchayats: ['Phulwari', 'Kurthoul', 'Jat Dumri']
        }
      ]
    },
    {
      name: 'Nalanda',
      blocks: [
        {
          name: 'Bihar Sharif',
          panchayats: ['Muraura', 'Meganwan', 'Sohsarai']
        },
        {
          name: 'Rajgir',
          panchayats: ['Barakar', 'Lalganj', 'Nai Pokhar']
        },
        {
          name: 'Harnaut',
          panchayats: ['Kalyan Bigha', 'Chauria', 'Basti']
        }
      ]
    },
    {
      name: 'Gaya',
      blocks: [
        {
          name: 'Gaya Sadar',
          panchayats: ['Kendui', 'Kandi', 'Kareli']
        },
        {
          name: 'Bodh Gaya',
          panchayats: ['Bodh Gaya', 'Bakraur', 'Mastpura']
        }
      ]
    }
  ];

  blockList: string[] = [];
  panchayatList: string[] = [];

  constructor(private fb: FormBuilder) {
    this.userForm = this.fb.group({
      userId: ['', [
        Validators.required,
        Validators.minLength(4),
        Validators.maxLength(20),
        Validators.pattern(/^[a-zA-Z][a-zA-Z0-9._]*$/),
        this.userIdUniqueValidator()
      ]],

      role: ['', Validators.required],

      name: ['', [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(100),
        Validators.pattern(/^[a-zA-Z ]+$/)
      ]],

      designation: ['', Validators.required],
      district: ['', Validators.required],
      block: ['', Validators.required],
      panchayat: ['', Validators.required],

      aadhaar: ['', [
        Validators.required,
        Validators.pattern(/^[0-9]{12}$/)
      ]],

      dob: ['', Validators.required],
      gender: ['', Validators.required],

      email: ['', [
        Validators.required,
        Validators.email,
        Validators.maxLength(254)
      ]],

      phone: ['', [
        Validators.required,
        Validators.pattern(/^[6-9][0-9]{9}$/)
      ]],

      altPhone: ['', [
        Validators.pattern(/^[6-9][0-9]{9}$/)
      ]]
    });
  }

  get f() {
    return this.userForm.controls;
  }

  userIdUniqueValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value || '').trim().toLowerCase();

      if (!value) {
        return null;
      }

      const alreadyExists = this.users.some(user =>
        (user.userId || '').toLowerCase() === value &&
        user.id !== this.editingId
      );

      return alreadyExists ? { userIdTaken: true } : null;
    };
  }

  allowOnlyNameCharacters(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.replace(/[^a-zA-Z ]/g, '');

    input.value = value;
    this.userForm.get('name')?.setValue(value);
  }

  allowOnlyNumbers(event: Event): void {
    const input = event.target as HTMLInputElement;

    const numericValue = input.value
      .replace(/[^0-9]/g, '')
      .slice(0, 10);

    input.value = numericValue;

    const controlName = input.getAttribute('formControlName');

    if (controlName) {
      this.userForm.get(controlName)?.setValue(numericValue);
    }
  }

  allowOnlyAadhaarNumbers(event: Event): void {
    const input = event.target as HTMLInputElement;

    const numericValue = input.value
      .replace(/[^0-9]/g, '')
      .slice(0, 12);

    input.value = numericValue;
    this.userForm.get('aadhaar')?.setValue(numericValue);
  }

  toggleAadhaarVisibility(): void {
    this.showAadhaar = !this.showAadhaar;
  }

  onDistrictChange(): void {
    const districtName = this.userForm.get('district')?.value;

    this.userForm.patchValue({
      block: '',
      panchayat: ''
    });

    this.panchayatList = [];

    const selectedDistrict = this.districts.find(
      d => d.name === districtName
    );

    this.blockList = selectedDistrict
      ? selectedDistrict.blocks.map(b => b.name)
      : [];
  }

  onBlockChange(): void {
    const districtName = this.userForm.get('district')?.value;
    const blockName = this.userForm.get('block')?.value;

    this.userForm.patchValue({
      panchayat: ''
    });

    const selectedDistrict = this.districts.find(
      d => d.name === districtName
    );

    const selectedBlock = selectedDistrict?.blocks.find(
      b => b.name === blockName
    );

    this.panchayatList = selectedBlock
      ? selectedBlock.panchayats
      : [];
  }

  openAddForm(): void {
    this.isEditMode = false;
    this.editingId = null;
    this.showAadhaar = false;

    this.userForm.reset();

    this.blockList = [];
    this.panchayatList = [];

    this.f['userId'].updateValueAndValidity();

    this.showForm = true;

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  editUser(user: UserRecord): void {
    this.isEditMode = true;
    this.editingId = user.id;
    this.showAadhaar = false;

    this.userForm.reset();

    this.userForm.patchValue({
      ...user,
      dob: user.dob
        ? new Date(user.dob + 'T00:00:00')
        : null,
      block: '',
      panchayat: ''
    });

    this.loadBlocks(user.district);

    this.userForm.patchValue({
      block: user.block
    });

    this.loadPanchayats(user.district, user.block);

    this.userForm.patchValue({
      panchayat: user.panchayat
    });

    this.f['userId'].updateValueAndValidity();

    this.showForm = true;

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  loadBlocks(districtName: string): void {
    const district = this.districts.find(
      d => d.name === districtName
    );

    this.blockList = district
      ? district.blocks.map(b => b.name)
      : [];
  }

  loadPanchayats(districtName: string, blockName: string): void {
    const district = this.districts.find(
      d => d.name === districtName
    );

    const block = district?.blocks.find(
      b => b.name === blockName
    );

    this.panchayatList = block
      ? block.panchayats
      : [];
  }

  clearForm(): void {
    this.userForm.reset();

    this.blockList = [];
    this.panchayatList = [];
    this.showAadhaar = false;

    this.f['userId'].updateValueAndValidity();

    this.userForm.markAsPristine();
    this.userForm.markAsUntouched();
  }

  saveUser(): void {
    this.f['userId'].updateValueAndValidity();

    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    const formData = this.userForm.getRawValue();

    const dob = formData.dob
      ? `${formData.dob.getFullYear()}-${String(
          formData.dob.getMonth() + 1
        ).padStart(2, '0')}-${String(
          formData.dob.getDate()
        ).padStart(2, '0')}`
      : '';

    const userData = {
      ...formData,
      dob: dob
    };

    if (this.isEditMode && this.editingId !== null) {
      this.users = this.users.map(user =>
        user.id === this.editingId
          ? {
              ...userData,
              id: this.editingId
            }
          : user
      );
    } else {
      const newUser: UserRecord = {
        ...userData,
        id: Date.now()
      };

      this.users = [newUser, ...this.users];
    }

    this.cancelForm();
  }

  cancelForm(): void {
    this.showForm = false;
    this.isEditMode = false;
    this.editingId = null;
    this.showAadhaar = false;

    this.userForm.reset();

    this.blockList = [];
    this.panchayatList = [];
  }

  deleteUser(user: UserRecord): void {
    const confirmed = confirm(
      'Are you sure you want to delete this user?'
    );

    if (!confirmed) {
      return;
    }

    this.users = this.users.filter(
      currentUser => currentUser.id !== user.id
    );
  }

  assignUserRole(event: { user: UserRecord; role: string }): void {
    this.users = this.users.map(user =>
      user.id === event.user.id
        ? {
            ...user,
            role: event.role
          }
        : user
    );
  }
}
