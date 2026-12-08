export type ShareRole = "EDITOR" | "VIEWER";

export interface UserDTO {
  id: string;
  email: string;
  name: string;
}

export interface DocumentShareDTO {
  id: string;
  documentId: string;
  userId: string;
  role: ShareRole;
  user: UserDTO;
}

export interface DocumentDTO {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  owner: UserDTO;
  shares: DocumentShareDTO[];
  sharedRole?: ShareRole;
  createdAt: string;
  updatedAt: string;
}
