// sport-type — sport type entity + DTOs

export interface SportType {
  uuid: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  courtCount: number;
}

export interface SportTypeDTO {
  uuid: string;
  name: string;
  description: string | null;
  courtCount: number;
}

export interface SportTypeOption {
  uuid: string;
  name: string;
}
