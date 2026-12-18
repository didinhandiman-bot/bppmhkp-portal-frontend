import type { AuthTokenPayload, AuthUser } from '../types/api';
import type { UptOption } from '../types/upt';
import { normalizeKdUpt } from './uptCode';

type ScopeUser = Pick<AuthUser, 'isNationalAccess' | 'kdUnit'>;
type ScopeUserLike = ScopeUser | Pick<AuthTokenPayload, 'isNationalAccess' | 'kdUnit'>;

/** User dengan akses nasional boleh melihat seluruh UPT. */
export const isNationalUser = (user: ScopeUserLike | null | undefined): boolean =>
  user?.isNationalAccess === true;

/** Kode UPT akun dalam bentuk kanonik; string kosong bila tidak tersedia. */
export const getUserUptCode = (user: ScopeUserLike | null | undefined): string =>
  normalizeKdUpt(user?.kdUnit) ?? '';

/**
 * User sah untuk mengakses data:
 * - nasional: tidak membutuhkan kode UPT;
 * - non-nasional: wajib punya kode UPT yang bisa dinormalkan.
 */
export const hasValidUptScope = (user: ScopeUserLike | null | undefined): boolean =>
  isNationalUser(user) || getUserUptCode(user) !== '';

/**
 * Nilai filter UPT efektif. Untuk non-nasional, pilihan UI selalu diabaikan
 * dan diganti UPT akun agar permintaan konsisten dengan scope backend.
 */
export const resolveUptFilter = (
  user: ScopeUserLike | null | undefined,
  selectedUpt: string | undefined | null
): string | undefined => {
  if (isNationalUser(user)) {
    return normalizeKdUpt(selectedUpt);
  }
  return normalizeKdUpt(user?.kdUnit);
};

/** Batasi opsi dropdown UPT; non-nasional hanya melihat UPT akunnya. */
export const filterUptOptions = (
  user: ScopeUserLike | null | undefined,
  options: UptOption[]
): UptOption[] => {
  if (isNationalUser(user)) {
    return options;
  }

  const ownUpt = getUserUptCode(user);
  if (ownUpt === '') {
    return [];
  }

  return options.filter((option) => normalizeKdUpt(option.value) === ownUpt);
};
