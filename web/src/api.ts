/** 서버 통신 + 공통 타입 */
export const TOKEN_KEY = 'farmily.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;
  code: string | null;
  constructor(status: number, message: string, code: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Options = { method?: string; body?: unknown; auth?: boolean };

export async function api<T>(path: string, { method = 'GET', body, auth = true }: Options = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? '문제가 생겼어요.', data?.code ?? null);
  return data as T;
}

/* ── 타입 ─────────────────────────────────────── */
export type Role = 'admin' | 'member';
export type MemberStatus = 'active' | 'pending';

export interface Person {
  id: string;
  name: string;
  character: string;
}

export interface Member extends Person {
  role: Role;
  status: MemberStatus;
  greeting?: string | null;
  createdAt?: string;
  lastSeenAt?: string | null;
}

export type PostCategory = 'notice' | 'request' | 'suggestion' | 'free';

export interface Comment {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  author: Person | null;
  createdAt: string;
}

export interface Post {
  id: string;
  category: PostCategory;
  title: string | null;
  body: string;
  pinned: boolean;
  author: Person | null;
  updatedBy?: { id: string; name: string } | null;
  commentCount: number;
  createdAt: string;
  updatedAt: string | null;
  comments?: Comment[];
}

export type Slot = 'breakfast' | 'lunch' | 'dinner';

export interface Meal {
  id: string;
  date: string;
  slot: Slot;
  menu: string;
  memo: string | null;
  author: Person | null;
}

export type ItemCategory = 'ingredient' | 'fridge' | 'freezer' | 'supply';

export interface Item {
  id: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  location: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  expiringSoon: boolean;
  expired: boolean;
  lowStock: boolean;
  lowThreshold: number;
  icon: string | null;
  createdBy: Person | null;
  updatedBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface Quest {
  id: string;
  name: string;
  amount: string | null;
  note: string | null;
  reward: string | null;
  status: 'open' | 'done';
  itemId: string | null;
  itemName: string | null;
  itemUnit: string | null;
  requestedBy: Person | null;
  acceptedBy: Person | null;
  doneBy: Person | null;
  createdAt: string;
  doneAt: string | null;
}

export interface Activity {
  id: string;
  type: string;
  summary: string;
  icon: string | null;
  member: Person | null;
  createdAt: string;
}

export interface Suggestion {
  name: string;
  icon: string;
  ingredients: string[];
  have: string[];
  missing: string[];
  urgentCount: number;
  score: number;
  reason: string;
}

export interface HomeData {
  date: string;
  villageName: string;
  motto: string;
  me: { id: string; name: string; character: string; role: Role };
  posts: Post[];
  meals: Record<Slot, Meal | null>;
  nextSlot: Slot;
  suggestions: Suggestion[];
  quests: Pick<Quest, 'id' | 'name' | 'amount' | 'requestedBy'>[];
  questOpenCount: number;
  expiring: { id: string; name: string; daysLeft: number; quantity: number; unit: string; icon: string | null }[];
  stock: { total: number; low: number };
  activity: Activity[];
  members: (Person & { role: Role; lastSeenAt: string | null })[];
  pendingCount: number;
}

export interface Settings {
  villageName: string;
  motto: string;
  address: string;
  addressRoad: string;
  lat: number | null;
  lng: number | null;
  requireApproval: boolean;
  inviteCode?: string;
}

export interface MapConfig {
  mapEnabled: boolean;
  searchEnabled: boolean;
  jsKey: string | null;
  address: string;
  addressRoad: string;
  center: { lat: number; lng: number } | null;
  filters: { id: string; label: string; icon: string }[];
}

export interface Restaurant {
  placeId: string;
  name: string;
  category: string;
  categoryFull: string;
  address: string;
  roadAddress: string;
  phone: string;
  distance: number;
  lat: number;
  lng: number;
  placeUrl: string;
}

export interface SavedPlace {
  id: string;
  placeId: string | null;
  name: string;
  category: string | null;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  placeUrl: string | null;
  memo: string | null;
  savedBy: Person | null;
  createdAt: string;
}

export interface VillageInfo {
  villageName: string;
  needsSetup: boolean;
  requireApproval: boolean;
  members: Member[];
}

export interface AddressHit {
  address: string;
  roadAddress: string;
  place: string;
  lat: number;
  lng: number;
}
