-- Secure student login credentials.
-- Keeps existing teacher auth and RLS policies unchanged.
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS login_pin_hash TEXT;

COMMENT ON COLUMN public.students.login_pin_hash IS
  'Server-generated scrypt hash of the 4-6 digit student PIN. Never store plaintext PIN.';

-- Existing rows need a PIN assigned by a teacher before they can log in.
