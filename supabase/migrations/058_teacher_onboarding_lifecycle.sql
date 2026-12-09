-- Teacher onboarding recovery and atomic administrator review.
-- This migration is additive and preserves all existing teacher/application rows.

BEGIN;

ALTER TABLE public.teacher_applications
  ADD COLUMN IF NOT EXISTS applicant_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Existing completed profiles already share the Auth/profile/teacher UUID.
UPDATE public.teacher_applications application
SET applicant_user_id = application.teacher_id
WHERE application.applicant_user_id IS NULL
  AND application.teacher_id IS NOT NULL;

-- Recover step-1-only applications by their unique Auth email.
UPDATE public.teacher_applications application
SET applicant_user_id = auth_user.id
FROM auth.users auth_user
JOIN public.profiles profile ON profile.id = auth_user.id
WHERE application.applicant_user_id IS NULL
  AND lower(application.email) = lower(auth_user.email);

CREATE INDEX IF NOT EXISTS idx_teacher_applications_applicant_user
  ON public.teacher_applications (applicant_user_id, submitted_at DESC);

DROP POLICY IF EXISTS rls_teacher_applications_select ON public.teacher_applications;
CREATE POLICY rls_teacher_applications_select ON public.teacher_applications
  FOR SELECT USING (
    public.is_admin()
    OR applicant_user_id = auth.uid()
    OR teacher_id = auth.uid()
  );

CREATE OR REPLACE FUNCTION public.admin_review_teacher_application(
  p_application_id uuid,
  p_action text,
  p_admin_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_application public.teacher_applications%ROWTYPE;
  v_teacher public.teachers%ROWTYPE;
  v_log public.admin_review_logs%ROWTYPE;
  v_status public.teacher_application_status;
  v_teacher_status public.teacher_status;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_action NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'invalid_action' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_application
  FROM public.teacher_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_application.status <> 'pending' THEN
    RAISE EXCEPTION 'not_pending' USING ERRCODE = 'P0001';
  END IF;

  IF p_action = 'approve' THEN
    IF v_application.teacher_id IS NULL THEN
      RAISE EXCEPTION 'profile_incomplete' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_teacher
    FROM public.teachers
    WHERE id = v_application.teacher_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'teacher_not_found' USING ERRCODE = 'P0002';
    END IF;
    IF v_teacher.application_id IS DISTINCT FROM v_application.id THEN
      RAISE EXCEPTION 'application_link_mismatch' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.teachers
    SET status = 'active'
    WHERE id = v_teacher.id;

    UPDATE public.teacher_applications
    SET status = 'approved', reviewed_at = now(), reviewed_by = auth.uid()
    WHERE id = v_application.id
    RETURNING * INTO v_application;

    v_status := 'approved';
    v_teacher_status := 'active';
  ELSE
    IF v_application.teacher_id IS NOT NULL THEN
      UPDATE public.teachers
      SET status = 'terminated'
      WHERE id = v_application.teacher_id
      RETURNING * INTO v_teacher;
      v_teacher_status := 'terminated';
    END IF;

    UPDATE public.teacher_applications
    SET status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid()
    WHERE id = v_application.id
    RETURNING * INTO v_application;

    v_status := 'rejected';
  END IF;

  INSERT INTO public.admin_review_logs (
    category, action, target_id, target_label, detail, admin_name
  ) VALUES (
    'teacher_signup',
    CASE WHEN p_action = 'approve' THEN 'approved' ELSE 'rejected' END,
    v_application.id::text,
    v_application.full_name,
    CASE WHEN p_action = 'approve' THEN v_application.email ELSE NULL END,
    COALESCE(NULLIF(btrim(p_admin_name), ''), '관리자')
  )
  RETURNING * INTO v_log;

  RETURN jsonb_build_object(
    'application', jsonb_build_object(
      'id', v_application.id,
      'fullName', v_application.full_name,
      'dateOfBirth', v_application.date_of_birth,
      'phone', v_application.phone,
      'facebookMessengerId', v_application.facebook_messenger_id,
      'address', v_application.address,
      'email', v_application.email,
      'status', v_status,
      'submittedAt', v_application.submitted_at,
      'teacherId', v_application.teacher_id,
      'videoPlatforms', v_application.video_platforms
    ),
    'teacherId', v_application.teacher_id,
    'teacherStatus', v_teacher_status,
    'log', jsonb_build_object(
      'id', v_log.id,
      'category', v_log.category,
      'action', v_log.action,
      'targetId', v_log.target_id,
      'targetLabel', v_log.target_label,
      'detail', v_log.detail,
      'adminName', v_log.admin_name,
      'at', v_log.at
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_teacher_application(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_review_teacher_application(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_review_teacher_application(uuid, text, text) TO authenticated;

COMMIT;
