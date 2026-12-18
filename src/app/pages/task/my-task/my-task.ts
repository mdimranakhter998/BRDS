import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MasterService } from '../../../services/master-service';
import { AuthService } from '../../../services/auth-service';
import { map } from 'rxjs';
import { TASK_LIST_FROM_DATE, ensureOk, isoDate, toTaskRows } from '../task.model';

@Component({
  selector: 'app-my-task',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './my-task.html',
  styleUrl: './my-task.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyTask implements OnInit {
  private master = inject(MasterService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);

  tasks: any[] = [];
  loading = false;
  errorMessage = '';

  searchText = '';
  selectedStatus = 'All';
  activeTab: 'assigned' | 'delegated' = 'assigned';

  selectedMapLocation: any = null;
  mapUrl: SafeResourceUrl | null = null;

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    const user = this.auth.user();
    const posting = this.auth.currentPosting();
    const userId = user?.UserId;
    const userPostingId = posting?.UserPostingId ?? posting?.Id;

    if (!userId || !userPostingId) {
      this.errorMessage = 'User or posting details are not available. Please log in again.';
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.master.getTaskList({
      userId,
      userPostingId,
      fromDate: TASK_LIST_FROM_DATE,
      toDate: isoDate(new Date())
    }).pipe(map(ensureOk)).subscribe({
      next: response => {
        const data: any = response.data;
        this.tasks = data && !Array.isArray(data) && data.TaskId ? toTaskRows([data]) : toTaskRows(data);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        this.tasks = [];
        this.loading = false;
        this.errorMessage =
          error?.error?.message || error?.message || 'Unable to load task list. Please try again.';
        this.cdr.markForCheck();
      }
    });
  }

  get totalTasks(): number {
    return this.tasks.length;
  }

  get totalAssignments(): number {
    return this.tasks.reduce(
      (total, task) => total + (task.Assignments?.length ?? task.NoOfAssignments ?? 0),
      0
    );
  }

  get totalDelegations(): number {
    return this.tasks.reduce(
      (total, task) => total + (task.Delegations?.length ?? 0),
      0
    );
  }

  get pendingTasks(): number {
    return this.tasks.reduce((total, task) => total + (task.Assignments ?? []).filter(
      (item: any) => (item.AssignmentStatusName ?? '').toLowerCase() === 'not started'
    ).length, 0);
  }

  get completedTasks(): number {
    return this.tasks.reduce((total, task) => total + (task.Assignments ?? []).filter(
      (item: any) => (item.AssignmentStatusName ?? '').toLowerCase() === 'completed'
    ).length, 0);
  }

  get assignedTasks(): any[] {
    return this.tasks.filter(task => (task.Assignments?.length ?? 0) > 0);
  }

  get delegatedTasks(): any[] {
    return this.tasks.filter(task => (task.Delegations?.length ?? 0) > 0);
  }

  get displayedTasks(): any[] {
    const source = this.activeTab === 'assigned' ? this.assignedTasks : this.delegatedTasks;
    const search = this.searchText.trim().toLowerCase();

    return source.filter(task => {
      const matchesSearch =
        !search ||
        (task.Subject ?? '').toLowerCase().includes(search) ||
        (task.TaskRefNo ?? '').toLowerCase().includes(search) ||
        (task.SchemeName ?? '').toLowerCase().includes(search) ||
        (task.Description ?? '').toLowerCase().includes(search);

      const records = this.activeTab === 'assigned'
        ? (task.Assignments ?? [])
        : (task.Delegations ?? []);

      const matchesStatus = this.selectedStatus === 'All' ||
        records.some((item: any) =>
          (item.AssignmentStatusName ?? '').toLowerCase() === this.selectedStatus.toLowerCase()
        );

      return matchesSearch && matchesStatus;
    });
  }

  setTab(tab: 'assigned' | 'delegated'): void {
    this.activeTab = tab;
    this.selectedStatus = 'All';
    this.searchText = '';
    this.cdr.markForCheck();
  }

  getAssignmentCount(task: any): number {
    return task.Assignments?.length ?? task.NoOfAssignments ?? 0;
  }

  getDelegationCount(task: any): number {
    return task.Delegations?.length ?? 0;
  }

  getLocationCount(task: any): number {
    return task.Locations?.length ?? task.NoOfLocations ?? 0;
  }

  getChecklistCount(task: any): number {
    return task.Checklists?.length ?? task.NoOfChecklists ?? 0;
  }

  /** Location type Id: the API sends it as LocationType (a string); older data used LocationId. */
  private locationTypeId(location: any): number {
    return Number(location?.LocationType ?? location?.LocationId);
  }

  isLocationType(location: any, id: number): boolean {
    return this.locationTypeId(location) === id;
  }

  getLocationTitle(location: any): string {
    switch (this.locationTypeId(location)) {
      case 1: return 'Address';
      case 2: return 'GIS Location';
      case 3: return 'Building';
      case 4: return 'Range';
      default: return location?.LocationName || 'Location';
    }
  }

  getLocationIcon(location: any): string {
    switch (this.locationTypeId(location)) {
      case 1: return 'location_on';
      case 2: return 'map';
      case 3: return 'apartment';
      case 4: return 'grid_view';
      default: return 'place';
    }
  }

  hasCoordinates(location: any): boolean {
    const lat = Number(location?.Lat);
    const lng = Number(location?.Lng);
    return location?.Lat !== null && location?.Lat !== undefined && location?.Lat !== '' &&
      location?.Lng !== null && location?.Lng !== undefined && location?.Lng !== '' &&
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  }

  isGISLocation(location: any): boolean {
    return this.isLocationType(location, 2) && this.hasCoordinates(location);
  }

  getCoordinateText(location: any): string {
    return this.hasCoordinates(location)
      ? `${location.Lat}, ${location.Lng}`
      : 'Coordinates not available';
  }

  getDistrict(location: any): string {
    return location?.DistrictName || location?.District?.Name || 'Not Assigned';
  }

  getBlock(location: any): string {
    return location?.BlockName || location?.Block?.Name || 'Not Assigned';
  }

  getPanchayat(location: any): string {
    return location?.PanchayatName || location?.Panchayat?.Name || 'Not Assigned';
  }

  getBuilding(location: any): string {
    return location?.BuildingName || location?.Building || location?.AssetName ||
      (location?.AssetId ? `Asset ID: ${location.AssetId}` : 'Not Provided');
  }

  getRange(location: any): string {
    return location?.RangeName || location?.Range || location?.RangeDetails || 'Not Provided';
  }

  openMap(location: any): void {
    if (!this.isGISLocation(location)) return;
    const url = `https://www.google.com/maps?q=${location.Lat},${location.Lng}&z=16&output=embed`;
    this.selectedMapLocation = location;
    this.mapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    this.cdr.markForCheck();
  }

  closeMap(): void {
    this.selectedMapLocation = null;
    this.mapUrl = null;
    this.cdr.markForCheck();
  }

  getTaskStatus(task: any): string {
    const records = this.activeTab === 'assigned'
      ? (task.Assignments ?? [])
      : (task.Delegations ?? []);

    if (!records.length) return 'Not Available';

    const statuses = records.map((item: any) =>
      (item.AssignmentStatusName ?? '').toLowerCase()
    );

    if (statuses.every((status: string) => status === 'completed')) return 'Completed';
    if (statuses.some((status: string) => status === 'in progress')) return 'In Progress';
    if (statuses.some((status: string) => status === 'not started')) return 'Not Started';

    return records[0].AssignmentStatusName || 'Not Available';
  }

  getTaskStatusClass(task: any): string {
    return this.getStatusClass(this.getTaskStatus(task));
  }

  getStatusClass(status: string | null | undefined): string {
    switch ((status ?? '').toLowerCase()) {
      case 'completed': return 'status-completed';
      case 'in progress': return 'status-progress';
      case 'not started': return 'status-pending';
      default: return 'status-default';
    }
  }

  trackByTask(index: number, task: any): number {
    return task.TaskId ?? index;
  }

  trackByItem(index: number, item: any): number {
    return item.TaskAssignmentId ?? item.TaskLocationId ?? item.TaskChecklistId ?? index;
  }
}