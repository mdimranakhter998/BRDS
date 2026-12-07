
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule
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

interface PrimaryPosting {
  districtCode: string;
  districtName: string;
  blockCode: string;
  blockName: string;
  panchayatCode: string;
  panchayatName: string;
  designationId: string;
  designationName: string;
}

interface PostingRecord {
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
  templateUrl: './user-posting.html',
  styleUrl: './user-posting.css'
})
export class UserPosting implements OnInit {

  userId: string | null = null;

  userInfo: UserInfo = {
    userId: '',
    name: '',
    email: '',
    phone: ''
  };

  primaryPosting: PrimaryPosting = {
    districtCode: '',
    districtName: '',
    blockCode: '',
    blockName: '',
    panchayatCode: '',
    panchayatName: '',
    designationId: '',
    designationName: ''
  };

  postingForm!: FormGroup;

  designations: LookupOption[] = [];
  districts: LookupOption[] = [];
  blockList: LookupOption[] = [];
  panchayatList: LookupOption[] = [];

  additionalPostings: PostingRecord[] = [];

  showAdditionalDetails = false;
  editingIndex: number | null = null;
  saving = false;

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

    this.loadDesignations();
    this.loadDistricts();
  }

  initializeForm(): void {

    this.postingForm = this.fb.group({
      district: [null],
      block: [null],
      panchayat: [null],
      designation: [null]
    });

  }

  get f() {
    return this.postingForm.controls;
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

  private getText(item: any, keys: string[]): string {

    return String(this.getValue(item, keys) ?? '').trim();

  }

  loadUserInformation(): void {

    let user: any = {};

    const storedUser = sessionStorage.getItem('assignRoleUser');

    if (storedUser) {

      try {
        user = JSON.parse(storedUser);
      } catch (error) {
        console.error('Invalid user data:', error);
      }

    }

    if (!user || Object.keys(user).length === 0) {

      const state = history.state || {};

      user = state.userInfo || state.user || {};

    }

    this.userInfo = {

      userId: this.getText(user, [
        'userId', 'UserId', 'User_ID', 'id', 'Id'
      ]) || String(this.userId || ''),

      name: this.getText(user, [
        'name', 'Name', 'fullName', 'FullName'
      ]),

      email: this.getText(user, [
        'email', 'Email', 'emailId', 'EmailId'
      ]),

      phone: this.getText(user, [
        'phone', 'Phone', 'mobileNo', 'MobileNo', 'MobileNumber'
      ])

    };

    this.primaryPosting = {

      districtCode: this.getText(user, [
        'DistrictCode', 'DistrictId', 'DistCode'
      ]),

      districtName: this.getText(user, [
        'DistrictName', 'District_Name', 'DistName'
      ]),

      blockCode: this.getText(user, [
        'BlockCode', 'BlockId'
      ]),

      blockName: this.getText(user, [
        'BlockName', 'Block_Name'
      ]),

      panchayatCode: this.getText(user, [
        'PanchayatCode', 'PanchayatId', 'Panchayat_Code'
      ]),

      panchayatName: this.getText(user, [
        'PanchayatName', 'Panchayat_Name'
      ]),

      designationId: this.getText(user, [
        'DesignationId', 'DesignationID', 'DesignationCode'
      ]),

      designationName: this.getText(user, [
        'DesignationName', 'Designation_Name', 'Designation'
      ])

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

    this.postingForm.patchValue({
      block: null,
      panchayat: null
    });

    if (!districtCode || districtCode === 'ALL') {

      this.postingForm.patchValue({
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

    this.postingForm.patchValue({
      panchayat: null
    });

    if (
      !districtCode ||
      districtCode === 'ALL' ||
      !blockCode ||
      blockCode === 'ALL'
    ) {

      this.postingForm.patchValue({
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

  toggleAdditionalDetails(event: Event): void {

    const checkbox = event.target as HTMLInputElement;

    this.showAdditionalDetails = checkbox.checked;

    if (!this.showAdditionalDetails) {

      this.cancelEdit();
      this.resetLocationFields();

    }

  }

  addAdditionalAssignment(): void {

    const raw = this.postingForm.getRawValue();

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

    const record: PostingRecord = {
      district,
      block,
      panchayat,
      designation
    };

    const duplicate = this.additionalPostings.some((item, index) => {

      if (index === this.editingIndex) {
        return false;
      }

      return (
        item.district.id === record.district.id &&
        item.block.id === record.block.id &&
        item.panchayat.id === record.panchayat.id &&
        item.designation.id === record.designation.id
      );

    });

    if (duplicate) {

      Swal.fire(
        'Already Added!',
        'This additional posting already exists.',
        'warning'
      );

      return;
    }

    if (this.editingIndex !== null) {

      this.additionalPostings = this.additionalPostings.map(
        (item, index) =>
          index === this.editingIndex ? record : item
      );

      this.editingIndex = null;

    } else {

      this.additionalPostings = [
        ...this.additionalPostings,
        record
      ];

    }

    this.resetLocationFields();

    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: 'Additional posting added successfully.',
      timer: 1400,
      showConfirmButton: false
    });

  }

  editAssignment(item: PostingRecord): void {

    this.editingIndex = this.additionalPostings.indexOf(item);

    this.showAdditionalDetails = true;

    this.postingForm.patchValue({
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

      this.postingForm.patchValue({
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

        this.postingForm.patchValue({
          block: blockCode
        });

        if (blockCode === 'ALL') {

          this.panchayatList = this.addAllOption([]);

          this.postingForm.patchValue({
            panchayat: 'ALL'
          });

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
              this.normalizeList(
                panchayatResponse,
                ['Code'],
                ['Name']
              )
            );

            this.panchayatLoading = false;

            this.postingForm.patchValue({
              panchayat: panchayatCode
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

  removeAssignment(index: number): void {

    Swal.fire({

      title: 'Are you sure?',
      text: 'Do you want to remove this additional posting?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Remove',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626'

    }).then(result => {

      if (!result.isConfirmed) {
        return;
      }

      this.additionalPostings = this.additionalPostings.filter(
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

    this.postingForm.reset({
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

    if (this.editingIndex !== null) {

      Swal.fire(
        'Pending Changes!',
        'Please update or cancel the current additional posting first.',
        'warning'
      );

      return;
    }

    const raw = this.postingForm.getRawValue();

    const hasPartialLocation =
      !!raw.district ||
      !!raw.block ||
      !!raw.panchayat ||
      !!raw.designation;

    if (this.showAdditionalDetails && hasPartialLocation) {

      Swal.fire(
        'Incomplete Posting!',
        'Please add or clear the additional posting details.',
        'warning'
      );

      return;
    }

    const payload = {

      userId: this.userInfo.userId,

      primaryPosting: {
        districtCode: this.primaryPosting.districtCode,
        blockCode: this.primaryPosting.blockCode,
        panchayatCode: this.primaryPosting.panchayatCode,
        designationId: this.primaryPosting.designationId
      },

      additionalPostings: this.additionalPostings.map(item => ({

        districtCode: item.district.id,
        blockCode: item.block.id,
        panchayatCode: item.panchayat.id,
        designationId: item.designation.id

      }))

    };

    console.log('Final Posting Payload:', payload);

    Swal.fire(
      'Ready!',
      'Posting payload is ready. Connect your save API to complete submission.',
      'info'
    );

  }

  goBack(): void {

    this.router.navigate(['/admin/users']);

  }

}
