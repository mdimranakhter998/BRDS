import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { finalize, tap } from 'rxjs';
import Swal from 'sweetalert2';
import { MasterTable, MasterColumn } from '../../../components/master-table/master-table';
import { ListState } from '../../../components/master-table/list-state';
import { AuthService } from '../../../services/auth-service';
import { MasterService } from '../../../services/master-service';
import { ProfileType, Role } from '../../../models/master';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-role-list',
  imports: [ReactiveFormsModule, NgSelectModule, MasterTable],
  styleUrls: ['../../../components/user/user.css'],
  template: `
    @if (!showForm()) {
      <app-master-table
        heading="Role"
        subtitle="User roles in the portal"
        icon="fa-solid fa-user-shield"
        [columns]="columns"
        [rows]="list.rows()"
        [loading]="list.loading()"
        [error]="list.error()"
        emptyText="No roles found"
        createLabel="Add Role"
        [canCreate]="canCreateRole"
        [canEdit]="canEditRole"
        [canDelete]="canDeleteRole"
        (create)="openCreate()"
        (edit)="openEdit($event)"
        (remove)="confirmDelete($event)" />
    } @else {
      <div class="user-page container-fluid">
        <div class="form-card">

          <div class="card-heading">
            <div class="heading-info">
              <div class="heading-icon">
                <i class="fa-solid fa-user-shield"></i>
              </div>
              <div>
                <h3>{{ editing() ? 'Edit Role' : 'Add Role' }}</h3>
                <p>{{ editing() ? 'Update the role details' : 'Fill in all required information' }}</p>
              </div>
            </div>

            <button type="button" class="btn-user-list" (click)="closeForm()">
              <i class="fa-solid fa-list-ul"></i>
              Role List
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="save()" novalidate>

            <section class="form-section">

              <div class="form-section-title">
                <span class="section-icon"><i class="fa-solid fa-user-shield"></i></span>
                <span>Role Details</span>
              </div>

              <div class="row g-3 form-grid">

                <div class="col-12 col-md-6 col-lg-4">
                  <label>Role Name <span>*</span></label>
                  <input
                    type="text"
                    class="form-control"
                    formControlName="name"
                    placeholder="Enter role name"
                    [class.is-invalid]="f.name.touched && f.name.invalid">
                  <div class="invalid-feedback">Please enter role name.</div>
                </div>

                <div class="col-12 col-md-6 col-lg-4">
                  <label>Profile Type <span>*</span></label>
                  <ng-select
                    [items]="profileTypes.rows()"
                    bindLabel="Name"
                    bindValue="Id"
                    formControlName="profileType"
                    placeholder="Select Profile Type"
                    [loading]="profileTypes.loading()">
                  </ng-select>
                  @if (f.profileType.touched && f.profileType.invalid) {
                    <div class="invalid-feedback d-block">Please select profile type.</div>
                  }
                </div>

                <div class="col-12 col-md-12 col-lg-4">
                  <label>Description</label>
                  <input
                    type="text"
                    class="form-control"
                    formControlName="description"
                    placeholder="Enter description (optional)">
                </div>

                @if (editing()?.ProfileTypeId == null && editing()) {
                  <div class="col-12">
                    <div class="validation-note">
                      The saved profile type is not returned by the server. Select it again before saving.
                    </div>
                  </div>
                }

              </div>
            </section>

            <div class="form-actions">
              <div class="required-note"><span>*</span> Mandatory fields</div>
              <div class="action-buttons">
                <button type="button" class="btn-clear" (click)="closeForm()" [disabled]="saving()">
                  <i class="fa-solid fa-xmark"></i>
                  Cancel
                </button>
                @if (editing() ? canEditRole : canCreateRole) {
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
export class RoleList {

  private master = inject(MasterService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  readonly list = new ListState<Role>();
  readonly profileTypes = new ListState<ProfileType>();

  readonly showForm = signal(false);
  readonly saving = signal(false);
  readonly editing = signal<Role | null>(null);

  readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    profileType: [null as number | null, Validators.required],
    description: ['']
  });

  readonly columns: MasterColumn[] = [
    { key: 'Name', label: 'Role Name' },
    { key: 'Created_On', label: 'Created On', type: 'date' },
    { key: 'IsActive', label: 'Status', type: 'status' }
  ];

  get f() {
    return this.form.controls;
  }

  get canCreateRole(): boolean {
    return this.auth.hasPermission('ROLE_ADD');
  }

  get canEditRole(): boolean {
    return this.auth.hasPermission('ROLE_EDIT');
  }

  get canDeleteRole(): boolean {
    return this.auth.hasPermission('ROLE_DELETE');
  }

  constructor() {
    this.loadList();
    this.profileTypes.load(this.master.getProfileTypeList().pipe(
      tap(res => console.log('GetProfileTypeList response:', res))
    ));

    if (this.route.snapshot.data['mode'] === 'create') {
      this.openCreate();
    }
  }

  openCreate(): void {
    if (!this.canCreateRole) {
      return;
    }

    this.editing.set(null);
    this.form.reset();
    this.showForm.set(true);
  }

  openEdit(row: object): void {
    if (!this.canEditRole) {
      return;
    }

    const role = row as Role;
    this.editing.set(role);
    this.form.reset({ name: role.Name, profileType: role.ProfileTypeId ?? null, description: role.Description ?? '' });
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
    if (this.editing() ? !this.canEditRole : !this.canCreateRole) {
      return;
    }

    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const { name, profileType, description } = this.form.getRawValue();
    const editing = this.editing();

    const payload = {
      action: editing ? 'B' : 'A',
      id: editing ? String(editing.Id) : '0',
      deptId: this.auth.deptId,
      name: (name ?? '').trim(),
      description: (description ?? '').trim(),
      profileTypeId: String(profileType),
      action_AppType: 'W'
    };

    this.saving.set(true);
    console.log('ManageRole request:', payload);

    this.master.manageRole(payload).pipe(
      finalize(() => this.saving.set(false))
    ).subscribe({
      next: res => {
        console.log('ManageRole response:', res);
        if (res.statuscode === '200') {
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: res.message || 'Role saved successfully.',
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
          text: res.message || 'Unable to save role.',
          confirmButtonColor: '#dc2626'
        });
      },
      error: err => {
        console.error('ManageRole error:', err);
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
    if (!this.canDeleteRole) {
      return;
    }

    const role = row as Role;

    Swal.fire({
      title: 'Delete Role',
      text: `Are you sure you want to delete "${role.Name}"?`,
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

      const payload = { action: 'C', id: String(role.Id), deptId: this.auth.deptId, action_AppType: 'W' };
      console.log('ManageRole request:', payload);

      this.master.manageRole(payload).subscribe({
        next: res => {
          console.log('ManageRole response:', res);
          if (res.statuscode === '200') {
            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: res.message || 'Role deleted successfully.',
              timer: 1800,
              showConfirmButton: false
            });
            this.loadList();
            return;
          }

          Swal.fire({
            icon: 'error',
            title: 'Failed!',
            text: res.message || 'Unable to delete role.',
            confirmButtonColor: '#dc2626'
          });
        },
        error: err => {
          console.error('ManageRole error:', err);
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
    this.list.load(this.master.getRoleList().pipe(
      tap(res => console.log('GetRoleList response:', res))
    ));
  }
}
