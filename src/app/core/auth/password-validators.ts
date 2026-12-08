import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Indian mobile number: 10 digits starting 6–9. */
export const MOBILE_PATTERN = /^[6-9]\d{9}$/;

/** At least 8 characters with an uppercase letter, a lowercase letter, a digit and a special character. */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

export const PASSWORD_HINT =
  'At least 8 characters, with uppercase, lowercase, a number and a special character.';

/** Group validator: confirmPassword must equal newPassword. */
export const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const confirm = group.get('confirmPassword')?.value;
  return confirm && confirm !== group.get('newPassword')?.value ? { mismatch: true } : null;
};

/** Group validator: newPassword must differ from currentPassword. */
export const newPasswordDiffers: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const next = group.get('newPassword')?.value;
  return next && next === group.get('currentPassword')?.value ? { samePassword: true } : null;
};
