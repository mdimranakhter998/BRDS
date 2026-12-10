
import {
  Component,
  OnInit,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule
} from '@angular/forms';

import { NgSelectModule } from '@ng-select/ng-select';
import { MasterService } from '../../services/master-service';
import { AuthService } from '../../services/auth-service';
import Swal from 'sweetalert2';

interface LookupOption {
  id: string;
  name: string;
}

interface UserInfo {
  userId: string;
  profileId: string;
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
}

interface PostingRecord {
  district: LookupOption;
  block: LookupOption;
  panchayat: LookupOption;
  designation: LookupOption;
}

interface ExistingPosting {
  districtName: string;
  districtCode: string;
  blockName: string;
  blockCode: string;
  panchayatName: string;
  panchayatCode: string;
  designation: string;
  designationId: string;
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

  userId: string | null = null;

  userInfo: UserInfo = {
    userId: '',
    profileId: '',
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
    designationName: ''
  };

  postingForm!: FormGroup;

  designations: LookupOption[] = [];
  districts: LookupOption[] = [];
  blockList: LookupOption[] = [];
  panchayatList: LookupOption[] = [];

  additionalPostings: PostingRecord[] = [];
  existingAdditionalPostings: ExistingPosting[] = [];

  showAdditionalDetails = false;
  editingIndex: number | null = null;
  editingExistingIndex: number | null = null;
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

    this.userId = null;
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

    const loggedInUser = this.auth.user() as any;
    const loggedInDeptId = loggedInUser?.Department?.Id ?? '';

    this.userInfo = {
      userId: String(user.id ?? user.Id ?? ''),
      profileId: '',
      deptId: String(loggedInDeptId),
      name: '',
      email: '',
      phone: ''
    };

    
  }

  loadUserProfilePosting(): void {
    const loggedInUser = this.auth.user() as any;

    const deptId = String(
      loggedInUser?.Department?.Id ?? ''
    );

    const selectedUserId = String(
      this.userInfo.userId ?? ''
    ).trim();
    console.log('Loading profile posting for user:',deptId, selectedUserId);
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
        console.log('Get Profile Posting Response:', response);

        const responseData = response?.data ?? response?.Data ?? [];
        const profile = Array.isArray(responseData)
          ? responseData[0]
          : responseData;

        if (!profile) {
          this.userInfo.profileId = '';
          this.existingAdditionalPostings = [];
          this.profilePostingLoading = false;
          this.cdr.detectChanges();
          return;
        }

        this.userInfo = {
          ...this.userInfo,
          deptId: deptId,
          profileId: String(
            profile.profileId ?? ''
          ),
          name: profile.name || '-',
          email: profile.email || '-',
          phone: profile.mobileNo || '-'
        };

        const postings = Array.isArray(profile.profilePostings)
          ? profile.profilePostings
          : [];

        const primary = postings.find(
          (item: any) =>
            String(item.isPrimaryPosting ?? '').trim().toUpperCase() === 'Y'
        );

        this.existingAdditionalPostings = postings
          .filter(
            (item: any) =>
              String(item.isPrimaryPosting ?? '').trim().toUpperCase() === 'N'
          )
          .map((item: any) => ({
            districtName: item.districtName || '-',
            districtCode: String(item.districtCode ?? ''),
            blockName: item.blockName || '-',
            blockCode: String(item.blockCode ?? ''),
            panchayatName: item.panchayatName || '-',
            panchayatCode: String(item.panchayatCode ?? ''),
            designation: item.designation || '-',
            designationId: String(item.designationId ?? '')
          }));

        if (primary) {
          this.primaryPosting = {
            districtCode: String(primary.districtCode ?? ''),
            districtName: primary.districtName || '-',
            blockCode: String(primary.blockCode ?? ''),
            blockName: primary.blockName || '-',
            panchayatCode: String(primary.panchayatCode ?? ''),
            panchayatName: primary.panchayatName || '-',
            designationId: String(primary.designationId ?? ''),
            designationName: primary.designation || '-'
          };
        } else {
          this.primaryPosting = {
            districtCode: '',
            districtName: '-',
            blockCode: '',
            blockName: '-',
            panchayatCode: '',
            panchayatName: '-',
            designationId: '',
            designationName: '-'
          };
        }

        this.profilePostingLoading = false;
        this.cdr.detectChanges();

        console.log('Updated User Information:', this.userInfo);
        console.log('Existing Additional Postings:', this.existingAdditionalPostings);
      },
      error: error => {
        console.error('Profile Posting API Error:', error.message);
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
        if (requestId !== this.blockRequestId) return;

        const list = this.normalizeList(
          response,
          ['BlockCode'],
          ['Name']
        );

        this.blockList = this.addAllOption(list);
        this.blockLoading = false;
      },
      error: error => {
        if (requestId !== this.blockRequestId) return;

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
        if (requestId !== this.panchayatRequestId) return;

        const list = this.normalizeList(
          response,
          ['Code'],
          ['Name']
        );

        this.panchayatList = this.addAllOption(list);
        this.panchayatLoading = false;
      },
      error: error => {
        if (requestId !== this.panchayatRequestId) return;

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
    excludeExistingIndex: number | null = null,
    excludeNewIndex: number | null = null,
    districtName = '',
    blockName = '',
    panchayatName = '',
    designationName = ''
  ): boolean {

    const existingDuplicate = this.existingAdditionalPostings.some(
      (item, index) => {

        if (index === excludeExistingIndex) {
          return false;
        }

        return (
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
      }
    );

    const newDuplicate = this.additionalPostings.some(
      (item, index) => {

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
      }
    );

    return existingDuplicate || newDuplicate;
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
      if (!raw[field] || raw[field] === 'ALL') {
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

    const duplicate = this.isDuplicate(
      district.id,
      block.id,
      panchayat.id,
      designation.id,
      this.editingExistingIndex,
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

    if (this.editingExistingIndex !== null) {
      const index = this.editingExistingIndex;

      this.existingAdditionalPostings[index] = {
        districtName: district.name,
        districtCode: district.id,
        blockName: block.name,
        blockCode: block.id,
        panchayatName: panchayat.name,
        panchayatCode: panchayat.id,
        designation: designation.name,
        designationId: designation.id
      };

      this.existingAdditionalPostings = [
        ...this.existingAdditionalPostings
      ];

      this.editingExistingIndex = null;
    } else if (this.editingIndex !== null) {
      this.additionalPostings = this.additionalPostings.map(
        (item, index) => index === this.editingIndex ? record : item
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
      text: 'Additional posting updated successfully.',
      timer: 1400,
      showConfirmButton: false
    });
  }

  editExistingAssignment(item: ExistingPosting): void {

    this.editingExistingIndex =
      this.existingAdditionalPostings.indexOf(item);

    this.editingIndex = null;
    this.showAdditionalDetails = true;

    const designation = this.designations.find(
      x =>
        String(x.id) === String(item.designationId) ||
        x.name.trim().toLowerCase() ===
        item.designation.trim().toLowerCase()
    );

    const districtCode = String(item.districtCode ?? '').trim();
    const blockCode = String(item.blockCode ?? '').trim();
    const panchayatCode = String(item.panchayatCode ?? '').trim();

    this.postingForm.patchValue({
      district: districtCode,
      block: null,
      panchayat: null,
      designation: designation?.id ?? null
    });

    this.blockList = this.addAllOption([]);
    this.panchayatList = this.addAllOption([]);

    this.blockLoading = true;

    this.masterService.getBlockList(districtCode).subscribe({
      next: (response: any) => {

        console.log('Edit Block API Response:', response);

        const blockData = this.getResponseList(response);

        const blocks: LookupOption[] = blockData.map((x: any) => ({
          id: String(
            x.BlockCode ??
            x.Code ??
            x.Id ??
            x.BlockId ??
            ''
          ).trim(),
          name: String(
            x.Name ??
            x.BlockName ??
            ''
          ).trim()
        })).filter((x: LookupOption) => x.id && x.name);

        this.blockList = this.addAllOption(blocks);

        const selectedBlock = this.blockList.find(
          x =>
            x.id === blockCode ||
            x.name.trim().toLowerCase() ===
            item.blockName.trim().toLowerCase()
        );

        this.blockLoading = false;

        if (!selectedBlock) {
          console.error('Block not found:', {
            blockCode,
            blockName: item.blockName,
            blockList: this.blockList
          });

          this.postingForm.patchValue({
            block: null,
            panchayat: null
          });

          this.cdr.detectChanges();
          return;
        }

        this.postingForm.patchValue({
          block: selectedBlock.id
        });

        this.panchayatLoading = true;

        this.masterService.getPanchayatList(
          districtCode,
          selectedBlock.id
        ).subscribe({
          next: (panchayatResponse: any) => {

            console.log(
              'Edit Panchayat API Response:',
              panchayatResponse
            );

            const panchayatData =
              this.getResponseList(panchayatResponse);

            const panchayats: LookupOption[] =
              panchayatData.map((x: any) => ({
                id: String(
                  x.PanchayatCode ??
                  x.Code ??
                  x.Id ??
                  x.PanchayatId ??
                  ''
                ).trim(),

                name: String(
                  x.Name ??
                  x.PanchayatName ??
                  ''
                ).trim()
              })).filter((x: LookupOption) => x.id && x.name);

            this.panchayatList = this.addAllOption(panchayats);

            const selectedPanchayat = this.panchayatList.find(
              x =>
                x.id === panchayatCode ||
                x.name.trim().toLowerCase() ===
                item.panchayatName.trim().toLowerCase()
            );

            this.panchayatLoading = false;

            this.postingForm.patchValue({
              panchayat: selectedPanchayat?.id ?? null
            });

            if (!selectedPanchayat) {
              console.error('Panchayat not found:', {
                panchayatCode,
                panchayatName: item.panchayatName,
                panchayatList: this.panchayatList
              });
            }

            if (!designation) {
              Swal.fire(
                'Designation Not Found',
                'Designation could not be matched with the master list.',
                'warning'
              );
            }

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

  removeExistingAssignment(index: number): void {
    Swal.fire({
      title: 'Are you sure?',
      text: 'This posting will be removed from the current screen only. It will not be deleted from the server.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, Remove',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626'
    }).then(result => {
      if (!result.isConfirmed) return;

      this.existingAdditionalPostings =
        this.existingAdditionalPostings.filter((_, i) => i !== index);

      if (this.editingExistingIndex === index) {
        this.cancelEdit();
      } else if (
        this.editingExistingIndex !== null &&
        this.editingExistingIndex > index
      ) {
        this.editingExistingIndex--;
      }

      this.cdr.detectChanges();
    });
  }

  editAssignment(item: PostingRecord): void {

    this.editingIndex = this.additionalPostings.indexOf(item);
    this.editingExistingIndex = null;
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

    this.blockLoading = true;

    this.masterService.getBlockList(districtCode).subscribe({
      next: (response: any) => {

        const blocks = this.getResponseList(response).map((x: any) => ({
          id: String(x.BlockCode ?? x.Code ?? x.Id ?? x.BlockId ?? ''),
          name: String(x.Name ?? x.BlockName ?? '')
        })).filter((x: LookupOption) => x.id && x.name);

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
          districtCode,
          selectedBlock.id
        ).subscribe({
          next: (panchayatResponse: any) => {

            const panchayats = this.getResponseList(
              panchayatResponse
            ).map((x: any) => ({
              id: String(
                x.PanchayatCode ??
                x.Code ??
                x.Id ??
                x.PanchayatId ??
                ''
              ),
              name: String(x.Name ?? x.PanchayatName ?? '')
            })).filter((x: LookupOption) => x.id && x.name);

            this.panchayatList = this.addAllOption(panchayats);

            const selectedPanchayat = this.panchayatList.find(
              x => x.id === panchayatCode ||
                x.name.toLowerCase() ===
                item.panchayat.name.toLowerCase()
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
      if (!result.isConfirmed) return;

      this.additionalPostings =
        this.additionalPostings.filter((_, i) => i !== index);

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
    this.editingExistingIndex = null;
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
    if (this.saving) return;

    const loggedInUser = this.auth.user() as any;

    const deptId = String(
      loggedInUser?.Department?.Id ?? ''
    );

    const userId = String(
      this.userInfo.profileId ?? ''
    ).trim();

    const profileId = String(
      this.userInfo.userId ?? ''
    ).trim();

    const actionById = String(
      loggedInUser?.Id ?? ''
    );

    if (!deptId || !userId || !profileId || !actionById) {
      Swal.fire(
        'Missing Information!',
        'Department ID, User ID, Profile ID or Login User ID is missing.',
        'warning'
      );
      return;
    }

    if (
      this.editingIndex !== null ||
      this.editingExistingIndex !== null
    ) {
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

    const payload = this.additionalPostings.map(item => ({
      deptId: String(deptId),
      userId: String(userId),
      profileId: String(profileId),
      designationId: String(item.designation?.id ?? ''),
      districtId: String(item.district?.id ?? ''),
      blockId: String(item.block?.id ?? ''),
      panchayatId: String(item.panchayat?.id ?? ''),
      action_ById: String(actionById),
      action_IP: String(''),
      action_AppType: String('W'),
      action_BrowserType: String(navigator.userAgent)
    }));

    console.log('Save Profile Posting Payload:', payload);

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

          console.log('Save Profile Posting Response:', response);

          const statusCode = Number(
            response?.statuscode ?? response?.statusCode
          );

          if (statusCode !== 200) {
            Swal.fire(
              'Submission Failed!',
              response?.message || 'Unable to save posting records.',
              'error'
            );
            return;
          }

          Swal.fire({
            icon: 'success',
            title: 'Successfully Saved!',
            text: 'Additional posting details saved successfully.',
            confirmButtonText: 'OK'
          }).then(() => {
            this.additionalPostings = [];
            this.resetLocationFields();
            this.showAdditionalDetails = false;
            this.editingIndex = null;
            this.loadUserProfilePosting();
          });
        },
        error: (error: any) => {
          this.saving = false;
          console.error('Save Profile Posting Error:', error);

          Swal.fire(
            'Error!',
            'Unable to save posting records.',
            'error'
          );
        }
      });
    });
  }

  goBack(): void {
    this.router.navigate(['/admin/users']);
  }
}
