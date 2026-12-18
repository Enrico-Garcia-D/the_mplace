export type UserStatus = 'needs_id' | 'unverified' | 'pending' | 'verified' | 'rejected';

export interface Listing {
  id: string;
  title?: string;
  description?: string;
  category?: string;
  location?: string;
  price?: number | string;
  imageURL?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface UserProfile {
  uid: string;
  name: string | null;
  email: string | null;
  photoURL: string | null;
  status: UserStatus;
  idPhotoURL: string | null;
  createdAt: string;
}
