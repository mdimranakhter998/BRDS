
import {
  Component,
  OnInit,
  ChangeDetectorRef,
  NgZone,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';

import { NgSelectModule } from '@ng-select/ng-select';
import { MasterService } from '../../services/master-service';
import type { AddProfilePostingRequest } from '../../services/master-service';
import { AuthService } from '../../services/auth-service';
import Swal from 'sweetalert2';

interface LookupOption {
  id: string;
  name: string;
}

interface UserInfo {
  userId: string;
  deptId: string;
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
  officeMobileNo: string;
  officeEmail: string;
}

interface PostingRecord {
  district: LookupOption;
  block: LookupOption;
  panchayat: LookupOption;
  designation: LookupOption;
  officeMobileNo: string;
  officeEmail: string;
}

interface ExistingPosting {
  postingId: string;
  districtName: string;
  districtCode: string;
  blockName: string;
  blockCode: string;
  panchayatName: string;
  panchayatCode: string;
  designation: string;
  designationId: string;
  officeMobileNo: string;
  officeEmail: string;
  isActive: boolean;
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

  private auth = inject(AuthService);
  private ngZone = inject(NgZone);

  get canEditPosting(): boolean {
    return this.auth.hasPermission('USER_POSTING');
  }

  get canDeletePosting(): boolean {
    return this.auth.hasPermission('USER_POSTING');
  }

  userId: string | null = null;

  userInfo: UserInfo = {
    userId: '',
    deptId: '',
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
    designationName: '',
    officeMobileNo: '-',
    officeEmail: '-'
  };

  postingForm!: FormGroup;

  designations: LookupOption[] = [];
  districts: LookupOption[] = [];
  blockList: LookupOption[] = [];
  panchayatList: LookupOption[] = [];

  additionalPostings: PostingRecord[] = [];
  existingAdditionalPostings: ExistingPosting[] = [];
  updatingPostingIds = new Set<string>();

  showAdditionalDetails = false;
  isPrimaryDistrictLocked = false;
  editingIndex: number | null = null;
  saving = false;

  profilePostingLoading = false;
  designationLoading = false;
  districtLoading = false;
  blockLoading = false;
  panchayatLoading = false;

  private blockRequestId = 0;
  private panchayatRequestId = 0;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private masterService: MasterService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initializeForm();
    this.loadUserInformation();

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.loadDesignations();
    this.loadDistricts();
    this.loadUserProfilePosting();
  }

  initializeForm(): void {
    this.postingForm = this.fb.group({
      district: [null],
      block: [null],
      panchayat: [null],
      designation: [null],
      officeMobileNo: [
  '',
  [
    Validators.required,
    Validators.pattern(/^[0-9]{10}$/)
  ]
],
      officeEmail: ['', [Validators.required, Validators.email]]
    });
  }

  get f() {
    return this.postingForm.controls;
  }

   
allowOnlyNumbers(event: Event): void {
  const input = event.target as HTMLInputElement;

  // Remove alphabets and special characters.
  // Allow maximum 10 digits only.
  const value = input.value
    .replace(/[^0-9]/g, '')
    .slice(0, 10);

  input.value = value;

  // Update the correct Reactive Form control.
  this.postingForm
    .get('officeMobileNo')
    ?.setValue(value, { emitEvent: false });

  this.postingForm
    .get('officeMobileNo')
    ?.markAsTouched();

  this.postingForm
    .get('officeMobileNo')
    ?.updateValueAndValidity({ emitEvent: false });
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

  private getResponseList(response: any): any[] {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.Data)) return response.Data;
    if (Array.isArray(response?.result)) return response.result;
    if (Array.isArray(response?.Result)) return response.Result;
    return [];
  }

  private normalizeList(
    response: any,
    codeKeys: string[],
    nameKeys: string[]
  ): LookupOption[] {
    return this.getResponseList(response)
      .map(item => ({
        id: String(this.getValue(item, codeKeys) ?? '').trim(),
        name: String(this.getValue(item, nameKeys) ?? '').trim()
      }))
      .filter(item => item.id && item.name);
  }

  private addAllOption(list: LookupOption[]): LookupOption[] {
  return [
    { id: '0', name: 'All' },
    ...list.filter(x => x.id !== 'ALL' && x.id !== '0')
  ];
}

  private getActiveStatus(item: any): boolean {
    const value = this.getValue(item, [
      'isActive',
      'IsActive',
      'status',
      'Status'
    ]);

    if (typeof value === 'boolean') {
      return value;
    }

    const status = String(value ?? '').trim().toUpperCase();

    if (['Y', 'YES', '1', 'TRUE', 'ACTIVE'].includes(status)) {
      return true;
    }

    if (['N', 'NO', '0', 'FALSE', 'INACTIVE'].includes(status)) {
      return false;
    }

    return false;
  }

  loadUserInformation(): void {
    const storedUser = sessionStorage.getItem('assignRoleUser');
    let user: any = null;

    try {
      user = storedUser ? JSON.parse(storedUser) : null;
    } catch (error) {
      console.error('Invalid selected user data:', error);
    }

    if (!user || Object.keys(user).length === 0) {
      const state = history.state || {};
      user = state.userInfo || state.user || null;
    }

    if (!user) {
      Swal.fire(
        'User Not Found!',
        'Please return to User List and click the Posting icon again.',
        'warning'
      );
      return;
    }

    const loggedInDeptId = String(
      user.deptId || this.auth.deptId
    ).trim();

    this.userInfo = {
      userId: String(user.id ?? user.Id ?? ''),
      deptId: String(loggedInDeptId),
      name: '',
      email: '',
      phone: ''
    };
  }

  loadUserProfilePosting(): void {
    const deptId = String(
      this.userInfo.deptId || this.auth.deptId
    ).trim();

    const selectedUserId = String(
      this.userInfo.userId ?? ''
    ).trim();

    if (!deptId || !selectedUserId) {
      console.error('Department ID or Selected User ID missing:', {
        deptId,
        selectedUserId
      });
      return;
    }

    this.userInfo.deptId = deptId;
    this.profilePostingLoading = true;

    this.masterService.getUserProfilePosting(
      deptId,
      selectedUserId
    ).subscribe({
      next: (response: any) => {
        console.log("posting",response)
        const responseData = response?.data ?? response?.Data ?? [];
        const profile = Array.isArray(responseData)
          ? responseData[0]
          : responseData;

        if (!profile) {
          this.existingAdditionalPostings = [];
          this.profilePostingLoading = false;
          this.cdr.detectChanges();
          return;
        }

        this.userInfo = {
          ...this.userInfo,
          deptId,
          name: profile.Name ?? profile.name ?? '-',
          email: profile.Email ?? profile.email ?? '-',
          phone: profile.MobileNo ?? profile.mobileNo ?? '-'
        };

        const postingData =
          profile.UserPostings ??
          profile.userPostings ??
          profile.profilePostings;
        const postings = Array.isArray(postingData)
          ? postingData
          : [];

        const primary = postings.find(
          (item: any) =>
            String(item.IsPrimaryPosting ?? item.isPrimaryPosting ?? '')
              .trim()
              .toUpperCase() === 'Y'
        );

        this.existingAdditionalPostings = postings
          .filter(
            (item: any) =>
              String(item.IsPrimaryPosting ?? item.isPrimaryPosting ?? '')
                .trim()
                .toUpperCase() === 'N'
          )
          .map((item: any) => {
            const designation = item.Designation ?? item.designation;

            return {
              postingId: String(
                item.UserPostingId ??
                item.userPostingId ??
                item.PostingId ??
                item.postingId ??
                ''
              ),
              districtName:
                item.DistrictName ?? item.districtName ?? item.District?.Name ?? '-',
              districtCode: String(
                item.DistrictCode ?? item.districtCode ?? item.District?.Id ?? ''
              ),
              blockName:
                item.BlockName ?? item.blockName ?? item.Block?.Name ?? '-',
              blockCode: String(
                item.BlockCode ?? item.blockCode ?? item.Block?.Id ?? ''
              ),
              panchayatName:
                item.PanchayatName ?? item.panchayatName ?? item.Panchayat?.Name ?? '-',
              panchayatCode: String(
                item.PanchayatCode ?? item.panchayatCode ?? item.Panchayat?.Id ?? ''
              ),
              designation:
                (typeof designation === 'string'
                  ? designation
                  : designation?.Name) || '-',
              designationId: String(
                item.DesignationId ??
                item.designationId ??
                designation?.Id ??
                ''
              ),
              officeMobileNo: String(
                item.OfficeMobileNo ?? item.officeMobileNo ?? ''
              ),
              officeEmail: String(
                item.OfficeEmail ?? item.officeEmail ?? ''
              ),
              isActive: this.getActiveStatus(item)
            };
          });

        if (primary) {
          const designation = primary.Designation ?? primary.designation;

          this.primaryPosting = {
            districtCode: String(
              primary.DistrictCode ?? primary.districtCode ?? ''
            ),
            districtName:
              primary.DistrictName ?? primary.districtName ?? '-',
            blockCode: String(primary.BlockCode ?? primary.blockCode ?? ''),
            blockName: primary.BlockName ?? primary.blockName ?? '-',
            panchayatCode: String(
              primary.PanchayatCode ?? primary.panchayatCode ?? ''
            ),
            panchayatName:
              primary.PanchayatName ?? primary.panchayatName ?? '-',
            designationId: String(
              primary.DesignationId ??
              primary.designationId ??
              designation?.Id ??
              ''
            ),
            designationName:
              (typeof designation === 'string'
                ? designation
                : designation?.Name) || '-',
            officeMobileNo: String(
              primary.OfficeMobileNo ?? primary.officeMobileNo ?? ''
            ).trim() || this.userInfo.phone.trim() || '-',
            officeEmail: String(
              primary.OfficeEmail ?? primary.officeEmail ?? ''
            ).trim() || this.userInfo.email.trim() || '-'
          };
          this.applyPrimaryDistrictLock();
        } else {
          this.isPrimaryDistrictLocked = false;
          this.primaryPosting = {
            districtCode: '',
            districtName: '-',
            blockCode: '',
            blockName: '-',
            panchayatCode: '',
            panchayatName: '-',
            designationId: '',
            designationName: '-',
            officeMobileNo: '-',
            officeEmail: '-'
          };
        }

        this.profilePostingLoading = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Profile Posting API Error:', error);
        this.profilePostingLoading = false;
        this.cdr.detectChanges();

        Swal.fire(
          'Error!',
          'Unable to fetch user posting details.',
          'error'
        );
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
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Designation API Error:', error);
        this.designations = [];
        this.designationLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  loadDistricts(): void {
    this.districtLoading = true;

    this.masterService.getUserDistrictList().subscribe({
      next: response => {
        const list = this.normalizeList(
          response,
          ['Code'],
          ['Name']
        );

        this.districts = this.addAllOption(list);
        this.applyPrimaryDistrictLock();
        this.districtLoading = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('District API Error:', error);
        this.districts = this.addAllOption([]);
        this.districtLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private applyPrimaryDistrictLock(): void {
    const districtCode = this.primaryPosting.districtCode.trim();
    const primaryDistrict = this.districts.find(
      district =>
        district.id !== '0' &&
        Number(district.id) === Number(districtCode)
    );

    this.isPrimaryDistrictLocked = Boolean(
      districtCode &&
      Number(districtCode) > 0 &&
      primaryDistrict
    );

    if (!this.isPrimaryDistrictLocked || !primaryDistrict) {
      return;
    }

    this.postingForm.patchValue({
      district: primaryDistrict.id
    });
    this.onDistrictChange();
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

    if (!districtCode || districtCode === '0') {
      this.postingForm.patchValue({
        block: '0',
        panchayat: '0'
      });
      return;
    }

    const requestId = this.blockRequestId;
    this.blockLoading = true;

    this.masterService.getBlockList(
      String(districtCode).trim()
    ).subscribe({
      next: response => {
        if (requestId !== this.blockRequestId) return;

        const list = this.normalizeList(
          response,
          ['BlockCode', 'Code', 'Id', 'BlockId'],
          ['Name', 'BlockName']
        );

        this.blockList = this.addAllOption(list);
        this.blockLoading = false;
        this.cdr.detectChanges();
      },
      error: error => {
        if (requestId !== this.blockRequestId) return;

        console.error('Block API Error:', error);
        this.blockList = this.addAllOption([]);
        this.blockLoading = false;
        this.cdr.detectChanges();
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

   if (!districtCode ||districtCode === '0' ||!blockCode ||blockCode === '0') {
  this.postingForm.patchValue({
    panchayat: '0'
  });
  return;
}

    const requestId = this.panchayatRequestId;
    this.panchayatLoading = true;

    this.masterService.getPanchayatList(
      String(blockCode).trim()
    ).subscribe({
      next: response => {
        if (requestId !== this.panchayatRequestId) return;

        const list = this.normalizeList(
          response,
          ['Code', 'PanchayatCode', 'Id', 'PanchayatId'],
          ['Name', 'PanchayatName']
        );

        this.panchayatList = this.addAllOption(list);
        this.panchayatLoading = false;
        this.cdr.detectChanges();
      },
      error: error => {
        if (requestId !== this.panchayatRequestId) return;

        console.error('Panchayat API Error:', error);
        this.panchayatList = this.addAllOption([]);
        this.panchayatLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  toggleAdditionalDetails(event: Event): void {
    if (!this.canEditPosting) {
      return;
    }

    const checkbox = event.target as HTMLInputElement;
    this.showAdditionalDetails = checkbox.checked;

    if (!this.showAdditionalDetails) {
      this.cancelEdit();
      this.resetLocationFields();
    }
  }

 
toggleExistingPostingStatus(
  item: ExistingPosting,
  isActive: boolean
): void {
  if (!this.canDeletePosting) {
    return;
  }

  const postingId = item.postingId.trim();

  if (!postingId) {
    Swal.fire(
      'Missing Information!',
      'Posting ID is missing. Unable to update its status.',
      'warning'
    );
    this.cdr.detectChanges();
    return;
  }

  if (this.updatingPostingIds.has(postingId)) {
    this.cdr.detectChanges();
    return;
  }

  const action = isActive ? 'activate' : 'deactivate';

  Swal.fire({
    icon: 'question',
    title: 'Are you sure?',
    text: `Do you want to ${action} this additional posting?`,
    showCancelButton: true,
    confirmButtonText: isActive ? 'Yes, Activate' : 'Yes, Deactivate',
    cancelButtonText: 'Cancel',
    confirmButtonColor: isActive ? '#0875bd' : '#dc3545',
    cancelButtonColor: '#6c757d',
    reverseButtons: true
  }).then(result => {
    this.ngZone.run(() => {
      if (!result.isConfirmed) {
        this.cdr.detectChanges();
        return;
      }

      this.updatingPostingIds.add(postingId);
      this.cdr.detectChanges();

      this.masterService.updateUserPostingStatus({
        postingId,
        isActive: isActive ? 'Y' : 'N'
      }).subscribe({
        next: (response: any) => {
          this.updatingPostingIds.delete(postingId);

          const responseStatus = response?.status ?? response?.Status;
          const success = typeof responseStatus === 'boolean'
            ? responseStatus
            : Number(response?.statuscode ?? response?.statusCode) === 200 ||
              response?.success === true ||
              response?.Success === true;

          if (success) {
            item.isActive = isActive;
            Swal.fire({
              icon: 'success',
              title: isActive ? 'Activated!' : 'Deactivated!',
              text: response?.message ??
                response?.Message ??
                `Posting ${isActive ? 'activated' : 'deactivated'} successfully.`,
              timer: 1600,
              showConfirmButton: false
            });
          } else {
            Swal.fire(
              'Update Failed!',
              response?.message ??
                response?.Message ??
                'Unable to update posting status.',
              'error'
            );
          }

          this.cdr.detectChanges();
        },
        error: error => {
          this.updatingPostingIds.delete(postingId);
          this.cdr.detectChanges();
          Swal.fire(
            'Update Failed!',
            error?.error?.message ??
              error?.message ??
              'Unable to update posting status.',
            'error'
          );
        }
      });
    });
  });
}


  private normalizeText(value: any): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  private samePostingValue(
    firstId: any,
    secondId: any,
    firstName: any,
    secondName: any
  ): boolean {
    const id1 = this.normalizeText(firstId);
    const id2 = this.normalizeText(secondId);
    const name1 = this.normalizeText(firstName);
    const name2 = this.normalizeText(secondName);

    if (id1 && id2 && id1 === id2) {
      return true;
    }

    return !!name1 &&
      !!name2 &&
      name1 !== '-' &&
      name2 !== '-' &&
      name1 === name2;
  }

  private isDuplicate(
    districtCode: string,
    blockCode: string,
    panchayatCode: string,
    designationId: string,
    excludeNewIndex: number | null = null,
    districtName = '',
    blockName = '',
    panchayatName = '',
    designationName = ''
  ): boolean {
    const existingDuplicate = this.existingAdditionalPostings.some(item =>
      this.samePostingValue(
        item.districtCode,
        districtCode,
        item.districtName,
        districtName
      ) &&
      this.samePostingValue(
        item.blockCode,
        blockCode,
        item.blockName,
        blockName
      ) &&
      this.samePostingValue(
        item.panchayatCode,
        panchayatCode,
        item.panchayatName,
        panchayatName
      ) &&
      this.samePostingValue(
        item.designationId,
        designationId,
        item.designation,
        designationName
      )
    );

    const newDuplicate = this.additionalPostings.some((item, index) => {
      if (index === excludeNewIndex) {
        return false;
      }

      return (
        this.samePostingValue(
          item.district.id,
          districtCode,
          item.district.name,
          districtName
        ) &&
        this.samePostingValue(
          item.block.id,
          blockCode,
          item.block.name,
          blockName
        ) &&
        this.samePostingValue(
          item.panchayat.id,
          panchayatCode,
          item.panchayat.name,
          panchayatName
        ) &&
        this.samePostingValue(
          item.designation.id,
          designationId,
          item.designation.name,
          designationName
        )
      );
    });

    return existingDuplicate || newDuplicate;
  }

  addAdditionalAssignment(): void {
    if (!this.canEditPosting) {
      return;
    }

    const raw = this.postingForm.getRawValue();

    const requiredFields = [
      'district',
      'block',
      'panchayat',
      'designation',
      'officeMobileNo',
      'officeEmail'
    ];

    let invalid = false;

    requiredFields.forEach(field => {
      if (!raw[field] || this.f[field].invalid) {
        this.f[field].markAsTouched();
        invalid = true;
      }
    });

    if (invalid) {
      Swal.fire(
        'Required!',
        'Complete all required posting and official contact fields.',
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
      designation,
      officeMobileNo: String(raw.officeMobileNo ?? '').trim(),
      officeEmail: String(raw.officeEmail ?? '').trim()
    };

    const duplicate = this.isDuplicate(
      district.id,
      block.id,
      panchayat.id,
      designation.id,
      this.editingIndex,
      district.name,
      block.name,
      panchayat.name,
      designation.name
    );

    if (duplicate) {
      Swal.fire({
        icon: 'warning',
        title: 'Record Already Exists!',
        html: `
          <div style="text-align:left">
            <p>Same posting details already exist.</p>
            <hr>
            <p><b>District:</b> ${district.name}</p>
            <p><b>Block:</b> ${block.name}</p>
            <p><b>Panchayat:</b> ${panchayat.name}</p>
            <p><b>Designation:</b> ${designation.name}</p>
          </div>
        `,
        confirmButtonText: 'OK',
        confirmButtonColor: '#0b6da7'
      });
      return;
    }

    if (this.editingIndex !== null) {
      const index = this.editingIndex;

      this.additionalPostings = this.additionalPostings.map(
        (item, i) => i === index ? record : item
      );

      this.editingIndex = null;
    } else {
      this.additionalPostings = [
        ...this.additionalPostings,
        record
      ];
    }

    this.resetLocationFields();
    this.cdr.detectChanges();

    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: 'Additional posting added successfully.',
      timer: 1400,
      showConfirmButton: false
    });
  }

  editAssignment(item: PostingRecord): void {
    if (!this.canEditPosting) {
      return;
    }

    this.editingIndex = this.additionalPostings.indexOf(item);
    this.showAdditionalDetails = true;

    this.postingForm.patchValue({
      district: item.district.id,
      block: null,
      panchayat: null,
      designation: item.designation.id,
      officeMobileNo: item.officeMobileNo,
      officeEmail: item.officeEmail
    });

    const districtCode = item.district.id;
    const blockCode = item.block.id;
    const panchayatCode = item.panchayat.id;

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.blockLoading = true;

    this.masterService.getBlockList(districtCode).subscribe({
      next: response => {
        const blocks = this.normalizeList(
          response,
          ['BlockCode', 'Code', 'Id', 'BlockId'],
          ['Name', 'BlockName']
        );

        this.blockList = this.addAllOption(blocks);

        const selectedBlock = this.blockList.find(
        x => x.id === blockCode ||
          x.name.toLowerCase() === item.block.name.toLowerCase()
      );

        this.blockLoading = false;

        this.postingForm.patchValue({
          block: selectedBlock?.id ?? null
        });

        if (!selectedBlock) {
          this.cdr.detectChanges();
          return;
        }

        this.panchayatLoading = true;

        this.masterService.getPanchayatList(
          selectedBlock.id
        ).subscribe({
          next: panchayatResponse => {
            const panchayats = this.normalizeList(
              panchayatResponse,
              ['Code', 'PanchayatCode', 'Id', 'PanchayatId'],
              ['Name', 'PanchayatName']
            );

            this.panchayatList = this.addAllOption(panchayats);

           const selectedPanchayat = this.panchayatList.find(
                x => x.id === panchayatCode ||
                  x.name.toLowerCase() === item.panchayat.name.toLowerCase()
              );

            this.panchayatLoading = false;

            this.postingForm.patchValue({
              panchayat: selectedPanchayat?.id ?? null
            });

            this.cdr.detectChanges();
          },
          error: error => {
            console.error('Panchayat API Error:', error);
            this.panchayatLoading = false;
            this.cdr.detectChanges();
          }
        });
      },
      error: error => {
        console.error('Block API Error:', error);
        this.blockLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

 
async removeAssignment(index: number): Promise<void> {
  if (!this.canDeletePosting) {
    return;
  }

  const result = await Swal.fire({
    icon: 'warning',
    title: 'Are you sure?',
    text: 'Do you want to remove this additional posting?',
    showCancelButton: true,
    confirmButtonText: 'Yes, Remove',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc3545',
    cancelButtonColor: '#6c757d'
  });

  if (!result.isConfirmed) return;

  if (index < 0 || index >= this.additionalPostings.length) return;

  this.ngZone.run(() => {
    this.additionalPostings = this.additionalPostings.filter(
      (_, i) => i !== index
    );

    if (this.editingIndex === index) {
      this.editingIndex = null;
      this.resetLocationFields();
    } else if (
      this.editingIndex !== null &&
      this.editingIndex > index
    ) {
      this.editingIndex--;
    }

    this.cdr.detectChanges();
  });
}
  cancelEdit(): void {
    this.editingIndex = null;
    this.resetLocationFields();
    this.cdr.detectChanges();
  }

  private resetLocationFields(): void {
    this.postingForm.reset({
      district: this.isPrimaryDistrictLocked
        ? this.primaryPosting.districtCode
        : null,
      block: null,
      panchayat: null,
      designation: null,
      officeMobileNo: '',
      officeEmail: ''
    });

    this.blockRequestId++;
    this.panchayatRequestId++;

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.blockLoading = false;
    this.panchayatLoading = false;
  }

  private getBrowserType(): string {
    const userAgent = navigator.userAgent;

    if (/Edg\//i.test(userAgent)) return 'Edge';
    if (/OPR\//i.test(userAgent)) return 'Opera';
    if (/SamsungBrowser\//i.test(userAgent)) return 'Samsung Internet';
    if (/Firefox\//i.test(userAgent)) return 'Firefox';
    if (/Chrome\//i.test(userAgent)) return 'Chrome';
    if (/Safari\//i.test(userAgent)) return 'Safari';

    return 'Unknown';
  }

  submitRoleAssignment(): void {
    if (!this.canEditPosting || this.saving) return;

    const loggedInUser = this.auth.user();

    const userId = String(this.userInfo.userId ?? '').trim();

    const actionById = String(
      loggedInUser?.Id ?? loggedInUser?.UserId ?? ''
    ).trim();

    if (!userId || !actionById) {
      Swal.fire(
        'Missing Information!',
        'User ID or Login User ID is missing.',
        'warning'
      );
      return;
    }

    if (this.editingIndex !== null) {
      Swal.fire(
        'Pending Changes!',
        'Please complete the current editing first.',
        'warning'
      );
      return;
    }

    if (this.additionalPostings.length === 0) {
      Swal.fire(
        'No Posting Found!',
        'Please add at least one additional posting.',
        'warning'
      );
      return;
    }

    const payload: AddProfilePostingRequest[] =
      this.additionalPostings.map(item => ({
        userId,
        designationId: item.designation.id,
        districtCode: item.district.id,
        blockCode: item.block.id,
        panchayatCode: item.panchayat.id,
        officeMobileNo: item.officeMobileNo,
        officeEmail: item.officeEmail,
        isPrimaryPosting: 'N',
        action_ById: actionById,
        action_IP: '',
        action_AppType: 'W',
        action_BrowserType: this.getBrowserType()
      }));

    Swal.fire({
      title: 'Confirm Submission',
      text: `Are you sure you want to save ${payload.length} posting record(s)?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, Submit',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#0b6da7'
    }).then(result => {
      if (!result.isConfirmed) return;

      this.saving = true;

      this.masterService.addProfilePosting(payload).subscribe({
        next: (response: any) => {
          this.saving = false;

          const statusCode = Number(
            response?.statuscode ?? response?.statusCode
          );

          if (statusCode !== 200) {
            Swal.fire(
              'Submission Failed!',
              response?.message || 'Unable to save posting records.',
              'error'
            );
            this.cdr.detectChanges();
            return;
          }

          Swal.fire({
            icon: 'success',
            title: 'Successfully Saved!',
            text: 'Additional posting details saved successfully.',
            confirmButtonText: 'OK'
          }).then(() => {
            this.ngZone.run(() => {
              this.additionalPostings = [];
              this.resetLocationFields();
              this.showAdditionalDetails = false;
              this.editingIndex = null;
              this.loadUserProfilePosting();
              this.cdr.detectChanges();
            });
          });

          this.cdr.detectChanges();
        },
        error: error => {
          this.saving = false;
          console.error('Save Profile Posting Error:', error);
          this.cdr.detectChanges();

          Swal.fire(
            'Error!',
            error?.error?.message ??
              error?.message ??
              'Unable to save posting records.',
            'error'
          );
        }
      });
    });
  }

  goBack(): void {
    this.router.navigate(['/admin/user/list']);
  }
}
