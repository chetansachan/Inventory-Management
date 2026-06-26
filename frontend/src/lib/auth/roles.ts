import type { User } from '@/lib/api/types';

export const ROLE_RANK = { staff: 1, manager: 2, admin: 3 } as const;

export type Role = keyof typeof ROLE_RANK;

export function hasAtLeast(role: Role, required: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export function isRole(value: unknown): value is Role {
  return value === 'staff' || value === 'manager' || value === 'admin';
}

export function describeRole(user: User): string {
  return user.role === 'admin' ? 'Administrator' : user.role === 'manager' ? 'Manager' : 'Warehouse staff';
}
