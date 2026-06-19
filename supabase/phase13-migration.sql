-- ============================================================
-- Phase 13 — Co-pay / partial-affordability split for case_financials
--
-- SANADEE 25 names "Charity patients (complete / Partial co-pay)" as a source of
-- business, and the affordability framework routes "Partial affordability"
-- patients to a charity that covers the portion they cannot afford. The
-- case_financials record previously allowed only a single payer_type, so a
-- co-pay case (patient pays part, charity covers part) could not be represented.
--
-- This adds:
--   * 'co_pay' to the payer_type CHECK constraint
--   * patient_paid_amount  — the patient's co-pay portion of the total bill
--   * charity_covered_amount — the charity/sponsor-covered portion
--
-- These split fields are reporting-only (SANAD is a concierge; no in-app payment
-- collection). The SANAD service fee remains 20% of the TOTAL bill, independent
-- of how the bill is split between patient and charity.
-- Run in the Supabase SQL Editor after phase12.
-- ============================================================

ALTER TABLE public.case_financials
  DROP CONSTRAINT IF EXISTS case_financials_payer_type_check;

ALTER TABLE public.case_financials
  ADD CONSTRAINT case_financials_payer_type_check
  CHECK (payer_type IN ('self', 'insurance', 'charity', 'co_pay'));

ALTER TABLE public.case_financials
  ADD COLUMN IF NOT EXISTS patient_paid_amount DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS charity_covered_amount DECIMAL(10,2);

COMMENT ON COLUMN public.case_financials.patient_paid_amount IS
  'Co-pay cases: the portion of total_bill_amount borne by the patient (reporting only).';
COMMENT ON COLUMN public.case_financials.charity_covered_amount IS
  'Co-pay cases: the portion of total_bill_amount covered by a charity/sponsor (reporting only).';
