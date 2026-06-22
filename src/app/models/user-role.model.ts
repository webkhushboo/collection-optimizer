export type UserRole = 'agent' | 'supervisor';

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
}
