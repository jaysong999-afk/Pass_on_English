ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS interests_hobbies text;

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_interests_hobbies_length;

ALTER TABLE public.students
  ADD CONSTRAINT students_interests_hobbies_length
  CHECK (
    interests_hobbies IS NULL
    OR char_length(interests_hobbies) <= 300
  );

COMMENT ON COLUMN public.students.interests_hobbies IS
  'Student-provided current interests, preferred topics, and hobbies for lesson engagement.';
