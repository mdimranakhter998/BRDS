
import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, UserPosting } from '../../services/auth-service';


interface PersonalDetails {
  Name: string;
  Gender: string;
  DOB: string;
  MobileNo: string;
  AlternateMobileNo: string;
  Email: string;
  AadharNo:string;
}

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-profile.html',
  styleUrl: './user-profile.css'
})
export class UserProfile {

  private auth = inject(AuthService);

  readonly user = this.auth.user;

  @Output() saveProfile = new EventEmitter<PersonalDetails>();

  isEditMode = false;

  get loginUserName(): string {
    const user = this.user();

    return String(
      user?.LoginUserName ??
      user?.UserName ??
      user?.Username ??
      user?.UserId ??
      ''
    );
  }

  get canEditProfile(): boolean {
    return this.auth.hasPermission('USER_EDIT');
  }

  editData: PersonalDetails = this.getPersonalDetails();

  get profileInitials(): string {
    const name = String(
      this.user()?.Profile?.Name || this.user()?.UserId || 'User'
    );

    return name
      .split(' ')
      .filter((part: string) => part.length > 0)
      .slice(0, 2)
      .map((part: string) => part.charAt(0))
      .join('')
      .toUpperCase();
  }

  getPersonalDetails(): PersonalDetails {
    const profile = this.user()?.Profile;
    console.log("profile",this.user())
    return {
      Name: profile?.Name || '',
      Gender: profile?.Gender || '',
      DOB: profile?.DOB ? profile.DOB.substring(0, 10) : '',
      MobileNo: profile?.MobileNo || '',
      AlternateMobileNo: profile?.AlternateMobileNo || '',
      Email: profile?.Email || '',
     AadharNo: profile?.AadharNo || ''
    };
  }

  get roleName(): string {
    return this.user()?.Role?.Name || 'Not Available';
  }

  get departmentName(): string {
    return this.user()?.Department?.Name || 'Not Available';
  }

  get stateName(): string {
    return this.user()?.State?.Name || 'Not Available';
  }

  get designation(): string {
    return this.user()?.Profile?.Designation?.Name || 'Not Available';
  }

  get profileType(): string {
    return this.user()?.Profile?.ProfileType?.Name || 'Not Available';
  }

get postings(): UserPosting[] {

  const allPostings = this.user()?.Posting || [];

  const selectedPosting = this.auth.selectedPosting();

  if (!selectedPosting) {
    return allPostings;
  }

  return allPostings.filter(
    posting => posting.Id === selectedPosting.Id
  );
}

  designationName(posting: UserPosting): string {
    if (typeof posting.Designation === 'string') {
      return posting.Designation;
    }

    return posting.Designation?.Name || 'Designation Not Available';
  }
  get genderLabel(): string {
    const gender = this.user()?.Profile?.Gender;

    if (gender === 'M') return 'Male';
    if (gender === 'F') return 'Female';
    if (gender === 'O') return 'Other';

    return 'Not Available';
  }

  startEdit(): void {
    if (!this.canEditProfile) {
      return;
    }

    this.editData = this.getPersonalDetails();
    this.isEditMode = true;
  }

  cancelEdit(): void {
    this.editData = this.getPersonalDetails();
    this.isEditMode = false;
  }

  saveChanges(): void {
    if (!this.canEditProfile) {
      return;
    }

    if (!this.editData.Name.trim()) {
      alert('Please enter your name.');
      return;
    }

    if (!/^[0-9]{10}$/.test(this.editData.MobileNo)) {
      alert('Please enter a valid 10 digit mobile number.');
      return;
    }

    if (
      this.editData.AlternateMobileNo &&
      !/^[0-9]{10}$/.test(this.editData.AlternateMobileNo)
    ) {
      alert('Please enter a valid alternate mobile number.');
      return;
    }
    if (
  this.editData.AadharNo &&
  !/^[0-9]{12}$/.test(this.editData.AadharNo)
) {
  alert('Please enter a valid 12 digit Aadhar number.');
  return;
}

    if (
      this.editData.Email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.editData.Email)
    ) {
      alert('Please enter a valid email address.');
      return;
    }

    this.saveProfile.emit({ ...this.editData });
  }

  onSaveSuccess(): void {
    this.isEditMode = false;
  }
}
