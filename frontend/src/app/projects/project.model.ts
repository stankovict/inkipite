export interface Project {
  id: string;
  name: string;
  description: string | null;
  coverImagePath: string | null;
  mapImagePath: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRequest {
  name: string;
  description: string;
}
