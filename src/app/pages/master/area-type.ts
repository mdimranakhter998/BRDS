export function areaType(value: string | null | undefined): string {
  switch (value?.trim().toUpperCase()) {
    case 'R':
      return 'Rural';
    case 'U':
      return 'Urban';
    default:
      return value?.trim() ?? '';
  }
}
