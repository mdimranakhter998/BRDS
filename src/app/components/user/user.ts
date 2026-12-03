
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { UserList } from '../../user-list/user-list';
interface DistrictMaster {
  name: string;
  blocks: {
    name: string;
    panchayats: string[];
  }[];
}

export interface UserRecord {
  id: number;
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
    UserList
  ],
  templateUrl: './user.html',
  styleUrl: './user.css'
})
export class User {
  userForm: FormGroup;

  showForm = false;
  isEditMode = false;
  editingId: number | null = null;

  today = new Date().toISOString().split('T')[0];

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
        { name: 'Patna Sadar', panchayats: ['Pahari', 'Sabzibagh', 'Mahuabagh'] },
        { name: 'Danapur', panchayats: ['Danapur', 'Lodipur', 'Kothwan'] },
        { name: 'Phulwari Sharif', panchayats: ['Phulwari', 'Kurthoul', 'Jat Dumri'] }
      ]
    },
    {
      name: 'Nalanda',
      blocks: [
        { name: 'Bihar Sharif', panchayats: ['Muraura', 'Meganwan', 'Sohsarai'] },
        { name: 'Rajgir', panchayats: ['Barakar', 'Lalganj', 'Nai Pokhar'] },
        { name: 'Harnaut', panchayats: ['Kalyan Bigha', 'Chauria', 'Basti'] }
      ]
    },
    {
      name: 'Gaya',
      blocks: [
        { name: 'Gaya Sadar', panchayats: ['Kendui', 'Kandi', 'Kareli'] },
        { name: 'Bodh Gaya', panchayats: ['Bodh Gaya', 'Bakraur', 'Mastpura'] }
      ]
    }
  ];

  blockList: string[] = [];
  panchayatList: string[] = [];

  constructor(private fb: FormBuilder) {
    this.userForm = this.fb.group({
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
      altPhone: ['', Validators.pattern(/^[6-9][0-9]{9}$/)]
    });
  }

  get f() {
    return this.userForm.controls;
  }

  allowOnlyNameCharacters(event: Event) {
    const input = event.target as HTMLInputElement;
    const value = input.value.replace(/[^a-zA-Z ]/g, '');

    input.value = value;
    this.userForm.get('name')?.setValue(value);
  }

  allowOnlyNumbers(event: Event) {
    const input = event.target as HTMLInputElement;
    const numericValue = input.value.replace(/[^0-9]/g, '').slice(0, 10);

    input.value = numericValue;

    const controlName = input.getAttribute('formControlName');

    if (controlName) {
      this.userForm.get(controlName)?.setValue(numericValue);
    }
  }

  onDistrictChange() {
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

  onBlockChange() {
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

  openAddForm() {
    this.userForm.reset();

    this.blockList = [];
    this.panchayatList = [];

    this.isEditMode = false;
    this.editingId = null;
    this.showForm = true;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  editUser(user: UserRecord) {
    this.isEditMode = true;
    this.editingId = user.id;

    this.userForm.patchValue({
      ...user,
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

    this.showForm = true;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  loadBlocks(districtName: string) {
    const district = this.districts.find(
      d => d.name === districtName
    );

    this.blockList = district
      ? district.blocks.map(b => b.name)
      : [];
  }

  loadPanchayats(districtName: string, blockName: string) {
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

  saveUser() {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    const formData = this.userForm.getRawValue();

    if (this.isEditMode && this.editingId !== null) {
      this.users = this.users.map(user =>
        user.id === this.editingId
          ? { ...formData, id: this.editingId }
          : user
      );
    } else {
      const newUser: UserRecord = {
        ...formData,
        id: Date.now()
      };

      this.users = [newUser, ...this.users];
    }

    this.cancelForm();
  }

  cancelForm() {
    this.showForm = false;
    this.isEditMode = false;
    this.editingId = null;

    this.userForm.reset();

    this.blockList = [];
    this.panchayatList = [];
  }

  deleteUser(id: number) {
    const confirmed = confirm(
      'Are you sure you want to delete this user?'
    );

    if (!confirmed) {
      return;
    }

    this.users = this.users.filter(user => user.id !== id);
  }

  assignUserRole(event: { id: number; role: string }) {
    this.users = this.users.map(user =>
      user.id === event.id
        ? { ...user, role: event.role }
        : user
    );
  }
}
