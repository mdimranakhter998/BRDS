import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { finalize, map, tap } from 'rxjs';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import Swal from 'sweetalert2';
import * as L from 'leaflet';

import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { ActivatedRoute } from '@angular/router';

const countWords = (value: string | null): number =>
  (value ?? '').trim().split(/\s+/).filter(Boolean).length;

const maxWords = (max: number): ValidatorFn =>
  (control: AbstractControl) => countWords(control.value) > max ? { maxWords: true } : null;

interface TaskAssignmentRow {
  TaskId: number;
  DeptId: number;
  DeptName: string;
  RefNo: string;
  Subject: string;
  Description: string;
  SchemeId: number;
  DurationInDays: number;
  IsDelegated: 'Y' | 'N';
  CategoryId: number;
  TaskCreatedOn: string;
  TaskCreatedByProfileId: number;
  TaskCreatedByName: string;
  TaskAssignmentId: number | null;
  AssignedProfileId: number | null;
  AssignedProfileName: string | null;
  DelegatedProfileId: number | null;
  DelegatedByName: string | null;
  IsDelegatedToProfile: 'Y' | 'N' | null;
  DelegatedOn: string | null;
  AssignmentStatusId: number | null;
  AssignmentStatusName: string | null;
}

interface TaskRow extends TaskAssignmentRow {
  assignments: TaskAssignmentRow[];
}

interface TaskCheckItem {
  TaskCheckListId: number;
  TaskId: number;
  CheckListName: string;
  TypeOfField: string;
  Created_On: string;
}

const groupByTask = (rows: TaskAssignmentRow[]): TaskRow[] => {
  const tasks = new Map<number, TaskRow>();
  for (const row of rows) {
    let task = tasks.get(row.TaskId);
    if (!task) {
      task = { ...row, assignments: [] };
      tasks.set(row.TaskId, task);
    }
    if (row.TaskAssignmentId) {
      task.assignments.push(row);
    }
  }
  return [...tasks.values()];
};

const distinctJoin = (values: (string | null)[]): string =>
  [...new Set(values.filter((v): v is string => !!v?.trim()).map(v => v.trim()))].join(', ');

interface PlaceResult {
  display_name: string;
  lat: string;
  lon: string;
  boundingbox?: string[];
}

@Component({
  selector: 'app-task-creation',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgSelectModule, MatDatepickerModule, MasterTable],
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

  categories: any[] = [];
  schemes: any[] = [];
  officers: any[] = [];
  districts: any[] = [];
  blocks: any[] = [];
  panchayats: any[] = [];
  checklists: any[] = [];

  readonly addressLocationId = 1;
  readonly gisLocationId = 2;

  locationTypes: any[] = [];

  isSaving = false;
  showForm = false;
  showPreview = false;
  previewSections: { title: string; icon: string; items: { label: string; value: string; full?: boolean }[] }[] = [];

  readonly list = new ListState<TaskRow>();
  readonly checkList = new ListState<TaskCheckItem>();
  readonly selected = signal<TaskRow | null>(null);

  readonly taskColumns: MasterColumn[] = [
    { key: 'RefNo', label: 'Ref No' },
    { key: 'Subject', label: 'Subject' },
    { key: 'AssignedTo', label: 'Assigned To', format: row => distinctJoin((row as TaskRow).assignments.map(a => a.AssignedProfileName)) },
    { key: 'Status', label: 'Status', format: row => distinctJoin((row as TaskRow).assignments.map(a => a.AssignmentStatusName)) },
    { key: 'DurationInDays', label: 'Duration (Days)' },
    { key: 'IsDelegated', label: 'Delegated', format: row => (row as TaskRow).IsDelegated === 'Y' ? 'Yes' : 'No' },
    { key: 'TaskCreatedOn', label: 'Created On', type: 'date' }
  ];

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
    block: [null],
    panchayat: [null],
    address: [''],
    latitude: [null as string | null],
    longitude: [null as string | null],
    duration: [null as number | null],
    checklist: [[] as number[]],
    officers: [[] as number[]]
  });

  // Only used to compute the duration; start/end dates are not sent to the API.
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
    this.list.load(this.master.getTaskList(this.deptId).pipe(
      tap(res => console.log('[TaskList] GetTask raw response:', res)),
      map(res => ({ ...res, data: groupByTask(Array.isArray(res.data) ? res.data : []) })),
      tap(res => console.log('[TaskList] Grouped tasks:', res.data))
    ));
  }

  openDetails(row: object): void {
    const task = row as TaskRow;
    console.log('[TaskList] Selected task:', task);
    this.selected.set(task);
    this.checkList.load(this.master.getTaskCheckList(this.deptId, String(task.TaskId)).pipe(
      tap(res => console.log(`[TaskList] GetTaskCheckList response for TaskId ${task.TaskId}:`, res))
    ));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeDetails(): void {
    this.selected.set(null);
    this.checkList.clear();
  }

  nameById(list: any[], id: unknown): string {
    return list.find(item => String(item.Id) === String(id))?.Name ?? '';
  }

  ngOnInit(): void {
    this.loadTasks();
    if (this.route.snapshot.data['mode'] === 'create') {
      this.openForm();
    }
    this.master.getTaskCategory().subscribe(res => this.categories = res.data ?? []);
    this.master.getSchemeList({}).subscribe(res => this.schemes = res.data ?? []);
    this.master.getProfileList().subscribe(res => {
      console.log('GetProfileList response:', res);
      this.officers = (res.data ?? []).map(o => ({ ...o, label: `${o.Name} (${o.ProfileId})` }));
    });
    this.master.getCheckList(this.deptId).subscribe(res => this.checklists = res.data ?? []);
    this.master.getLocation(this.deptId).subscribe(res =>
      this.locationTypes = [...(res.data ?? [])].sort((a, b) => a.Id - b.Id));
    this.master.getDistrictList().subscribe(res => this.districts = res.data ?? []);
  }

  updateValidators(): void {
    const delegated = !!this.f.isDelegated.value;
    const byAddress = delegated && this.f.locationType.value === this.addressLocationId;
    const byGis = delegated && this.f.locationType.value === this.gisLocationId;

    const rules: Record<string, boolean> = {
      district: byAddress,
      block: byAddress,
      panchayat: byAddress,
      address: byAddress,
      latitude: byGis,
      longitude: byGis,
      duration: delegated,
      checklist: delegated,
      officers: delegated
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

    if (!delegated) {
      this.durationRange.reset();
    }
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

  // Nominatim's usage policy forbids search-as-you-type, so this runs on Enter / button click only.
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
        // Prefer (but do not restrict to) results inside Bihar.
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
      this.master.getBlockList(String(district)).subscribe(res => this.blocks = res.data ?? []);
    }
  }

  onBlockChange(): void {
    this.f.panchayat.reset();
    this.panchayats = [];

    const district = this.f.district.value;
    const block = this.f.block.value;
    if (district && block) {
      this.master.getPanchayatList(String(district), String(block))
        .subscribe(res => this.panchayats = res.data ?? []);
    }
  }

  openForm(): void {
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
    this.updateValidators();
  }

  openPreview(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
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

    if (v.isDelegated) {
      const location = v.locationType === this.gisLocationId
        ? [
            { label: 'Latitude', value: v.latitude ?? '' },
            { label: 'Longitude', value: v.longitude ?? '' }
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
            { label: 'Assigned Officers', value: this.officers.filter(o => (v.officers ?? []).includes(o.Id)).map(o => o.label).join(', ') }
          ]
        }
      );
    }

    console.log('Task Creation Payload:', this.buildPayload());

    this.showPreview = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private buildPayload() {
    const v = this.form.getRawValue();
    const user = this.auth.user();

    const byGis = v.locationType === this.gisLocationId;
    const toId = (value: unknown) => value === null || value === undefined ? null : String(value).trim();

    const location = {
      locationId: String(v.locationType),
      districtId: byGis ? null : toId(v.district),
      blockId: byGis ? null : toId(v.block),
      panchayatId: byGis ? null : toId(v.panchayat),
      villageId: null,
      assetId: null,
      lat: byGis ? v.latitude : null,
      lng: byGis ? v.longitude : null
    };

    return {
      deptId: this.deptId,
      profileId: String(user?.Id ?? ''),
      subject: v.subject ?? '',
      description: v.description ?? '',
      schemeId: String(v.scheme ?? ''),
      durationInDays: String(v.duration ?? ''),
      isDelegated: v.isDelegated ? 'Y' : 'N',
      categoryId: String(v.category ?? ''),
      created_AppType: 'W',
      created_BrowserType: this.browserName(),
      assignmentProfileIds: (v.officers ?? []).map(id => ({ profileId: String(id) })),
      locations: v.isDelegated ? [location] : [],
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
    if (this.form.invalid || this.isSaving) {
      this.form.markAllAsTouched();
      this.showPreview = false;
      return;
    }

    const payload = this.buildPayload();

    console.log('Task Creation Payload:', payload);

    this.isSaving = true;

    this.master.createTask(payload).subscribe({
      next: res => {
        this.isSaving = false;

        if (res.statuscode === '200') {
          const refNo = res.data?.RefNo ? ` Reference No: ${res.data.RefNo}` : '';
          Swal.fire({ icon: 'success', title: 'Success!', text: (res.message || 'Task created successfully.') + refNo, confirmButtonColor: '#15803d' });
          this.closeForm();
          this.loadTasks();
          return;
        }

        Swal.fire({ icon: 'error', title: 'Failed!', text: res.message || 'Unable to create task.', confirmButtonColor: '#dc2626' });
      },
      error: err => {
        this.isSaving = false;
        Swal.fire({ icon: 'error', title: 'Error!', text: err?.error?.message || 'Something went wrong.', confirmButtonColor: '#dc2626' });
      }
    });
  }
}
