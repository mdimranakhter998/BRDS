import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MonoTypeOperatorFunction, Subscription, finalize, map, tap } from 'rxjs';
import { AbstractControl, FormBuilder, FormsModule, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import Swal from 'sweetalert2';
import * as L from 'leaflet';

import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { ActivatedRoute } from '@angular/router';
import {
  TASK_LIST_FROM_DATE, TaskCheckItem, TaskLocation, TaskRow, distinctJoin, ensureOk, isDoneStatus, isoDate, taskAssignmentNos, taskCanBeDelegated, taskChecklist, taskDue, toTaskRows
} from '../task.model';

const countWords = (value: string | null): number =>
  (value ?? '').trim().split(/\s+/).filter(Boolean).length;

const maxWords = (max: number): ValidatorFn =>
  (control: AbstractControl) => countWords(control.value) > max ? { maxWords: true } : null;

type TaskSort = 'newest' | 'oldest' | 'refNo' | 'subject' | 'durationAsc' | 'durationDesc';

const localDateString = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

interface TaskFilters {
  category: number | null;
  scheme: number | null;
  status: string | null;
  delegated: 'Y' | 'N' | null;
  locationType: number | null;
  district: string | null;
  from: string;
  to: string;
}

const emptyFilters = (): TaskFilters => ({
  category: null, scheme: null, status: null, delegated: null,
  locationType: null, district: null, from: '', to: localDateString(new Date())
});

interface PostingOption {
  index: number;
  id: string | null;
  label: string;
  primary: boolean;
}

interface OfficerPostings {
  loading: boolean;
  error: string;
  options: PostingOption[];
  selected: number[];
}

const postingIdOf = (posting: any): string | null => {
  const id = posting?.UserPostingId ?? posting?.userPostingId ?? posting?.profilePostingId ?? posting?.postingProfileId
    ?? posting?.postingId ?? posting?.ProfilePostingId ?? posting?.Id ?? posting?.id;
  return id === null || id === undefined ? null : String(id);
};

const toPostingOption = (posting: any, index: number): PostingOption => {
  const place = [
    posting?.DistrictName ?? posting?.districtName,
    posting?.BlockName ?? posting?.blockName,
    posting?.PanchayatName ?? posting?.panchayatName
  ]
    .map(v => String(v ?? '').trim())
    .filter(Boolean)
    .join(' / ');
  return {
    index,
    id: postingIdOf(posting),
    label: [String(posting?.Designation ?? posting?.designation ?? '').trim() || 'Posting', place || 'State level'].join(' — '),
    primary: String(posting?.IsPrimaryPosting ?? posting?.isPrimaryPosting ?? '').toUpperCase() === 'Y'
  };
};

interface PlaceResult {
  display_name: string;
  lat: string;
  lon: string;
  boundingbox?: string[];
}

@Component({
  selector: 'app-task-creation',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, NgSelectModule, MatDatepickerModule, MatInputModule, MasterTable],
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'en-GB' }],
  templateUrl: './task-creation.html',
  styleUrls: ['../../../components/user/user.css', './task-creation.css']
})
export class TaskCreation implements OnInit {

  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private master = inject(MasterService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  /** The app is zoneless and this page keeps plain fields, so every API call must request a re-render. */
  private refreshView<T>(): MonoTypeOperatorFunction<T> {
    return finalize(() => this.cdr.markForCheck());
  }

  categories: any[] = [];
  schemes: any[] = [];
  officers: any[] = [];
  officersLoading = false;
  officersError = '';
  private assignablePostingIds = new Set<string>();
  private officersRequest?: Subscription;
  districts: any[] = [];
  blocks: any[] = [];
  panchayats: any[] = [];
  checklists: any[] = [];

  officerPostings: Record<number, OfficerPostings> = {};
  postingsTouched = false;

  readonly addressLocationId = 1;
  readonly gisLocationId = 2;
  readonly buildingLocationId = 3;

  locationTypes: any[] = [
    { Id: this.addressLocationId, Name: 'Address' },
    { Id: this.gisLocationId, Name: 'GIS' },
    { Id: this.buildingLocationId, Name: 'Building' }
  ];
  buildings: any[] = [];

  isLocationEnabled(id: number): boolean {
    return id === this.addressLocationId
      || id === this.gisLocationId
      || (id === this.buildingLocationId && this.buildings.length > 0);
  }

  get selectedBuilding(): any | null {
    return this.buildings.find(b => b.Id === this.f.building.value) ?? null;
  }

  get canCreateTask(): boolean {
    return this.auth.hasPermission('TASK_ADD');
  }

  isSaving = false;
  showForm = false;
  showPreview = false;
  previewSections: { title: string; icon: string; items: { label: string; value: string; full?: boolean }[] }[] = [];

  readonly list = new ListState<TaskRow>();
  readonly selected = signal<TaskRow | null>(null);

  readonly taskColumns: MasterColumn[] = [
    { key: 'TaskRefNo', label: 'Ref No' },
    { key: 'Subject', label: 'Subject' },
    { key: 'AssignedTo', label: 'Assigned To', format: row => distinctJoin((row as TaskRow).Assignments.map(a => a.AssignedUserName)) },
    { key: 'DurationInDays', label: 'Duration (Days)' },
    { key: 'CanDelegateTask', label: 'Can be Delegated?', format: row => this.canBeDelegatedLabel(row as TaskRow) },
    { key: 'Created_On', label: 'Created On', type: 'date' }
  ];

  readonly filters = signal<TaskFilters>(emptyFilters());
  private readonly filterDateCache = new Map<string, Date>();
  readonly createdToMinDate = new Date(2026, 0, 1);
  filterFromMinDate = new Date(new Date().getFullYear(), 0, 1);
  filterDateMax = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  private createdToUsesCurrentDate = true;
  readonly dashboardKpi = signal<string | null>(null);
  readonly sortBy = signal<TaskSort>('newest');

  readonly sortOptions: { id: TaskSort; name: string }[] = [
    { id: 'newest', name: 'Newest first' },
    { id: 'oldest', name: 'Oldest first' },
    { id: 'refNo', name: 'Ref No' },
    { id: 'subject', name: 'Subject (A–Z)' },
    { id: 'durationAsc', name: 'Duration (shortest)' },
    { id: 'durationDesc', name: 'Duration (longest)' }
  ];

  readonly delegatedOptions = [
    { id: 'Y', name: 'Yes' },
    { id: 'N', name: 'No' }
  ];

  readonly statusOptions = computed(() =>
    [...new Set(this.list.rows().flatMap(t => t.Assignments.map(a => a.AssignmentStatusName?.trim())).filter((s): s is string => !!s))].sort());

  readonly districtOptions = computed(() =>
    [...new Set(this.list.rows().flatMap(t => t.Locations.map(l => l.DistrictName?.trim())).filter((s): s is string => !!s))].sort());

  readonly hasFilters = computed(() => {
    const f = this.filters();
    return f.category !== null || f.scheme !== null || f.status !== null || f.delegated !== null ||
      f.locationType !== null || f.district !== null || f.from !== '' ||
      (f.to !== '' && f.to !== localDateString(new Date()));
  });

  readonly visibleTasks = computed(() => {
    const f = this.filters();
    const rows = this.list.rows().filter(t =>
      this.matchesDashboardKpi(t) &&
      (f.category === null || t.CategoryId === f.category) &&
      (f.scheme === null || t.SchemeId === f.scheme) &&
      (f.status === null || t.Assignments.some(a => a.AssignmentStatusName?.trim() === f.status)) &&
      (f.delegated === null || taskCanBeDelegated(t) === f.delegated) &&
      (f.locationType === null || t.Locations.some(l => this.locationTypeId(l.LocationType) === String(f.locationType))) &&
      (f.district === null || this.onlyOption(this.districtOptions()) !== null || t.Locations.some(l => l.DistrictName?.trim() === f.district)) &&
      (!f.from || (t.Created_On ?? '').slice(0, 10) >= f.from) &&
      (!f.to || (t.Created_On ?? '').slice(0, 10) <= f.to)
    );

    const text = (v: string | null) => (v ?? '').trim().toLowerCase();
    const compare: Record<TaskSort, (a: TaskRow, b: TaskRow) => number> = {
      newest: (a, b) => text(b.Created_On).localeCompare(text(a.Created_On)),
      oldest: (a, b) => text(a.Created_On).localeCompare(text(b.Created_On)),
      refNo: (a, b) => text(a.TaskRefNo).localeCompare(text(b.TaskRefNo), undefined, { numeric: true }),
      subject: (a, b) => text(a.Subject).localeCompare(text(b.Subject)),
      durationAsc: (a, b) => (a.DurationInDays ?? 0) - (b.DurationInDays ?? 0),
      durationDesc: (a, b) => (b.DurationInDays ?? 0) - (a.DurationInDays ?? 0)
    };
    return [...rows].sort(compare[this.sortBy()]);
  });

  /** Yes / No from the creation setting; '—' when the task list returned no assignment details for the task. */
  canBeDelegatedLabel(task: TaskRow): string {
    const value = taskCanBeDelegated(task);
    return value === 'Y' ? 'Yes' : value === 'N' ? 'No' : '—';
  }

  setFilter<K extends keyof TaskFilters>(key: K, value: TaskFilters[K] | undefined): void {
    this.filters.update(f => ({ ...f, [key]: value ?? (key === 'from' || key === 'to' ? '' : null) }));
  }

  toFilterDate(value: string): Date | null {
    if (!value) {
      return null;
    }
    const cached = this.filterDateCache.get(value);
    if (cached) {
      return cached;
    }
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) {
      return null;
    }
    const date = new Date(year, month - 1, day);
    this.filterDateCache.set(value, date);
    return date;
  }

  fromFilterDate(value: Date | null): string {
    if (!value || Number.isNaN(value.getTime())) {
      return '';
    }
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  setCreatedToFilterDate(value: Date | null): void {
    this.createdToUsesCurrentDate = false;
    this.setFilter('to', this.fromFilterDate(value));
  }

  refreshTaskFilterDateBounds(): void {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    this.filterFromMinDate = new Date(now.getFullYear(), 0, 1);
    this.filterDateMax = today;
    if (this.createdToUsesCurrentDate) {
      this.setFilter('to', this.fromFilterDate(today));
    }
  }

  resetFilters(): void {
    this.createdToUsesCurrentDate = true;
    this.filters.set(emptyFilters());
    this.sortBy.set('newest');
  }

  showMap = false;
  readonly picked = signal<L.LatLng | null>(null);
  readonly locating = signal(false);
  readonly locateError = signal('');
  readonly searchText = signal('');
  readonly searching = signal(false);
  readonly searchError = signal('');
  readonly searchResults = signal<PlaceResult[]>([]);
  private map?: L.Map;
  private marker?: L.CircleMarker;

  @ViewChild('mapEl') set mapEl(el: ElementRef<HTMLDivElement> | undefined) {
    if (el) {
      this.initMap(el.nativeElement);
    }
  }

  form = this.fb.group({
    subject: ['', [Validators.required, maxWords(100)]],
    description: ['', [Validators.required, maxWords(500)]],
    category: [null, Validators.required],
    scheme: [null, Validators.required],
    isDelegated: [false],
    locationType: [this.addressLocationId],
    district: [null],
    block: [null as string | null],
    panchayat: [null as number | null],
    address: [''],
    building: [null as number | null],
    latitude: [null as string | null],
    longitude: [null as string | null],
    duration: [null as number | null],
    checklist: [[] as number[]],
    officers: [[] as number[]]
  });

  readonly durationRange = this.fb.group({
    start: [null as Date | null],
    end: [null as Date | null]
  });

  readonly today = new Date();

  readonly countWords = countWords;

  get f() {
    return this.form.controls;
  }

  private get deptId(): string {
    return this.auth.deptId;
  }

  loadTasks(): void {
    const userId = this.auth.user()?.UserId;
    const userPostingId = this.userPostingId();

    if (!userId || !userPostingId) {
      this.list.clear();
      this.list.error.set('User or posting details are not available. Please log in again.');
      return;
    }

    this.list.load(this.master.getTaskList({
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    }).pipe(
      map(ensureOk),
      // DEBUG: raw (decrypted) Task/GetTaskList response, before toTaskRows reshapes it.
      tap(res => {
        const raw: any[] = Array.isArray(res.data) ? res.data : [];
        console.log('[Task/GetTaskList] raw data:', res.data);
      }),
      map(res => ({ ...res, data: toTaskRows(res.data) }))
    ));
  }

  openDetails(row: object): void {
    const task = row as TaskRow;
    this.selected.set(task);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  readonly taskDue = taskDue;
  readonly taskAssignmentNos = taskAssignmentNos;

  /** The task's checklist items, named from Master/GetCheckList. */
  taskChecklist(task: TaskRow): TaskCheckItem[] {
    return taskChecklist(task, this.checklists);
  }

  readonly fieldTypes: Record<string, string> = { I: 'Image', P: 'PDF', V: 'Video', T: 'Text' };

  locationItems(location: TaskLocation): { label: string; value: string; full?: boolean }[] {
    const items = [
      { label: 'Location Type', value: this.nameById(this.locationTypes, this.locationTypeId(location.LocationType)) },
      { label: 'District', value: location.DistrictName },
      { label: 'Block', value: location.BlockName },
      { label: 'Panchayat', value: location.PanchayatName },
      { label: 'Village', value: location.VillageName },
      { label: location.AssetTypeName || 'Asset', value: location.AssetName },
      { label: 'Address', value: location.AssetAddress, full: true },
      { label: 'Latitude', value: location.Lat },
      { label: 'Longitude', value: location.Lng }
    ];
    return items
      .map(item => ({ ...item, value: String(item.value ?? '').trim() }))
      .filter(item => item.value);
  }

  mapLink(location: TaskLocation): string | null {
    const lat = Number(location.Lat);
    const lng = Number(location.Lng);
    return location.Lat && location.Lng && Number.isFinite(lat) && Number.isFinite(lng)
      ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`
      : null;
  }

  closeDetails(): void {
    this.selected.set(null);
  }

  /**
   * Tasks store the location type as CODE (district/block/panchayat address) or GEO (lat/lng), while the
   * form and filter use the Master ids 1 (Address) / 2 (GIS) / 3 (Building). Returns the id as a string.
   */
  locationTypeId(value: unknown): string {
    const type = String(value ?? '').trim().toUpperCase();
    return type === 'CODE' ? String(this.addressLocationId)
      : type === 'GEO' ? String(this.gisLocationId)
      : type;
  }

  /**
   * The value of a filter dropdown that has exactly one option, else null. The template shows that
   * option selected and locked. It never narrows the list, so tasks without the value (e.g. GEO tasks,
   * which have no district) stay visible.
   */
  onlyOption<T>(items: T[] | null | undefined, key?: keyof T): unknown {
    if (items?.length !== 1) {
      return null;
    }
    return key === undefined ? items[0] : items[0][key];
  }

  nameById(list: any[], id: unknown): string {
    return list.find(item => String(item.Id) === String(id))?.Name ?? '';
  }

  ngOnInit(): void {
    this.dashboardKpi.set(this.route.snapshot.queryParamMap.get('kpi'));
    this.loadTasks();
    if (this.route.snapshot.data['mode'] === 'create') {
      this.openForm();
    }
    this.master.getTaskCategory().pipe(this.refreshView()).subscribe(res => this.categories = res.data ?? []);
    this.master.getSchemeList({}).pipe(this.refreshView()).subscribe(res => this.schemes = res.data ?? []);
    this.master.getCheckList(this.deptId).pipe(this.refreshView()).subscribe(res => this.checklists = res.data ?? []);
    this.master.getLocation(this.deptId).pipe(this.refreshView()).subscribe(res =>
      this.locationTypes = [...(res.data ?? [])].sort((a, b) => a.Id - b.Id));
    this.master.getDropdownDistrictList().pipe(this.refreshView()).subscribe(res => this.districts = res.data ?? []);
    this.loadBuildings();
  }

  private matchesDashboardKpi(task: TaskRow): boolean {
    const statuses = task.Assignments.map(assignment =>
      String(assignment.AssignmentStatusName ?? '').trim().toLowerCase()
    );
    const completed = statuses.length > 0 && statuses.every(isDoneStatus);

    switch (this.dashboardKpi()) {
      case 'pending':
        return statuses.some(status => status.includes('pending') || status.includes('not started'));
      case 'in-progress':
        return statuses.some(status => status.includes('progress'));
      case 'completed':
        return completed;
      case 'delegated':
        return task.Delegations.length > 0;
      case 'overdue':
        return taskDue(task)?.tone === 'danger';
      default:
        return true;
    }
  }

  private loadBuildings(): void {
    this.master.getAssetTypeList(this.deptId).subscribe(res => {
      const buildingType = (res.data ?? []).find(t => String(t.Name).trim().toLowerCase() === 'building');
      if (!buildingType) {
        return;
      }
      this.master.getAssetList(this.deptId, String(buildingType.AssetTypeId)).pipe(this.refreshView()).subscribe({
        next: assets => this.buildings = (assets.data ?? [])
          .filter(b => b.IsActive !== 'N')
          .map(b => ({ ...b, label: [b.Name, b.DistrictName].filter(Boolean).join(' — ') })),
        error: () => this.buildings = []
      });
    });
  }

  updateValidators(): void {
    const type = this.f.locationType.value;
    const byAddress = type === this.addressLocationId;
    const byGis = type === this.gisLocationId;
    const byBuilding = type === this.buildingLocationId;

    const rules: Record<string, boolean> = {
      district: byAddress,
      block: byAddress,
      panchayat: byAddress,
      address: byAddress,
      building: byBuilding,
      latitude: byGis,
      longitude: byGis,
      duration: true,
      checklist: true,
      officers: true
    };

    const empty: Record<string, any> = { address: '', checklist: [], officers: [] };

    Object.entries(rules).forEach(([name, on]) => {
      const control = this.form.get(name)!;
      const validators = name === 'duration' ? [Validators.required, Validators.min(1)] : [Validators.required];
      control.setValidators(on ? validators : null);
      if (!on) {
        control.reset(empty[name] ?? null);
      }
      control.updateValueAndValidity();
    });

    if (!byAddress) {
      this.blocks = [];
      this.panchayats = [];
    }
    this.loadOfficers();
  }

  /** The codes the officer list is fetched for, or null until the task location is chosen. */
  private officerScope(): { districtCode: string; blockCode: string; panchayatCode: string } | null {
    const type = this.f.locationType.value;
    const scope = (district: unknown, block: unknown, panchayat: unknown) => ({
      districtCode: String(district ?? 0).trim(),
      blockCode: String(block ?? 0).trim(),
      panchayatCode: String(panchayat ?? 0).trim()
    });

    if (type === this.addressLocationId) {
      const { district, block, panchayat } = this.form.getRawValue();
      return district === null || block === null || panchayat === null ? null : scope(district, block, panchayat);
    }
    if (type === this.buildingLocationId) {
      const building = this.selectedBuilding;
      return building ? scope(building.DistrictId, building.BlockId, building.PanchayatId) : null;
    }
    // A GIS point carries no area codes, so offer the officers of the creator's own area.
    const posting = this.auth.currentPosting();
    return posting ? scope(posting.DistrictCode, posting.BlockCode, posting.PanchayatCode) : null;
  }

  /** Reload the officers for the chosen location and drop selected ones who cannot be assigned there. */
  loadOfficers(): void {
    this.officersRequest?.unsubscribe();
    this.officersLoading = false;
    this.officersError = '';

    const scope = this.officerScope();
    if (!scope) {
      this.setOfficers([]);
      return;
    }

    this.officersLoading = true;
    this.officersRequest = this.master.getTaskAssignableOfficers(scope).pipe(this.refreshView()).subscribe({
      next: res => {
        this.officersLoading = false;
        this.setOfficers(res.data ?? []);
        this.officersError = this.officers.length ? '' : res.message && !res.data
          ? res.message
          : 'No officers are available for this location.';
      },
      error: err => {
        this.officersLoading = false;
        this.setOfficers([]);
        this.officersError = err?.error?.message || 'Could not load officers.';
      }
    });
  }

  private setOfficers(rows: any[]): void {
    this.assignablePostingIds = new Set(rows.map(row => String(row.UserPostingId)));
    // One row per posting: list each officer once.
    this.officers = [...new Map(rows.map(row => [
      row.UserId, { Id: row.UserId, label: `${row.Name} (${row.LoginUserId})` }
    ])).values()];
    this.f.officers.setValue(this.selectedOfficerIds.filter(id => this.officers.some(o => o.Id === id)));
    this.officerPostings = {};
    this.syncPostings();
  }

  applyDurationRange(): void {
    const { start, end } = this.durationRange.value;
    if (!start || !end) {
      return;
    }

    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    this.f.duration.setValue(days);
    this.f.duration.markAsTouched();
  }

  openMap(): void {
    this.showMap = true;
  }

  closeMap(): void {
    this.showMap = false;
    this.map?.remove();
    this.map = undefined;
    this.marker = undefined;
    this.picked.set(null);
    this.locating.set(false);
    this.locateError.set('');
    this.clearSearch();
  }

  searchPlace(): void {
    const query = this.searchText().trim();
    if (!query || this.searching()) {
      return;
    }

    this.searching.set(true);
    this.searchError.set('');
    this.searchResults.set([]);

    this.http.get<PlaceResult[]>('https://nominatim.openstreetmap.org/search', {
      params: {
        q: query,
        format: 'jsonv2',
        countrycodes: 'in',
        viewbox: '83.3,27.5,88.3,24.3',
        limit: '6',
        'accept-language': 'en'
      }
    }).pipe(
      finalize(() => this.searching.set(false))
    ).subscribe({
      next: places => {
        if (places.length) {
          this.searchResults.set(places);
        } else {
          this.searchError.set('No places found. Try a different name.');
        }
      },
      error: () => this.searchError.set('Unable to search right now. Please pick the location on the map.')
    });
  }

  selectPlace(place: PlaceResult): void {
    if (!this.map) {
      return;
    }

    const point = L.latLng(Number(place.lat), Number(place.lon));

    if (place.boundingbox?.length === 4) {
      const [south, north, west, east] = place.boundingbox.map(Number);
      this.map.fitBounds([[south, west], [north, east]], { maxZoom: 17 });
    } else {
      this.map.setView(point, 16);
    }

    this.placeMarker(point);
    this.searchResults.set([]);
    this.searchText.set(place.display_name);
  }

  clearSearch(): void {
    this.searchText.set('');
    this.searchError.set('');
    this.searchResults.set([]);
  }

  locateMe(): void {
    if (!navigator.geolocation) {
      this.locateError.set('Location is not supported by this browser.');
      return;
    }

    this.locating.set(true);
    this.locateError.set('');

    navigator.geolocation.getCurrentPosition(
      pos => {
        this.locating.set(false);
        if (!this.map) {
          return;
        }
        const point = L.latLng(pos.coords.latitude, pos.coords.longitude);
        this.map.setView(point, 17);
        this.placeMarker(point);
      },
      err => {
        this.locating.set(false);
        this.locateError.set(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Please pick the location on the map.'
            : 'Unable to get your current location. Please pick it on the map.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  confirmLocation(): void {
    const point = this.picked();
    if (point) {
      this.form.patchValue({
        latitude: point.lat.toFixed(6),
        longitude: point.lng.toFixed(6)
      });
    }
    this.closeMap();
  }

  private initMap(el: HTMLElement): void {
    const lat = Number(this.f.latitude.value);
    const lng = Number(this.f.longitude.value);
    const hasPoint = !!this.f.latitude.value && !!this.f.longitude.value;

    this.map = L.map(el).setView(hasPoint ? [lat, lng] : [25.6, 85.6], hasPoint ? 17 : 7);

    const street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    });

    const satellite = L.layerGroup([
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri'
      }),
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19
      })
    ]);

    street.addTo(this.map);
    L.control.layers({ 'Street': street, 'Satellite': satellite }, {}, { collapsed: false }).addTo(this.map);

    if (hasPoint) {
      this.placeMarker(L.latLng(lat, lng));
    } else {
      this.locateMe();
    }

    this.map.on('click', e => this.placeMarker(e.latlng));
    setTimeout(() => this.map?.invalidateSize());
  }

  private placeMarker(point: L.LatLng): void {
    this.picked.set(point);

    if (this.marker) {
      this.marker.setLatLng(point);
      return;
    }

    this.marker = L.circleMarker(point, {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#0870c9',
      fillOpacity: 1
    }).addTo(this.map!);
  }

  onDistrictChange(): void {
    this.f.block.reset();
    this.f.panchayat.reset();
    this.blocks = [];
    this.panchayats = [];

    const district = this.f.district.value;
    if (district) {
      this.master.getDropdownBlockList(String(district)).pipe(this.refreshView()).subscribe(res =>
        this.blocks = [{ BlockCode: '0', Name: 'All Blocks' }, ...(res.data ?? [])]);
    }
    this.loadOfficers();
  }

  onBlockChange(): void {
    this.f.panchayat.reset();
    this.panchayats = [];

    const district = this.f.district.value;
    const block = this.f.block.value;
    const all = { Code: 0, Name: 'All Panchayats' };
    if (block === '0') {
      this.panchayats = [all];
      this.f.panchayat.setValue(all.Code);
    } else if (district && block) {
      this.master.getDropdownPanchayatList(String(block)).pipe(this.refreshView())
        .subscribe(res => this.panchayats = [all, ...(res.data ?? [])]);
    }
    this.loadOfficers();
  }

  openForm(): void {
    if (!this.canCreateTask) {
      return;
    }

    this.clearForm();
    this.showForm = true;
  }

  closeForm(): void {
    this.clearForm();
    this.showForm = false;
  }

  clearForm(): void {
    this.showPreview = false;
    this.form.reset({ isDelegated: false, locationType: this.addressLocationId, checklist: [], officers: [] });
    this.officerPostings = {};
    this.postingsTouched = false;
    this.updateValidators();
  }

  get selectedOfficerIds(): number[] {
    return this.f.officers.value ?? [];
  }

  officerLabel(id: number): string {
    return this.officers.find(o => o.Id === id)?.label ?? String(id);
  }

  syncPostings(): void {
    const selected = this.selectedOfficerIds;

    Object.keys(this.officerPostings)
      .map(Number)
      .filter(id => !selected.includes(id))
      .forEach(id => delete this.officerPostings[id]);

    selected
      .filter(id => !this.officerPostings[id])
      .forEach(id => this.loadPostings(id));
  }

  loadPostings(id: number): void {
    const state: OfficerPostings = { loading: true, error: '', options: [], selected: [] };
    this.officerPostings[id] = state;

    this.master.getUserProfilePosting(this.deptId, id).pipe(this.refreshView()).subscribe({
      next: res => {
        if (this.officerPostings[id] !== state) {
          return;
        }
        const profile = Array.isArray(res.data) ? res.data[0] : res.data;
        const options = ((profile?.UserPostings ?? profile?.profilePostings ?? []) as any[]).map(toPostingOption)
          .filter(o => this.assignablePostingIds.has(String(o.id)));
        state.loading = false;
        state.options = options;
        state.selected = options.filter(o => o.primary || options.length === 1).map(o => o.index);
        state.error = options.length ? '' : 'No posting found for this officer.';
      },
      error: err => {
        if (this.officerPostings[id] !== state) {
          return;
        }
        state.loading = false;
        state.error = err?.error?.message || 'Could not load postings.';
      }
    });
  }

  selectedPostings(id: number): PostingOption[] {
    const state = this.officerPostings[id];
    if (!state) return [];
    return state.options.filter(option => state.selected.includes(option.index));
  }

  get postingsReady(): boolean {
    return this.selectedOfficerIds.every(id => {
      const state = this.officerPostings[id];
      return !!state && !state.loading && !state.error &&
        state.selected.length > 0 &&
        this.selectedPostings(id).length === state.selected.length &&
        this.selectedPostings(id).every(posting => !!posting.id);
    });
  }

  private userPostingId(): string | null {
    return postingIdOf(this.auth.currentPosting());
  }

  openPreview(): void {
    if (this.form.invalid || !this.postingsReady) {
      this.form.markAllAsTouched();
      this.postingsTouched = true;
      return;
    }

    const v = this.form.getRawValue();
    const nameOf = (list: any[], key: string, value: unknown) =>
      list.find(item => String(item[key]).trim() === String(value).trim())?.Name ?? '';
    const { start, end } = this.durationRange.value;
    const dates = start && end ? ` (${start.toLocaleDateString('en-GB')} – ${end.toLocaleDateString('en-GB')})` : '';

    this.previewSections = [
      {
        title: 'Task Details',
        icon: 'fa-solid fa-file-pen',
        items: [
          { label: 'Task Subject', value: v.subject ?? '', full: true },
          { label: 'Task Description', value: v.description ?? '', full: true },
          { label: 'Task Category', value: nameOf(this.categories, 'Id', v.category) },
          { label: 'Task Scheme', value: nameOf(this.schemes, 'Id', v.scheme) },
          { label: 'Can be Delegated', value: v.isDelegated ? 'Yes' : 'No' }
        ]
      }
    ];

    const building = this.selectedBuilding;
    const location =
      v.locationType === this.gisLocationId
        ? [
            { label: 'Latitude', value: v.latitude ?? '' },
            { label: 'Longitude', value: v.longitude ?? '' }
          ]
        : v.locationType === this.buildingLocationId
          ? [
              { label: 'Building', value: building?.Name ?? '' },
              { label: 'District', value: building?.DistrictName ?? '' },
              { label: 'Block', value: building?.BlockName ?? '' },
              { label: 'Address', value: building?.Address ?? '', full: true }
            ]
          : [
              { label: 'District', value: nameOf(this.districts, 'Code', v.district) },
              { label: 'Block', value: nameOf(this.blocks, 'BlockCode', v.block) },
              { label: 'Panchayat', value: nameOf(this.panchayats, 'Code', v.panchayat) },
              { label: 'Address', value: v.address ?? '', full: true }
            ];

    this.previewSections.push(
      {
        title: 'Task Location',
        icon: 'fa-solid fa-location-dot',
        items: [{ label: 'Location Type', value: nameOf(this.locationTypes, 'Id', v.locationType) }, ...location]
      },
      {
        title: 'Assignment',
        icon: 'fa-solid fa-user-check',
        items: [
          { label: 'Task Duration', value: `${v.duration} day${v.duration === 1 ? '' : 's'}${dates}` },
          { label: 'Task Checklist', value: (v.checklist ?? []).map(id => nameOf(this.checklists, 'Id', id)).join(', ') },
          {
            label: 'Assigned Officers',
            value: (v.officers ?? []).map(id =>
              `${this.officerLabel(id)} — ${this.selectedPostings(id).map(posting => posting.label).join(', ')}`
            ).join('\n'),
            full: true
          }
        ]
      }
    );

    console.log('Task Creation Payload:', this.buildPayload());

    this.showPreview = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private buildPayload() {
    const v = this.form.getRawValue();
    const user = this.auth.user();

    const byAddress = v.locationType === this.addressLocationId;
    const byGis = v.locationType === this.gisLocationId;
    const byBuilding = v.locationType === this.buildingLocationId;
    const toId = (value: unknown) => value === null || value === undefined ? null : String(value).trim();

    // The form's district / block / panchayat controls already hold codes.
    const location = {
      locationType: String(v.locationType),
      districtCode: byAddress ? toId(v.district) : null,
      blockCode: byAddress ? toId(v.block) : null,
      panchayatCode: byAddress ? toId(v.panchayat) : null,
      villageCode: null,
      assetId: byBuilding ? toId(v.building) : null,
      lat: byGis ? v.latitude : null,
      lng: byGis ? v.longitude : null
    };

    return {
      userId: String(user?.UserId ?? ''),
      userPostingId: this.userPostingId(),
      subject: v.subject ?? '',
      description: v.description ?? '',
      schemeId: String(v.scheme ?? ''),
      durationInDays: String(v.duration ?? ''),
      isDelegated: v.isDelegated ? 'Y' : 'N',
      categoryId: String(v.category ?? ''),
      created_AppType: 'W',
      created_BrowserType: this.browserName(),
      assignmentUsers: (v.officers ?? []).flatMap(id =>
        this.selectedPostings(id).map(posting => ({
          userId: String(id),
          userPostingId: posting.id
        }))
      ),
      locations: [location],
      checkListIds: (v.checklist ?? []).map(id => ({ checkListId: String(id) }))
    };
  }

  private browserName(): string {
    const ua = navigator.userAgent;
    if (ua.includes('Edg/')) return 'Edge';
    if (ua.includes('OPR/')) return 'Opera';
    if (ua.includes('Firefox/')) return 'Firefox';
    if (ua.includes('Chrome/')) return 'Chrome';
    if (ua.includes('Safari/')) return 'Safari';
    return 'Other';
  }

  backToEdit(): void {
    this.showPreview = false;
  }

  save(): void {
    if (!this.canCreateTask) {
      return;
    }

    if (this.form.invalid || this.isSaving) {
      this.form.markAllAsTouched();
      this.showPreview = false;
      return;
    }

    const payload = this.buildPayload();

    console.log('Task Creation Payload:', payload);

    this.isSaving = true;

    this.master.createTask(payload).pipe(this.refreshView()).subscribe({
      next: res => {
        this.isSaving = false;

        if (res.statuscode === '200') {
          const ref = res.data?.TaskRefNo ?? res.data?.RefNo;
          const refNo = ref ? ` Reference No: ${ref}` : '';
          Swal.fire({ icon: 'success', title: 'Success!', text: 'Task created successfully.' + refNo, confirmButtonColor: '#15803d' });
          this.closeForm();
          this.loadTasks();
          return;
        }

        this.showSaveError(res.message);
      },
      error: err => {
        this.isSaving = false;
        this.showSaveError(err?.error?.message || err?.error?.inner?.message || err?.message);
      }
    });
  }

  /** The entered values are kept: edit them now, or close and use Edit / Confirm on the preview. */
  private showSaveError(message?: string): void {
    Swal.fire({
      icon: 'error',
      title: 'Task Creation Failed!',
      text: message || 'Unable to create task. Please correct the details and try again.',
      showCancelButton: true,
      confirmButtonText: 'Edit Task',
      cancelButtonText: 'Close',
      confirmButtonColor: '#0870c9'
    }).then(result => {
      if (result.isConfirmed) {
        this.backToEdit();
        this.cdr.markForCheck();
      }
    });
  }
}
