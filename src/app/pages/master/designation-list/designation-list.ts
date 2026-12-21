import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { finalize, tap } from 'rxjs';
import Swal from 'sweetalert2';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { Designation, ProfileType } from '../../../models/master';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-designation-list',
  imports: [ReactiveFormsModule, NgSelectModule, MasterTable],
  styleUrls: ['../../../components/user/user.css'],
  template: `
    @if (!showForm()) {
      <app-master-table
        heading="Designation"
        subtitle="Officer designations"
        icon="fa-solid fa-id-badge"
        [columns]="columns"
        [rows]="list.rows()"
        [loading]="list.loading()"
        [error]="list.error()"
        emptyText="No designations found"
        createLabel="Add Designation"
        [canCreate]="canCreateDesignation"
        [canEdit]="canEditDesignation"
        [canDelete]="canDeleteDesignation"
        (create)="openCreate()"
        (edit)="openEdit($event)"
        (remove)="confirmDelete($event)" />
    } @else {
      <div class="user-page container-fluid">
        <div class="form-card">

          <div class="card-heading">
            <div class="heading-info">
              <div class="heading-icon">
                <i class="fa-solid fa-id-badge"></i>
              </div>
              <div>
                <h3>{{ editing() ? 'Edit Designation' : 'Add Designation' }}</h3>
                <p>{{ editing() ? 'Update the designation details' : 'Fill in all required information' }}</p>
              </div>
            </div>

            <button type="button" class="btn-user-list" (click)="closeForm()">
              <i class="fa-solid fa-list-ul"></i>
              Designation List
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="save()" novalidate>

            <section class="form-section">

              <div class="form-section-title">
                <span class="section-icon"><i class="fa-solid fa-id-badge"></i></span>
                <span>Designation Details</span>
              </div>

              <div class="row g-3 form-grid">

                <div class="col-12 col-md-6 col-lg-4">
                  <label>Designation <span>*</span></label>
                  <input
                    type="text"
                    class="form-control"
                    formControlName="name"
                    placeholder="Enter designation"
                    [class.is-invalid]="f.name.touched && f.name.invalid">
                  <div class="invalid-feedback">Please enter designation.</div>
                </div>

                <div class="col-12 col-md-6 col-lg-4">
                  <label>Profile Type <span>*</span></label>
                  <ng-select
                    [items]="profileTypes.rows()"
                    bindLabel="Name"
                    bindValue="Id"
                    formControlName="userType"
                    placeholder="Select Profile Type"
                    [loading]="profileTypes.loading()">
                  </ng-select>
                  @if (f.userType.touched && f.userType.invalid) {
                    <div class="invalid-feedback d-block">Please select profile type.</div>
                  }
                </div>

              </div>
            </section>

            <div class="form-actions">
              <div class="required-note"><span>*</span> Mandatory fields</div>
              <div class="action-buttons">
                <button type="button" class="btn-clear" (click)="closeForm()" [disabled]="saving()">
                  <i class="fa-solid fa-xmark"></i>
                  Cancel
                </button>
                @if (editing() ? canEditDesignation : canCreateDesignation) {
                  <button
                    type="submit"
                    class="btn-submit"
                    [disabled]="saving()">
                    <i class="fa-solid fa-floppy-disk"></i>
                    {{ saving() ? 'Saving...' : (editing() ? 'Update' : 'Save') }}
                  </button>
                }
              </div>
            </div>

          </form>
        </div>
      </div>
    }
  `
})
export class DesignationList {

  private master = inject(MasterService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  readonly list = new ListState<Designation>();
  readonly profileTypes = new ListState<ProfileType>();

  readonly showForm = signal(false);
  readonly saving = signal(false);
  readonly editing = signal<Designation | null>(null);

  readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    userType: [null as number | null, Validators.required]
  });

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Designation' },
    {
      key: 'UserTypeId',
      label: 'Profile Type',
      format: row => this.profileTypes.rows().find(t => t.Id === (row as Designation).UserTypeId)?.Name ?? ''
    },
    { key: 'Created_On', label: 'Created On', type: 'date' },
    { key: 'IsActive', label: 'Status', type: 'status' }
  ];

  get f() {
    return this.form.controls;
  }

  get canCreateDesignation(): boolean {
    return this.auth.hasPermission('DESIGNATION_ADD');
  }

  get canEditDesignation(): boolean {
    return this.auth.hasPermission('DESIGNATION_EDIT');
  }

  get canDeleteDesignation(): boolean {
    return this.auth.hasPermission('DESIGNATION_DELETE');
  }

  constructor() {
    this.loadList();
    this.profileTypes.load(this.master.getProfileTypeList());

    if (this.route.snapshot.data['mode'] === 'create') {
      this.openCreate();
    }
  }

  openCreate(): void {
    if (!this.canCreateDesignation) {
      return;
    }

    this.editing.set(null);
    this.form.reset();
    this.showForm.set(true);
  }

  openEdit(row: object): void {
    if (!this.canEditDesignation) {
      return;
    }

    const designation = row as Designation;
    this.editing.set(designation);
    this.form.reset({ name: designation.Name, userType: designation.UserTypeId ?? null });
    this.showForm.set(true);
  }

  closeForm(): void {
    if (this.saving()) {
      return;
    }
    this.showForm.set(false);
    this.editing.set(null);
    this.form.reset();
  }

  save(): void {
    if (this.editing() ? !this.canEditDesignation : !this.canCreateDesignation) {
      return;
    }

    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const { name, userType } = this.form.getRawValue();
    const editing = this.editing();

    const payload = {
      action: editing ? 'B' : 'A',
      id: editing ? String(editing.Id) : '0',
      deptId: this.auth.deptId,
      userTypeId: String(userType),
      name: (name ?? '').trim(),
      action_AppType: 'W'
    };

    this.saving.set(true);
    console.log('ManageDesignation request:', payload);

    this.master.manageDesignation(payload).pipe(
      finalize(() => this.saving.set(false))
    ).subscribe({
      next: res => {
        console.log('ManageDesignation response:', res);
        if (res.statuscode === '200') {
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: res.message || 'Designation saved successfully.',
            confirmButtonColor: '#15803d'
          });
          this.showForm.set(false);
          this.editing.set(null);
          this.form.reset();
          this.loadList();
          return;
        }

        Swal.fire({
          icon: 'error',
          title: 'Failed!',
          text: res.message || 'Unable to save designation.',
          confirmButtonColor: '#dc2626'
        });
      },
      error: err => {
        console.error('ManageDesignation error:', err);
        Swal.fire({
          icon: 'error',
          title: 'Error!',
          text: err?.error?.message || 'Something went wrong.',
          confirmButtonColor: '#dc2626'
        });
      }
    });
  }

  confirmDelete(row: object): void {
    if (!this.canDeleteDesignation) {
      return;
    }

    const designation = row as Designation;

    Swal.fire({
      title: 'Delete Designation',
      text: `Are you sure you want to delete "${designation.Name}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6c757d',
      reverseButtons: true,
      allowOutsideClick: false
    }).then(result => {
      if (!result.isConfirmed) {
        return;
      }

      const payload = { action: 'C', id: String(designation.Id), deptId: this.auth.deptId, action_AppType: 'W' };
      console.log('ManageDesignation request:', payload);

      this.master.manageDesignation(payload).subscribe({
        next: res => {
          console.log('ManageDesignation response:', res);
          if (res.statuscode === '200') {
            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: res.message || 'Designation deleted successfully.',
              timer: 1800,
              showConfirmButton: false
            });
            this.loadList();
            return;
          }

          Swal.fire({
            icon: 'error',
            title: 'Failed!',
            text: res.message || 'Unable to delete designation.',
            confirmButtonColor: '#dc2626'
          });
        },
        error: err => {
          console.error('ManageDesignation error:', err);
          Swal.fire({
            icon: 'error',
            title: 'Error!',
            text: err?.error?.message || 'Something went wrong.',
            confirmButtonColor: '#dc2626'
          });
        }
      });
    });
  }

  private loadList(): void {
    this.list.load(this.master.getDesignationList().pipe(
      tap(res => console.log('GetDesignationList response:', res))
    ));
  }
}
