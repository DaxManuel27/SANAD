// Shared TypeScript types for SANAD web and mobile apps
// Both apps share the same Supabase backend — these types mirror the DB schema

export * from "./constants";

export type UserRole =
  | "patient"
  | "caregiver"
  | "charity"
  | "admin"
  | "case_manager"
  | "nurse"
  | "insurance_company";

export type CaseStatus =
  | "pending"
  | "under_review"
  | "external_review"
  | "active"
  | "completed"
  | "cancelled";

export type CaseType = "cold" | "emergency" | "chronic";

export type PaymentType = "self_pay" | "insured" | "co_pay" | "charity_needed";

export type AffordabilityLevel = "full" | "partial" | "none";

export type AppointmentType = "in-person" | "video" | "phone";

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no-show";

export type LabScheduleStatus = "pending" | "completed" | "overdue" | "cancelled";

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  registered_by_charity_id: string | null;
  emirate: string | null;
  city_area: string | null;
  nationality: string | null;
  preferred_language: string | null;
  created_at: string;
}

export interface Case {
  id: string;
  user_id: string;
  title: string;
  medical_condition: string | null;
  detailed_description: string | null;
  urgency_level: string | null;
  status: CaseStatus;
  case_type: CaseType | null;
  payment_type: PaymentType | null;
  affordability_level: AffordabilityLevel | null;
  needs_charity_matching: boolean;
  is_chronic: boolean;
  referral_source: "patient" | "charity" | "hco" | "insurance" | null;
  referring_provider_id: string | null;
  assigned_doctor_id: string | null;
  assigned_doctor_name: string | null;
  assigned_nurse_id: string | null;
  assigned_case_manager_id: string | null;
  progress: number | null;
  next_step: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface Appointment {
  id: string;
  user_id: string;
  case_id: string | null;
  doctor_id: string | null;
  appointment_date: string;
  appointment_time: string | null;
  type: AppointmentType;
  status: AppointmentStatus;
  created_at: string;
}

export interface Message {
  id: string;
  user_id: string;
  from_user_id: string | null;
  from_name: string;
  subject: string | null;
  content: string;
  is_read: boolean;
  is_urgent: boolean;
  related_case_id: string | null;
  created_at: string;
}

export interface Prescription {
  id: string;
  case_id: string;
  medication: string;
  dosage: string;
  instructions: string | null;
  refill_frequency_days: number;
  last_dispensed_at: string | null;
  next_due_at: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
}

export interface LabSchedule {
  id: string;
  case_id: string;
  test_type: string;
  due_date: string;
  status: LabScheduleStatus;
  results_url: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface CaseReview {
  id: string;
  case_id: string;
  reviewer_id: string;
  review_type: string;
  notes: string | null;
  requested_tests: string[] | null;
  outcome: string | null;
  created_at: string;
}
