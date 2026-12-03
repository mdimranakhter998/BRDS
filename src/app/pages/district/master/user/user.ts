
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';

import { NgSelectModule } from '@ng-select/ng-select';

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
    NgSelectModule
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

  genders = [
    'Male',
    'Female',
    'Other'
  ];

  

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

      role: ['', Validators.required],

      name: ['', [
        Validators.required,
        Validators.minLength(3),
        Validators.pattern(/^[a-zA-Z\s.'-]+$/)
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
        Validators.email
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

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

  }

  editUser(user: UserRecord) {

    this.isEditMode = true;
    this.editingId = user.id;

    this.blockList = [];
    this.panchayatList = [];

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

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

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

      const index = this.users.findIndex(
        u => u.id === this.editingId
      );

      if (index !== -1) {

        this.users[index] = {
          ...formData,
          id: this.editingId
        };

      }

    } else {

      const newUser: UserRecord = {
        ...formData,
        id: Date.now()
      };

      this.users = [newUser, ...this.users];

    }

    this.users = [...this.users];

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

}
