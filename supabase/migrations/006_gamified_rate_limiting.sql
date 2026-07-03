-- ============================================================================
-- CivicPulse — Gamified Rate Limiting Migration
-- Run this in the Supabase SQL Editor.
-- ============================================================================

-- 1. Add last_submission_at column to profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS last_submission_at TIMESTAMPTZ;

-- 2. Create RPC function to update last_submission_at securely
CREATE OR REPLACE FUNCTION public.update_last_submission(user_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET last_submission_at = now()
  WHERE id = user_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
