
import {
  Component,
  OnInit,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';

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

// Existing API postings are displayed as read-only.
// API response currently provides names, not IDs.
interface ExistingPosting {
  districtName: string;
  districtCode: string;
  blockName: string;
  blockCode: string;
  panchayatName: string;
  panchayatCode: string;
  designation: string;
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

  // Newly added postings
  additionalPostings: PostingRecord[] = [];

  // Existing N postings from API
  existingAdditionalPostings: ExistingPosting[] = [];

  showAdditionalDetails = false;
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
    private route: ActivatedRoute,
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

    // User information is loaded synchronously before this API call.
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

  private getText(item: any, keys: string[]): string {

    return String(
      this.getValue(item, keys) ?? ''
    ).trim();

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
      id: String(
        this.getValue(item, codeKeys) ?? ''
      ).trim(),

      name: String(
        this.getValue(item, nameKeys) ?? ''
      ).trim()

    })).filter(item => item.id && item.name);

  }

  private addAllOption(
    list: LookupOption[]
  ): LookupOption[] {

    return [
      { id: 'ALL', name: 'All' },
      ...list.filter(x => x.id !== 'ALL')
    ];

  }

  // =========================================
  // LOAD SELECTED USER INFORMATION
  // =========================================

  loadUserInformation(): void {

    const storedUser = sessionStorage.getItem(
      'assignRoleUser'
    );

    let user: any = null;

    try {

      user = storedUser
        ? JSON.parse(storedUser)
        : null;

    } catch (error) {

      console.error('Invalid selected user data:', error);

    }

    // Fallback to router state
    if (!user || Object.keys(user).length === 0) {

      const state = history.state || {};

      user = state.userInfo || state.user || null;

    }

    if (!user) {

      console.error('Selected user not found.');

      Swal.fire(
        'User Not Found!',
        'Please return to User List and click the Posting icon again.',
        'warning'
      );

      return;
    }

   


this.userInfo = {

  userId: String(
    user.id ??
    user.Id ??
    user.userId ??
    user.UserId ??
    ''
  ),

  profileId: String(
    user.profileId ??
    user.ProfileId ??
    ''
  ),

  deptId: String(
    user.deptId ??
    user.DeptId ??
    user.DepartmentId ??
    ''
  ),

  name: String(
    user.name ??
    user.Name ??
    ''
  ),

  email: String(
    user.email ??
    user.Email ??
    ''
  ),

  phone: String(
    user.phone ??
    user.MobileNo ??
    user.mobileNo ??
    user.MobileNumber ??
    ''
  )

};

console.log('Mapped User Information:', this.userInfo);
    console.log('Selected User Object:', user);
    console.log('Mapped User Information:', this.userInfo);

  }

  // =========================================
  // GET USER PROFILE POSTING API
  // =========================================

  loadUserProfilePosting(): void {
   
    const deptId = this.userInfo.deptId;
    const profileId = this.userInfo.userId;

    if (!deptId || !profileId.trim()) {

      console.error(
        'Department ID or Profile ID missing:',
        this.userInfo
      );

      Swal.fire(
        'Missing Information!',
        'Department ID or Profile ID not found for selected user.',
        'warning'
      );

      return;
    }

    this.profilePostingLoading = true;

    
    this.masterService.getUserProfilePosting(
      deptId,
      profileId
    ).subscribe({

      next: (response: any) => {

        console.log(
          'Get Profile Posting Response:',
          response
        );

        const responseData =
          response?.data ??
          response?.Data ??
          [];

        const profile = Array.isArray(responseData)
          ? responseData[0]
          : responseData;

        if (!profile) {

          this.profilePostingLoading = false;
          this.cdr.detectChanges();

          return;
        }

        this.userInfo = {

          ...this.userInfo,

          profileId: String(
            profile.profileId ??
            this.userInfo.profileId
          ),

          name:
            profile.name ||
            this.userInfo.name ||
            '-',

          email:
            profile.email ||
            this.userInfo.email ||
            '-',

          phone:
            profile.mobileNo ||
            this.userInfo.phone ||
            '-'

        };

        const postings = Array.isArray(
          profile.profilePostings
        )
          ? profile.profilePostings
          : [];

        // Y = Primary Posting
        const primary = postings.find(
          (item: any) =>
            String(
              item.isPrimaryPosting ?? ''
            ).trim().toUpperCase() === 'Y'
        );

        // N = Existing Additional Posting Locations
        this.existingAdditionalPostings = postings
          .filter(
            (item: any) =>
              String(
                item.isPrimaryPosting ?? ''
              ).trim().toUpperCase() === 'N'
          )
          .map((item: any) => ({

            districtName:
              item.districtName || '-',
            districtCode:item.districtCode || '',

            blockName:
              item.blockName || '-',
            blockCode:item.blockCode || '',
            panchayatName:
              item.panchayatName || '-',
            panchayatCode:item.panchayatCode || '',

            designation:
              item.designation || '-'

          }));
        // Bind Y record in Primary Posting Details
        if (primary) {

          this.primaryPosting = {

            districtCode: String(
              primary.districtCode ?? ''
            ),

            districtName:
              primary.districtName || '-',

            blockCode: String(
              primary.blockCode ?? ''
            ),

            blockName:
              primary.blockName || '-',

            panchayatCode: String(
              primary.panchayatCode ?? ''
            ),

            panchayatName:
              primary.panchayatName || '-',

            designationId: String(
              primary.designationId ?? ''
            ),

            designationName:
              primary.designation || '-'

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

        console.log(
          'Mapped User Information:',
          this.userInfo
        );

        console.log(
          'Primary Posting (Y):',
          this.primaryPosting
        );

        console.log(
          'Additional Postings (N):',
          this.existingAdditionalPostings
        );

        this.cdr.detectChanges();

      },

      error: error => {

        console.error(
          'Profile Posting API Error:',
          error
        );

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

  // =========================================
  // LOAD DESIGNATIONS
  // =========================================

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

  // =========================================
  // LOAD DISTRICTS
  // =========================================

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

  // =========================================
  // DISTRICT CHANGE
  // =========================================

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

  // =========================================
  // BLOCK CHANGE
  // =========================================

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

  // =========================================
  // ADDITIONAL POSTING CHECKBOX
  // =========================================

  toggleAdditionalDetails(event: Event): void {

    const checkbox = event.target as HTMLInputElement;

    this.showAdditionalDetails = checkbox.checked;

    if (!this.showAdditionalDetails) {

      this.cancelEdit();
      this.resetLocationFields();

    }

  }

  // =========================================
  // ADD ADDITIONAL POSTING
  // =========================================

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

    const district = this.districts.find(
      x => x.id === raw.district
    );

    const block = this.blockList.find(
      x => x.id === raw.block
    );

    const panchayat = this.panchayatList.find(
      x => x.id === raw.panchayat
    );

    const designation = this.designations.find(
      x => x.id === raw.designation
    );

    if (
      !district ||
      !block ||
      !panchayat ||
      !designation
    ) {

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

    const duplicate = this.additionalPostings.some(
      (item, index) => {

        if (index === this.editingIndex) {
          return false;
        }

        return (
          item.district.id === record.district.id &&
          item.block.id === record.block.id &&
          item.panchayat.id === record.panchayat.id &&
          item.designation.id === record.designation.id
        );

      }
    );

    if (duplicate) {

      Swal.fire(
        'Already Added!',
        'This additional posting already exists.',
        'warning'
      );

      return;
    }

    if (this.editingIndex !== null) {

      this.additionalPostings =
        this.additionalPostings.map(
          (item, index) =>
            index === this.editingIndex
              ? record
              : item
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

  // =========================================
  // EDIT NEW ADDITIONAL POSTING
  // =========================================

  editAssignment(item: PostingRecord): void {

    this.editingIndex =
      this.additionalPostings.indexOf(item);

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

    this.masterService.getBlockList(
      districtCode
    ).subscribe({

      next: response => {

        if (blockRequest !== this.blockRequestId) {
          return;
        }

        this.blockList = this.addAllOption(
          this.normalizeList(
            response,
            ['BlockCode'],
            ['Name']
          )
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

        const panchayatRequest =
          ++this.panchayatRequestId;

        this.panchayatLoading = true;

        this.masterService.getPanchayatList(
          districtCode,
          blockCode
        ).subscribe({

          next: panchayatResponse => {

            if (
              panchayatRequest !== this.panchayatRequestId
            ) {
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

            console.error(
              'Panchayat API Error:',
              error
            );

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

  // =========================================
  // REMOVE NEW ADDITIONAL POSTING
  // =========================================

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

      this.additionalPostings =
        this.additionalPostings.filter(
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

  // =========================================
  // RESET FORM FIELDS
  // =========================================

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

  // =========================================
  // SUBMIT ADDITIONAL POSTINGS
  // =========================================

submitRoleAssignment(): void {

  if (this.saving) {
    return;
  }

  // Selected user's information
  const deptId = Number(this.userInfo.deptId);

  // API schema: userId is STRING
  const userId = String(
    this.userInfo.profileId ?? ''
  ).trim();

  // API schema: profileId is NUMBER
  const profileId = Number(
    this.userInfo.userId
  );

  // Logged-in user ID
  const actionById = Number(
    this.auth.user()?.Id
  );

  // Validation
  if (
    !deptId ||
    !userId ||
    !Number.isFinite(profileId) ||
    profileId <= 0
  ) {
    Swal.fire(
      'Missing Information!',
      'Department ID, User ID or Profile ID is missing.',
      'warning'
    );
    return;
  }

  if (!actionById) {
    Swal.fire(
      'Login Information Missing!',
      'Logged-in user ID not found. Please login again.',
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

  // Prepare API payload
const payload = this.additionalPostings.map(item => ({
  deptId: String(deptId ?? ''),
  userId: String(userId ?? ''),
  profileId: String(profileId ?? ''),

  designationId: String(item.designation?.id ?? ''),
  districtId: String(item.district?.id ?? ''),
  blockId: String(item.block?.id ?? ''),
  panchayatId: String(item.panchayat?.id ?? ''),

  action_ById: String(actionById ?? ''),
  action_IP: '',
  action_AppType: 'W',
  action_BrowserType: String(navigator.userAgent)
}));
console.log('Prepared Payload for API:', payload);
  // Validate numeric IDs in all records
  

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

    if (!result.isConfirmed) {
      return;
    }

    this.saving = true;

    this.masterService.addProfilePosting(payload).subscribe({

      next: (response: any) => {

        this.saving = false;

        console.log(
          'Save Profile Posting Response:',
          response
        );

        const statusCode = Number(
          response?.statuscode ??
          response?.statusCode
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

          // this.router.navigate(['/admin/users']);
          if (result.isConfirmed) {

    // Clear locally added postings
    this.additionalPostings = [];

    // Reset form
    this.resetLocationFields();

    this.showAdditionalDetails = false;
    this.editingIndex = null;

    // Call API again to get updated posting details
    this.loadUserProfilePosting();

  }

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

  // =========================================
  // BACK TO USER LIST
  // =========================================

  goBack(): void {

    this.router.navigate(['/admin/users']);

  }

}
