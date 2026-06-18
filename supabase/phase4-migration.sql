-- ============================================
-- SANAD Phase 4 Migration
-- Run this in Supabase SQL Editor AFTER phase3-migration.sql
-- ============================================

-- ============================================
-- Phase 4.1 — Real-time Threaded Chat
-- ============================================

-- 1. Message threads — one per case
CREATE TABLE IF NOT EXISTS public.message_threads (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL UNIQUE,
  participants UUID[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.message_threads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Thread participants can view threads" ON public.message_threads;
CREATE POLICY "Thread participants can view threads" ON public.message_threads
  FOR SELECT USING (
    auth.uid() = ANY(participants) OR
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'case_manager', 'nurse'))
  );

DROP POLICY IF EXISTS "Admins can manage threads" ON public.message_threads;
CREATE POLICY "Admins can manage threads" ON public.message_threads
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'case_manager', 'nurse'))
  );

-- 2. Add chat columns to messages
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS thread_id UUID REFERENCES public.message_threads(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS attachment_urls TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS message_type TEXT CHECK (message_type IN ('text', 'file', 'system')) DEFAULT 'text';

-- Enable Supabase Realtime on messages (must also be enabled in Supabase dashboard)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END $$;

-- 3. Supabase Storage bucket for chat attachments (run separately in storage tab if needed)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('chat-attachments', 'chat-attachments', false)
-- ON CONFLICT DO NOTHING;

-- ============================================
-- Phase 4.2 — Contract Management
-- ============================================

-- 4. Contracts table — SANAD's agreements with caregivers, charities, and insurers
CREATE TABLE IF NOT EXISTS public.contracts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  party_id UUID REFERENCES public.profiles(id) NOT NULL,
  party_type TEXT CHECK (party_type IN ('caregiver', 'charity', 'insurance_company')) NOT NULL,
  fee_percentage DECIMAL(5,2) NOT NULL DEFAULT 20.0,
  start_date DATE,
  end_date DATE,
  status TEXT CHECK (status IN ('active', 'expired', 'terminated')) DEFAULT 'active',
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

-- Party can view their own contract
DROP POLICY IF EXISTS "Parties can view their own contracts" ON public.contracts;
CREATE POLICY "Parties can view their own contracts" ON public.contracts
  FOR SELECT USING (auth.uid() = party_id);

-- Admins can manage all contracts
DROP POLICY IF EXISTS "Admins can manage all contracts" ON public.contracts;
CREATE POLICY "Admins can manage all contracts" ON public.contracts
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ============================================
-- Phase 4.3 — Per-Case Fee and Revenue Tracking
-- ============================================

-- 5. Case financials — one row per case
CREATE TABLE IF NOT EXISTS public.case_financials (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL UNIQUE,
  payer_type TEXT CHECK (payer_type IN ('self', 'insurance', 'charity')) NOT NULL DEFAULT 'self',
  payer_id UUID REFERENCES public.profiles(id),
  total_bill_amount DECIMAL(10,2),
  sanadee_fee_pct DECIMAL(5,2) NOT NULL DEFAULT 20.0,
  sanadee_earned DECIMAL(10,2),
  hco_earned DECIMAL(10,2),
  status TEXT CHECK (status IN ('pending', 'invoiced', 'paid')) DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.case_financials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage case financials" ON public.case_financials;
CREATE POLICY "Admins can manage case financials" ON public.case_financials
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

DROP POLICY IF EXISTS "Payers can view their own case financials" ON public.case_financials;
CREATE POLICY "Payers can view their own case financials" ON public.case_financials
  FOR SELECT USING (
    auth.uid() = payer_id OR
    EXISTS (
      SELECT 1 FROM public.cases c WHERE c.id = case_id AND c.user_id = auth.uid()
    )
  );

-- ============================================
-- Phase 4.4 — Follow-up Scheduling
-- ============================================

-- 6. Follow-ups table
CREATE TABLE IF NOT EXISTS public.follow_ups (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  type TEXT CHECK (type IN ('call', 'email', 'message')) NOT NULL DEFAULT 'email',
  status TEXT CHECK (status IN ('pending', 'done', 'cancelled')) DEFAULT 'pending',
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins and case managers can manage follow-ups" ON public.follow_ups;
CREATE POLICY "Admins and case managers can manage follow-ups" ON public.follow_ups
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'case_manager'))
  );

-- ============================================
-- Indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_message_threads_case_id ON public.message_threads(case_id);
CREATE INDEX IF NOT EXISTS idx_messages_thread_id ON public.messages(thread_id) WHERE thread_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contracts_party_id ON public.contracts(party_id);
CREATE INDEX IF NOT EXISTS idx_contracts_party_type ON public.contracts(party_type);
CREATE INDEX IF NOT EXISTS idx_case_financials_case_id ON public.case_financials(case_id);
CREATE INDEX IF NOT EXISTS idx_case_financials_payer_id ON public.case_financials(payer_id) WHERE payer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_follow_ups_case_id ON public.follow_ups(case_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_scheduled ON public.follow_ups(scheduled_at) WHERE status = 'pending';
