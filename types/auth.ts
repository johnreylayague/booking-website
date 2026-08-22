// auth — session and auth state types

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
}

export type AuthState = 'authenticated' | 'unauthenticated' | 'loading';
