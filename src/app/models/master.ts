export interface District {
  Id: number;
  Code: number;
  Name: string;
  NameInHindi: string;
}

export interface Subdivision {
  Id: number;
  DistCode: string;
  SubDivCode: string;
  SubDivisionName: string;
  SubDivisionNameHindi: string;
  Unique_SD_Code: string;
}

export interface Block {
  Id: number;
  BlockCode: string;
  BlockCodeOld: string;
  LGBlkCode: string;
  Unique_Block_Code: string;
  Name: string;
  NameInHindi: string;
  DistCode: number;
  SubDivCode: string;
}

export interface Panchayat {
  Id: number;
  Code: number;
  PanchayatCodeOld: string;
  Name: string;
  NameInHindi: string;
  DistrictCode: string;
  BlockCode: string;
  AreaType: string;
}

export interface Ward {
  Sno: number;
  DistrictCode: number;
  BlockCode: number;
  PanchayatCode: number;
  WardCode: number;
  WardName: string;
  VillageName?: string;
  AreaType: string;
}

export interface Thana {
  PS_Code: number;
  Police_Station: string;
  District_code: number;
  Subdivision_Code: number;
  Circle_Code: number;
  Range_id: number;
  Active: string;
}

export interface Scheme {
  Id: number;
  Name: string;
  Created_On: string;
  IsActive: string;
}

export interface ProfileType {
  Id: number;
  DeptId: number;
  Name: string;
  CreatedOn: string;
  IsActive: string;
}

export interface Role {
  Id: number;
  DeptId: number;
  Name: string;
  Description?: string | null;
  ProfileTypeId?: number | null;
  Created_On: string;
  IsActive: string;
}

export interface Division {
  Id: number;
  Code: string;
  Name: string;
  Created_On: string;
  IsActive: string;
}

export interface Designation {
  Id: number;
  Name: string;
  /** Profile type (level) the designation belongs to: State, District, Block or Panchayat. */
  UserTypeId?: number | null;
  Created_On: string;
  IsActive: string;
}
export interface LoggedInUser {
  Id: number;
  UserId: string;
  MobileNo: string;
  Email: string | null;
  IsMobileVerified: string;
  IsEmailVerified: string;
  IsActive: string;

  Department: {
    Id: number;
    Name: string;
    NameInHindi: string;
  };

  Role: {
    Id: number;
    Name: string;
  };

  State: {
    Id: number;
    Name: string;
    NameInHindi: string;
  };

  District: {
    Id: number;
    Name: string;
    NameInHindi: string;
  };

  Block: {
    Id: number;
    Name: string;
    NameInHindi: string;
  } | null;

  Posting: any[];
  Profile: any | null;
}