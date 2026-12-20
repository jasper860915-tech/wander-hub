export type ThemeId = 'snow' | 'cream' | 'sakura' | 'dark' | 'light';

export type HubTab = 'home' | 'trips' | 'search';
export type TripDetailTab =
  | 'itinerary'
  | 'bookings'
  | 'places'
  | 'supermarkets'
  | 'checklist'
  | 'split';

export interface HubTrip {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  country_flag: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  travelers: string;
  cover_url: string;
  currency: string;
  currency_symbol: string;
  exchange_rate: number;
  members: string[];
  status: 'auto' | 'upcoming' | 'completed';
  supermarket_tip: string;
  created_at?: string;
  updated_at?: string;
}

export interface HubTripDay {
  id: string;
  trip_id: string;
  day_index: number;
  day_date: string; // YYYY-MM-DD
  date_label: string;
  title: string;
  subtitle: string;
  color: string;
  default_lat: number | null;
  default_lng: number | null;
  cover_url: string;
  transit_summary: string;
  created_at?: string;
}

export interface HubTripStop {
  id: string;
  trip_id: string;
  day_id: string;
  sort_order: number;
  time: string;
  name: string;
  cat: string;
  cat_label: string;
  is_backup: boolean;
  hours: string;
  note: string;
  partner_note: string;
  visited: boolean;
  lat: number | null;
  lng: number | null;
  updated_at?: string;
}

export interface HubTripBooking {
  id: string;
  trip_id: string;
  kind: 'flight' | 'hotel' | 'transport';
  sort_order: number;
  badge: string;
  badge_tone: string;
  title: string;
  code: string;
  depart_time: string;
  depart_sub: string;
  arrive_time: string;
  arrive_sub: string;
  price: string;
  address: string;
  details: string;
  warning: string;
  lat: number | null;
  lng: number | null;
  created_at?: string;
}

export interface HubTripSupermarket {
  id: string;
  trip_id: string;
  region: string;
  sort_order: number;
  badge: string;
  badge_tone: string;
  name: string;
  address: string;
  hours: string;
  note: string;
  partner_note: string;
  map_query: string;
  lat: number | null;
  lng: number | null;
  created_at?: string;
  updated_at?: string;
}

export type ChecklistMode = 'shared' | 'per_person';

export interface HubTripChecklistItem {
  id: string;
  trip_id: string;
  text: string;
  done: boolean;
  mode?: ChecklistMode;
  checked_by?: string[];
  created_at?: string;
}

export interface HubTripExpense {
  id: string;
  trip_id: string;
  expense_date: string;
  category: string;
  title: string;
  currency: string;
  amount: number;
  payer: string;
  split_mode: 'equal' | 'exact';
  shares: Record<string, number>;
  note: string;
  repaid?: boolean;
  created_at?: string;
  updated_at?: string;
}
