export type RoleDTO = "admin" | "staff" | "customer";

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
}

export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}

export interface StaffUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}

export interface CustomerUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}
