export type Role = "CUSTOMER" | "ADMIN";

export interface User {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Service {
  id: number;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  active: boolean;
}

export interface Staff {
  id: number;
  name: string;
  title: string | null;
  active: boolean;
}

export interface DayHours {
  dayOfWeek: number; // 1 = Monday ... 7 = Sunday
  startTime: string; // "09:00:00"
  endTime: string;
}

export interface Slot {
  start: string; // ISO instant
  end: string;
}

export type BookingStatus = "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

export interface Booking {
  id: number;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  notes: string | null;
  serviceId: number;
  serviceName: string;
  price: number;
  staffId: number;
  staffName: string;
  customerId: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
}

export interface ApiErrorBody {
  status: number;
  message: string;
  fieldErrors?: Record<string, string>;
}

export interface CustomerSummary {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  bookingCount: number;
  lastVisit: string | null;
  totalSpent: number;
}

export interface CustomerDetail {
  customer: CustomerSummary;
  bookings: Booking[];
}

export interface TimeOff {
  id: number;
  date: string; // YYYY-MM-DD
  reason: string | null;
}
