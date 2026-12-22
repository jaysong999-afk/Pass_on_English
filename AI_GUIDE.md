# PassOn English AI 작업 가이드 (SSOT)

> 이 문서는 AI와 개발자가 작업을 시작할 때 가장 먼저 확인해야 하는 프로젝트의 단일 진실 공급원(SSOT)이다.
> 다른 문서·대화·주석·과거 배포 기록이 이 문서와 충돌하면 이 문서를 우선한다. 충돌을 발견하면 추측하지 말고 사실을 재검증한 뒤 이 문서도 함께 갱신한다.

최종 검증일: 2026-12-23 (의존성 보안 패치 릴리스 `6f9b915` 운영 배포·HTTPS 검증 완료)
기준 브랜치: `main`
검증된 운영 기준 커밋: `6f9b915` (`chore: patch dependency vulnerabilities`)

## 1. 절대 혼동하면 안 되는 운영 정보

| 항목 | 현재 운영 기준 |
|---|---|
| 서비스명 | PassOn English |
| 운영 도메인 | `https://passonenglish.com` |
| 애플리케이션 서버 | **Tencent Cloud Lighthouse 싱가포르 리전** |
| 서버 공인 IPv4 | `43.134.7.175` |
| 서버 접속 계정 | `ubuntu` (SSH 공개키 인증) |
| 운영 Supabase | **싱가포르 리전 프로젝트** |
| 운영 Supabase project ref | `mvngtkoqjejvwygikvhi` |
| 운영 Supabase URL | `https://mvngtkoqjejvwygikvhi.supabase.co` |
| 폐기 대상 Supabase project ref | `yldtimpsgumheiahcwwi` |
| 운영 배포 방식 | Docker Compose (`app`, `cron`, `nginx`) |
| 서버 릴리스 경로 | `/opt/pass-on-english/releases/<git-short-sha>/deploy/tencent-lighthouse` |
| DB migration 최신 기준 | `059_student_interests_hobbies.sql` — 2026-12-22 싱가포르 운영 DB 단독 적용·컬럼/300자 제약/위반 데이터 0건 검증 완료 |
| 현재 운영 이미지 / 릴리스 | `pass-on-english:6f9b915` / `/opt/pass-on-english/releases/6f9b915` |
| 남은 검증 | 실제 기기의 재부팅 후 로그인 유지와 설치·권한 허용·양방향 Push 수신, 승인된 운영 수강 이관·환불의 실기기·실데이터 확인 필요 |

### 금지된 연결

- `yldtimpsgumheiahcwwi.supabase.co`는 구 프로젝트이며 삭제 대상이다.
- 코드, 로컬 환경변수, CI/CD, Tencent 서버 `.env.production`, 브라우저 빌드 산출물 어디에서도 구 프로젝트를 런타임 대상으로 사용하면 안 된다.
- “홍콩 배포”라는 과거 설명은 폐기됐다. 현재 애플리케이션과 Supabase 모두 싱가포르 리전을 사용한다.
- `deploy/tencent-lighthouse`라는 디렉터리명은 Tencent 제품명을 뜻할 뿐 리전을 뜻하지 않는다.

구 프로젝트 ref가 소스 또는 런타임 설정에서 발견되면 작업을 중단하고 영향 범위를 먼저 보고한다. 이 문서의 폐기 대상 기록은 안전장치이므로 예외다.

## 2. AI 작업 시작 절차

모든 AI 작업은 다음 순서를 따른다.

1. 이 `AI_GUIDE.md`를 처음부터 끝까지 읽는다.
2. 사용자 요청과 `git status --short`, 현재 브랜치, 최근 커밋을 확인한다.
3. 요청과 관련된 코드·migration·배포 문서를 읽어 현재 구현을 확인한다.
4. DB나 배포 작업 전 실제 대상 URL/project ref/서버 리전을 다시 확인한다.
5. 문서와 런타임이 다르면 문서를 맹신하지 말고 읽기 전용 확인으로 실제 상태를 확정한다.
6. 사용자 변경사항과 untracked 파일을 보존한다. 명시적 요청 없이 삭제·reset·덮어쓰기를 하지 않는다.

작업 시작용 확인 명령:

```powershell
Get-Content -LiteralPath .\AI_GUIDE.md -Raw
git status --short
git branch --show-current
git log -5 --oneline
rg -n "yldtimpsgumheiahcwwi" src scripts deploy supabase .github
```

마지막 검색은 결과가 없어야 정상이다. 문서 전체를 검색하면 이 가이드의 폐기 대상 기록이 검색되는 것은 정상이다.

## 3. 제품과 기술 구조

- Framework: Next.js 15 App Router, React 19, TypeScript
- UI: Tailwind CSS, Radix UI, Lucide
- i18n: `next-intl`
- Database/Auth/Realtime/Storage: Supabase
- 배포: Tencent Cloud Lighthouse 싱가포르, Docker Compose, Nginx, Let's Encrypt
- 운영 언어:
  - 공개·학생 페이지: 한국어, 중국어
  - 선생님 페이지: 영어
  - 관리자 페이지: 한국어
- 주요 포털:
  - 공개: `/ko`, `/zh-CN`
  - 학생: `/[locale]/student/*`
  - 선생님: `/teacher/*`
  - 관리자: `/admin/*`

상태 변경의 기본 흐름은 `Route Handler → 인증·역할·소유권 검증 → server-only repository → Supabase`다. 과거 in-memory store 또는 demo fallback에 새로운 운영 write 로직을 추가하지 않는다.

## 4. Supabase와 DB 불변조건

### 운영 대상

- 모든 운영용 `NEXT_PUBLIC_SUPABASE_URL`은 정확히 `https://mvngtkoqjejvwygikvhi.supabase.co`여야 한다.
- anon/publishable key와 service-role/secret key는 반드시 같은 프로젝트에서 발급된 값이어야 한다.
- 키 원문은 문서, Git, 채팅, 로그에 기록하지 않는다.

### Migration

- migration 디렉터리: `supabase/migrations/`
- 현재 운영 기준: 기존 `001`~`042` 적용 기준에 `043`을 2026-09-03, `044`를 2026-09-06, `045`~`048`을 2026-10-06, `049`~`052`를 2026-10-07, `053`~`056`을 2026-10-08, `057`을 2026-10-19, `058`을 2026-12-09 싱가포르 운영 DB에 각각 단독 적용. `024`는 운영 migration이 아니라 `supabase/seeds/`로 분리됐다.
- `039_repair_auth_refresh_token_sequence.sql`: 이전 후 refresh token PK/sequence 충돌 복구.
- `040_restore_auth_profile_provisioning.sql`: `auth.users` → `public.profiles` 트리거 복구와 누락 프로필 backfill.
- `041_targeted_chat_inbox.sql`: 사용자 범위 채팅 inbox/thread 집계, 채팅 인덱스와 enrollment/admin 대화방 lifecycle trigger.
- `042_harden_chat_rpc_privileges.sql`: Supabase가 신규 함수에 부여한 직접 `anon` 실행 권한을 제거하고 채팅 RPC를 인증 사용자와 service role로 제한한다.
- 이미 적용된 migration 파일을 임의로 재작성하지 않는다. 후속 변경은 새 번호 migration으로 추가한다.
- `043_chat_push_presence.sql`은 2026-09-03 운영 적용 완료. 채팅방 접속 lease와 저장된 메시지 기반 수신자 RPC를 추가한다. RLS·인덱스·역할별 권한·함수 소유자 등 12개 검사와 service-role 읽기 전용 함수 실행을 통과했다. 연계 앱 코드도 `35bb954`로 배포 완료했다.
- `044_atomic_enrollment_transfer.sql`은 2026-09-06 운영 적용 완료. Availability·일정·계약·동시성 검증을 단일 RPC 트랜잭션으로 묶고, 수업 담당자 중복을 막는 DB trigger를 추가했다. `admin_transfer_enrollments`·`admin_transfer_batch` 존재, authenticated 실행 권한, anon 실행 거부, trigger 설치를 읽기 전용으로 확인했다. 앱 코드는 `dc7a084` 릴리스로 배포 완료했다.
- `045_chat_delivery_consistency.sql`~`048_atomic_enrollment_refunds.sql`은 2026-10-06 운영 DB에 순서대로 단독 적용했다. 채팅 읽음 cursor·관리자 direct RPC, 강사 계좌 컬럼 제거, 환불 FAQ, 관리자 환불 원자 처리 객체를 확인했다. 환불 테이블 RLS와 authenticated/anon RPC 권한, 민감 컬럼 제거, 기존 확정 수강의 환불 기준 회차 backfill 누락 0건을 읽기 전용으로 검증했다.
- `049_student_announcements.sql`과 `050_harden_student_announcement_privileges.sql`은 2026-10-07 운영 DB에 순서대로 단독 적용했다. 학생 포털 공지 테이블·기간/우선순위 인덱스·감사 trigger·관리자/학생 RLS 정책을 확인했고 Realtime publication에는 추가하지 않았다. 후속 migration 050으로 `authenticated`의 기본 DELETE 권한을 제거하고 SELECT·INSERT·UPDATE만 허용했으며, `anon` 접근 거부와 service role 권한을 읽기 전용으로 검증했다. 연계 앱은 `5618074`로 운영 배포했다.
- `051_teacher_compensation_governance.sql`은 2026-10-07 운영 DB에 단독 트랜잭션으로 적용했다. 강사 근속일·월 출석·고정 분기 보너스 필드, 연간 보상 심사·시급 변경 이력·노쇼 패널티 원장, 관리자 원자 처리 RPC 8개를 추가했다. 신규 컬럼 11개, RLS 테이블 3개, 정책 5개, 인덱스 6개와 근속일 backfill 누락 0건을 확인했고, `anon`의 신규 함수 실행·테이블 조회 및 `authenticated`의 직접 DELETE가 차단됨을 검증했다. 연계 앱은 `5618074`로 운영 배포했다.
- `052_paginated_chat_history.sql`은 2026-10-07 운영 DB에 단독 트랜잭션으로 적용했다. 일반 채팅과 관리자 1:1 채팅의 최신 50건 keyset 조회 RPC 2개와 `(thread/room, created_at DESC, id DESC)` 복합 인덱스 2개를 추가했다. 두 함수가 `SECURITY DEFINER`, `STABLE`, `postgres` 소유이고 `anon` 실행은 차단되며 `authenticated`·`service_role`만 실행 가능한 상태를 확인했다. 연계 앱은 `5618074`로 운영 배포했다.
- `053_enrollment_reschedule_policy.sql`은 2026-10-08 운영 DB에 단독 트랜잭션으로 적용했다. 수강별 변경 한도·2시간 마감·자동 만료·강사 2회차 보너스 제외를 DB 원자 처리로 전환했으며, 컬럼 5개·이벤트 원장/RLS·인덱스 5개·한도 trigger·함수 5개와 역할별 권한을 검증했다.
- `054_legacy_reschedule_rpc_compatibility.sql`은 2026-10-08 운영 DB에 적용했다. 앱 `5618074`의 5인자 요청 생성 호출을 유지하되 클라이언트 월 값은 무시하고 053의 4인자 정책 RPC에 위임한다. 두 함수 모두 `SECURITY DEFINER`, `postgres` 소유이며 `anon` 실행은 차단되고 `authenticated`·`service_role`만 실행 가능함을 확인했다. 연계 앱은 `4c043e1`로 운영 배포했다.
- `055_repair_enrollment_session_counters.sql`은 2026-10-08 운영 DB에 단독 적용했다. 완료 수업 trigger를 `SECURITY DEFINER`로 보강하고 실제 완료 수업 기준 카운터를 안전하게 backfill했으며, 활성·결제 완료 수강의 잔여수업 부족을 미해결 일정 아래로 내리지 않도록 정합성을 복구했다. 수강 단위 lessons 인덱스와 학생 범위 채팅 inbox RPC를 추가했고, 양의 완료 카운터 누락·잔여 부족 행은 0건으로 확인했다. 연계 앱은 `662886c`로 운영 배포했다.
- `056_close_expired_enrollment_chats.sql`은 2026-10-08 싱가포르 운영 DB에 단독 트랜잭션으로 적용했다. 적용 전 채팅방 10개·학생/강사 조합 8개·중복 조합 2개를 확인했고, 적용 후 채팅방 8개·조합 8개·중복 0개·별칭 2개·메시지 21개를 확인했다. 학생·강사 쌍별 UNIQUE, 기존 중복 방 병합, 수강 lifecycle trigger, 재수강 재개, 최종 수강 종료 차단, 과거 링크 resolver와 역할별 RPC 권한을 검증했다. 연계 앱은 `2bfa6a6`으로 운영 배포했다.
- `057_admin_security_audit.sql`은 2026-10-19 싱가포르 운영 DB에 단독 트랜잭션으로 적용했다. `admin_security_events`와 보조 인덱스 2개, RLS와 관리자 SELECT 정책을 확인했다. `anon`은 실제 REST 조회가 `401/42501`로 거부되고, `authenticated`는 SELECT만 허용되며 관리자 컨텍스트만 행을 조회했다. `service_role` 실제 INSERT도 확인했으며 검증용 임시 행은 즉시 제거했다. 연계 관리자 보안 앱은 `ee6ad29`부터 운영 배포됐다.
- `058_teacher_onboarding_lifecycle.sql`은 2026-12-09 싱가포르 운영 DB에 명시적 단독 트랜잭션으로 적용했다. 신청자 Auth/profile UUID 컬럼·복합 인덱스·본인 조회 RLS와 관리자 원자 승인/거절 RPC를 추가했다. 신청 7건 전부 신청자 UUID로 백필되고 매칭 가능한 누락은 0건이며 기존 신청 7건·대기 2건·강사 6명·대기 강사 1명·관리자 2명은 보존됐다. RPC는 `SECURITY DEFINER`, `postgres` 소유, `search_path=pg_catalog`이고 `PUBLIC`·`anon` 실행은 차단되며 `authenticated`만 호출 가능하고 함수 내부에서 관리자 역할을 재검증한다.
- `059_student_interests_hobbies.sql`은 2026-12-22 싱가포르 운영 DB에 공식 CLI `db query`로 SQL 파일 하나만 적용했다. `students.interests_hobbies` 텍스트 컬럼과 300자 길이 제약을 추가했으며 기존 데이터는 변경하지 않았다. 적용 후 컬럼·제약 정의, 300자 초과 행 0건을 읽기 전용으로 확인했다.
- 같은 날 운영 DB에 `supabase_migrations.schema_migrations`가 없음을 확인했다. 043은 Management API를 통한 해당 SQL 파일 단독 트랜잭션 실행으로 적용했고, CLI 이력을 임의로 생성하거나 과거 이력을 복구하지 않았다. `db push`/전체 migration 재적용 금지: 실제 객체와 과거 적용 기록을 대조한 이력 정합화가 먼저 필요하다.
- 로컬 `supabase/.temp`의 구 프로젝트 연결을 발견하여 실행을 중단한 후, 공식 CLI `link`로 싱가포르 project ref 및 pooler를 재설정·확인했다. 향후 CLI 실행 전 숨김/ignored 파일의 project-ref도 반드시 확인한다.
- 운영 DB 적용 전 대상 project ref를 출력 가능한 비밀이 아닌 URL/ref 수준에서 확인하고, 데이터 보존형 SQL인지 검토한다.

### 회원가입 불변조건

- `auth.users` 생성 시 `on_auth_user_created` 트리거가 `public.profiles`를 만들어야 한다.
- 학생 회원가입은 같은 사용자 ID의 `profiles(role=student)`와 `students.account_holder_id` 관계를 유지해야 한다.
- 선생님 회원가입은 `profiles(role=teacher)`와 신청 정보의 사용자 ID 관계를 유지해야 한다.
- 애플리케이션은 프로필 UPDATE 0건을 성공으로 간주하면 안 된다. `src/lib/auth/profile-provisioning.ts`의 자동 복구 경계를 유지한다.
- 기존 계정의 역할을 자동으로 덮어쓰지 않는다. 역할 불일치는 오류로 중단한다.

## 5. 환경변수와 비밀 관리

로컬은 `.env.local`, Tencent 운영 서버는 릴리스 디렉터리의 `deploy/tencent-lighthouse/.env.production`을 사용한다.

2026-09-03 VAPID 최초 등록: 당시 실행 중인 `pass-on-english:24b2111`의 실제 Compose 경로를 확인한 뒤,
해당 릴리스 `.env.production`에 로컬 공개키·비밀키 두 항목만 등록했다. 키 쌍 정상 및 로컬/서버 파일 일치 확인.
기존 `VAPID_SUBJECT`와 Supabase 설정은 보존했고 원본은 동일 디렉터리의 `.env.production.pre-vapid-*`로 백업했다(두 파일 모두 600).
이후 사용자 승인으로 `35bb954` 새 릴리스에 환경파일을 복사하고 이미지 태그만 바꿔 새 이미지를 빌드·배포했다.
현재 환경파일은 `/opt/pass-on-english/releases/250078e/deploy/tencent-lighthouse/.env.production`이다.
실행 컨테이너 키와 환경파일 일치, 키 쌍 정상, 실제 HTTPS 브라우저 코드의 공개키 포함 및 비밀키 비노출을 확인했다.

2026-10-19 관리자 보안 비밀값 등록: 기존 운영 환경파일을 `.env.production.bak-admin-security-20261019T125717Z`로 백업하고 `ADMIN_SECURITY_EVENT_HMAC_KEY`, `ADMIN_MFA_SESSION_SECRET`, `ADMIN_MFA_MAX_AGE_DAYS=7`을 등록했다. 두 파일은 소유자 전용 `600` 권한이며 원문은 출력·문서화하지 않았다. 준비 기간에는 `ADMIN_MFA_MODE=optional`을 사용했고, 두 관리자 모두 TOTP 등록·재로그인을 마친 뒤 2026-10-21 `required`로 전환했다.

2026-12-18 계정 복구 메일 설정: Resend에서 `auth.passonenglish.com` 발송 도메인의 DNS 검증을 완료하고 도메인 제한 Sending API key를 Supabase Auth Custom SMTP에 등록했다. 발신자는 `PassOn English <no-reply@auth.passonenglish.com>`, SMTP는 Resend의 TLS 포트 465를 사용한다. Supabase Auth Site URL은 `https://passonenglish.com`, 허용 Redirect URL은 `https://passonenglish.com/auth/callback`으로 정정했다. API key 원문은 Git·문서·로컬 환경파일에 저장하지 않는다. 학생·강사 비밀번호 복구 앱은 운영 이미지 `b3a6e88`부터 활성화됐다.

필수 운영 변수:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL=https://passonenglish.com`
- cron 및 Web Push 관련 secret/VAPID 변수

규칙:

- `.env*`, DB 비밀번호, private key, service-role key를 커밋하거나 출력하지 않는다.
- `NEXT_PUBLIC_*` 값은 Docker build 시 번들에 포함되므로 변경 후 반드시 이미지를 다시 빌드한다.
- 로컬 `.env.local`을 검토 없이 운영 서버로 복사하지 않는다.
- 환경변수 수정 전후에는 Supabase URL이 신규 싱가포르 프로젝트인지 확인하되 키값은 표시하지 않는다.

## 6. 배포 SSOT

운영 서버는 Tencent Cloud Lighthouse **싱가포르 리전**의 `43.134.7.175`다. 현재 배포 패키지는 `deploy/tencent-lighthouse/`이며 서비스는 다음과 같다.

- `app`: Next.js standalone 서버, 외부에 3000 포트를 공개하지 않음
- `cron`: 내부 보호 API를 주기적으로 호출
- `nginx`: 80/443 공개, HTTPS 종료와 reverse proxy

안전한 배포 원칙:

1. 사용자가 배포를 요청했는지 확인한다. “코드만 수정”, “배포하지 말라”는 요청이 있으면 절대 배포하지 않는다.
2. 테스트와 production build를 먼저 통과시킨다.
3. 커밋 SHA별 새 릴리스 디렉터리와 이미지 태그를 사용한다.
4. 기존 릴리스와 이미지는 검증이 끝날 때까지 rollback 용도로 유지한다.
5. `.env.production`의 Supabase URL을 신규 싱가포르 프로젝트로 확인한다.
6. `app` healthcheck 통과 후 `cron`, `nginx`를 올린다.
7. 운영 smoke test와 로그 확인 후 완료로 보고한다.

필수 배포 후 확인:

```text
https://passonenglish.com/ko             → 200
https://passonenglish.com/zh-CN          → 200
https://passonenglish.com/ko/signup      → 200
https://passonenglish.com/api/health     → 200
```

추가 확인:

- 실행 이미지 태그가 배포 커밋 SHA와 일치하는가
- `app` 컨테이너가 healthy인가
- 컨테이너의 `NEXT_PUBLIC_SUPABASE_URL`이 `mvngtkoqjejvwygikvhi`인가
- app/nginx/cron 최근 로그에 반복 5xx·timeout이 없는가
- 로그인, 회원가입, 학생·선생님·관리자 권한 경계가 유지되는가

2026-09-03 배포 검증:

- `35bb954` 커밋·origin/main 푸시 후 커밋 아카이브만 배포. 로컬 환경파일/미추적 첨부파일 제외.
- 실제 서버 RAM은 2GB다. 별도 BuildKit 컨테이너에 CPU 1코어·메모리 1200MB·메모리+스왑 2GB 제한을 걸어 빌드했고 완료 후 빌더를 정지했다.
- app healthy 확인 후 cron·nginx 전환. nginx 설정 검사 통과. 공개 ko/zh-CN·회원가입·로그인·health 200, manifest/SW/192·512 아이콘 검증 통과.
- 운영 도메인에서 기존 테스트 계정의 API 기본 거부 10개·선생님 프로필 권한 9개 통과. 신규 presence/구독 API의 익명 POST 401.
- 배포 후 확인 구간에서 app·cron·nginx 오류 및 nginx 5xx 0건. 두 cron 작업 각 2회 이상 완료.
- 이전 `24b2111` 릴리스와 이미지는 보존. 이전 환경파일 태그가 실제 실행 이미지와 다르므로 롤백은 반드시 `APP_IMAGE_TAG=24b2111`을 명시한다. 별도 클라우드 스냅샷은 이번 작업에서 생성하지 않았다.
- `npm audit --omit=dev`: high 4 / moderate 1. 기존 의존성의 호환성 검토·보안 업데이트는 별도 후속 작업이며 이번 배포에서 임의 업그레이드하지 않았다. 상세는 `docs/pwa-push.md` 참고.

2026-09-05 배포 검증:

- `339be2e` 커밋 아카이브를 `/opt/pass-on-english/releases/339be2e`에 배포하고 app·cron을 `pass-on-english:339be2e`로 전환했다.
- CPU 1코어·메모리 1200MB·메모리+스왑 2GB 제한 BuildKit으로 빌드했다. 격리 컨테이너의 health와 manifest를 먼저 확인한 뒤 전환했고 nginx 설정 검사를 통과했다.
- 운영 HTTPS에서 학생·선생님 로그인 쿠키의 30일 수명, PWA 재실행 역할별 자동 연결, 만료 access token 갱신 쿠키 전달을 종단간 검증했다.
- 공개 ko/zh-CN·회원가입·health 200, API 기본 거부 10개·선생님 프로필 권한 9개 통과. 확인 구간의 app·cron 오류와 nginx 5xx는 0건이었다.
- 이전 `35bb954` 릴리스와 이미지는 즉시 롤백용으로 보존했다. 별도 클라우드 스냅샷은 생성하지 않았다.

2026-09-05 Push 클릭 라우팅 수정 배포 검증:

- `073cb07` 커밋 아카이브를 `/opt/pass-on-english/releases/073cb07`에 배포하고 app·cron을 `pass-on-english:073cb07`로 전환했다.
- Service Worker가 기존 창의 `navigate()` 미지원·실패 시 `openWindow()`로 재시도하고, 잘못된 URL·보조 클릭 추적 실패가 앱 열기를 중단하지 않도록 보강했다.
- 관리자 직접 메시지와 Broadcast 학생 대상 Push에도 명시적 지원 채팅 URL을 넣었으며, 학생 URL은 기존 locale cookie redirect를 사용해 추가 Supabase 조회를 만들지 않았다. 관리자 직접 메시지는 기존 request DB client를 재사용한다.
- 운영 HTTPS에서 최신 `sw.js`·manifest·health를 확인했고, 학생·선생님 PWA 세션과 API 기본 거부 10개·선생님 프로필 권한 9개를 재검증했다.
- 배포 후 app·cron 오류와 nginx 5xx는 0건이었다. 이전 `339be2e` 릴리스와 이미지는 즉시 롤백용으로 보존했다.

2026-09-05 모바일 PWA 설치 UX 배포 검증:

- `6187a80ac01c3ba3a6abf09f04cf6e0e67f8c223` 커밋 아카이브를 `/opt/pass-on-english/releases/6187a80`에 배포하고 app·cron을 `pass-on-english:6187a80`로 전환했다. `762a2c4`의 모바일 전용 PWA·Push UI 변경을 포함한다.
- 2GB 호스트의 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 빌드했다. `npm run build`가 타입 검사와 정적 페이지 84개 생성을 포함해 통과했고 이미지 ID는 `sha256:1a01ac9b4d94c10f238dd23137f843be047618084549bba5e95bbb3b819387aa`다.
- 기존 운영 `.env.production`을 서버 내부에서 복사하고 `APP_IMAGE_TAG`만 `6187a80`으로 변경했다. Supabase 싱가포르 URL과 VAPID 필수 항목은 값 노출 없이 재확인했다.
- app·cron·nginx가 모두 healthy/실행 중이며, 최근 cron 응답의 `failed` 집계는 0이고 앱·Nginx HTTP 오류 집계는 0이었다. 이전 `073cb07` 릴리스와 이미지는 롤백용으로 보존했다.
- 운영 HTTPS에서 `/ko`, `/zh-CN`, `/ko/signup`, `/teacher`, `/admin`, `/api/health`, `/manifest.json`, `/sw.js`, 192·512 아이콘이 모두 HTTP 200이었다. manifest의 standalone·scope와 Service Worker의 notification click fallback을 확인했다.
- PC 설치·Push UI 숨김과 모바일/태블릿 노출은 자동 테스트와 코드 기준으로 검증했으며, 실제 기기의 설치·권한 허용·재부팅 후 로그인 유지·양방향 Push 수신은 별도 실기기 확인이 남아 있다.

2026-09-06 migration 044 및 수강 일괄 이관 배포 검증:

- `dc7a084c0cdf445ad9da02865a4ec7a998a77767` 커밋 아카이브를 `/opt/pass-on-english/releases/dc7a084`에 배포하고 app·cron을 `pass-on-english:dc7a084`로 전환했다.
- migration `044_atomic_enrollment_transfer.sql`은 싱가포르 운영 DB에 단독 적용했다. `admin_transfer_enrollments`·`admin_transfer_batch` 존재, authenticated 실행 권한, anon 실행 거부, `guard_lesson_teacher_overlap` trigger를 읽기 전용으로 확인했다.
- 2GB 호스트의 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 빌드했다. 타입 검사와 84개 정적 페이지 생성을 포함한 production build가 통과했고 이미지 ID는 `sha256:d9bbee378b461064c76def7e608c8415e62ad73361e8b69a692fda4b4afc8d81`이다.
- app·cron·nginx가 모두 healthy/실행 중이며, 컨테이너의 Supabase URL이 싱가포르 프로젝트임을 재확인했다. 최근 app 오류·nginx 5xx·cron 비정상 집계는 0이다. 이전 `6187a80` 이미지와 릴리스는 롤백용으로 보존했다.
- 운영 HTTPS에서 `/ko`, `/zh-CN`, `/ko/signup`, `/teacher`, `/admin`, `/api/health`, `/manifest.json`, `/sw.js`, 192·512 아이콘이 모두 HTTP 200이었다. manifest의 `start_url=/?source=pwa`, `scope=/`, `display=standalone`, Service Worker의 `notificationclick`·`openWindow`를 확인했고 새 일괄 이관 API의 익명 요청은 401로 거부됐다.
- 실제 수강 데이터 이관은 실행하지 않았다. 승인된 대상의 운영 화면 미리보기 및 실데이터 실행은 별도 운영 절차로 남아 있다.

2026-10-06 migration 045~048 및 누적 포털 개선 배포 검증:

- migration `045`~`048`을 싱가포르 운영 DB에 순서대로 단독 적용하고 채팅 read cursor/RPC, 강사 계좌 컬럼 제거, 환불 FAQ, 환불 원자 처리 테이블·RLS·권한을 확인했다. 기존 확정 수강의 환불 기준 회차 backfill 누락은 0건이었다.
- 커밋 `33fc09e`를 `origin/main`에 푸시하고 아카이브를 `/opt/pass-on-english/releases/33fc09e`에 배포했다. 이미지 `pass-on-english:33fc09e` ID는 `sha256:f535e291ccf460f5430680e05e813a8800450b615c4c3f8751604fdd9b86d06b`다.
- 2GB 호스트에서 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 production build와 정적 페이지 84개 생성을 통과했다. 빌드 중 기존 앱이 메모리 압박으로 1회 자동 재시작했으나 즉시 healthy로 복구됐고, 전환 전 빌더와 후보 컨테이너를 중지해 메모리를 회수했다.
- 후보 이미지를 `127.0.0.1:3300`에서 격리 검증한 후 app health를 먼저 확인하고 cron·nginx를 전환했다. app은 `33fc09e`, healthy, restart 0이며 Supabase URL은 싱가포르 프로젝트다. Nginx 설정 검사를 통과했고 cron 두 작업은 4회 연속 `failed: 0`, 배포 후 nginx 5xx는 0건이었다.
- 외부 HTTPS에서 `/ko`, `/zh-CN`, `/ko/signup`, `/teacher`, `/admin`, `/api/health`, manifest, Service Worker, WeChat Pay·Alipay QR 자산이 모두 200이었다. 환불·관리자 메시지·채팅·Push 구독 API의 익명 요청은 401로 거부됐고, 새 한·중 랜딩 문구와 PWA notification click 경로를 확인했다.
- 이전 `dc7a084` 이미지와 릴리스는 롤백용으로 보존했다. 실제 환불 확정은 실행하지 않았으며 승인된 테스트 수강에서 미리보기 후 별도 운영 확인이 필요하다.
- `npm audit --omit=dev`는 moderate 1 / high 4 / critical 1을 보고했다. 배포 기능과 분리해 호환성 검토 후 의존성을 갱신해야 하며 이번 릴리스에서 `--force` 업데이트는 하지 않았다.

2026-10-07 migration 049~050 학생 포털 공지 기반 적용 검증:

- 적용 전 로컬 환경 URL과 CLI project ref가 모두 싱가포르 운영 프로젝트 `mvngtkoqjejvwygikvhi`인지 확인하고, migration 이력 테이블이 없는 운영 특성에 따라 `db push` 없이 두 SQL 파일만 번호 순서대로 실행했다.
- 공지 테이블의 RLS 활성화, 관리자 작성·조회·수정 정책, 학생의 게시 기간 내 공지 조회 정책, 감사 trigger, 조회 인덱스 2개를 확인했다. 공지는 저빈도 갱신 데이터이므로 Supabase Realtime publication에는 추가하지 않았다.
- 049 적용 직후 발견한 PostgreSQL 기본 권한의 `authenticated` DELETE 허용은 기존 파일을 고치지 않고 050 후속 migration으로 제거했다. 최종 상태는 `anon` 무권한, `authenticated` SELECT·INSERT·UPDATE만 허용, service role 관리 권한 유지다.
- 앱 코드와 의존성 보강은 로컬 production build·경계 테스트를 통과했고 후속 누적 릴리스 `5618074`로 운영 배포했다.

2026-10-07 migration 051 강사 보상 관리 기반 적용 검증:

- 로컬 환경 URL과 CLI 연결 ref가 싱가포르 운영 프로젝트 `mvngtkoqjejvwygikvhi`로 일치하고 폐기 프로젝트 참조가 없음을 확인한 뒤, migration 이력 테이블을 만들거나 `db push`를 사용하지 않고 051 SQL 파일만 단독 트랜잭션으로 실행했다.
- 신규 함수 8개, 컬럼 11개, RLS 테이블 3개, 정책 5개, 인덱스 6개와 강사 근속 시작일 backfill 누락 0건을 확인했다. `anon`은 신규 함수 실행·테이블 조회가 불가능하고, `authenticated`는 RPC 실행만 허용되며 신규 원장 테이블을 직접 삭제할 수 없다.
- 강사 급여 평가·인상·노쇼 패널티 앱 코드는 로컬 타입 검사·정책 테스트·트랜잭션 테스트를 통과했다. 후속 누적 릴리스에서 학생 공지 UI의 lint 오류도 수정해 전체 production build를 통과했고 `5618074`로 운영 배포했다.

2026-10-07 migration 052 채팅 기록 페이지 조회 기반 적용 검증:

- 싱가포르 운영 프로젝트 `mvngtkoqjejvwygikvhi`의 SQL Editor에서 migration 이력 테이블을 만들거나 `db push`를 사용하지 않고 052 SQL 파일만 단독 트랜잭션으로 실행했다.
- `get_chat_thread_messages_page`, `get_admin_direct_thread_messages_page`와 복합 인덱스 2개가 생성됐음을 확인했다. 두 함수 모두 `SECURITY DEFINER`, `STABLE`, `postgres` 소유이며 `anon_execute=false`, `authenticated_execute=true`, `service_role_execute=true`다.
- migration은 데이터 행을 변경하지 않는 추가형 변경이다. 페이지 조회를 사용하는 연계 앱은 `5618074`로 운영 배포했다.

2026-10-07 migration 049~052 연계 앱 누적 배포 검증:

- 학생 공지 `9c0ad4c`, 강사 보상 `075ba4b`, 채팅 UX·페이지 조회 `cf7aae9`, 깨끗한 Docker 설치 보강 `5618074`를 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/5618074`를 배포했다.
- 최초 `cf7aae9` 이미지 빌드는 소스 컴파일 전에 npm 10이 감지한 `@swc/helpers` 잠금 불일치로 중단했고 운영 전환은 하지 않았다. `5618074`에서 SWC peer용 `0.5.23`과 Next 고정용 중첩 `0.5.15`를 명시한 뒤 깨끗한 `npm ci`, lint·타입 검사, 정적 페이지 86개 생성을 통과했다.
- CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 이미지 `pass-on-english:5618074`(`sha256:57e0aebb92881f280ab31ad3c4268814473207628906eeaaac61a154a62bd002`)를 생성했다. 격리 후보에서 싱가포르 Supabase URL, 포털·PWA 자산 200, 공지·급여·채팅 API 익명 요청 401을 확인한 뒤 app→cron→nginx 순서로 전환했다.
- 운영 app은 healthy·재시작 0이며 배포 후 앱 오류 패턴과 nginx 5xx는 0건이다. cron의 예약 발송·결제 대기 만료 작업은 모두 성공했고 `failed: 0`을 확인했다. 외부 `/ko`, `/zh-CN`, `/ko/signup`, `/teacher`, `/admin`, `/api/health`, manifest, Service Worker와 manifest 아이콘은 모두 200이다.
- 이전 `33fc09e` 이미지와 릴리스는 즉시 롤백용으로 보존했다.

2026-10-08 migration 053~054 및 트래픽 최적화 연계 앱 배포 검증:

- 커밋 `4c043e1`을 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/4c043e1`에 아카이브해 배포했다. 기존 `.env.production`은 서버 내부에서 복사했으며 공개 Supabase URL은 싱가포르 프로젝트와 일치함을 확인했다.
- 제한형 BuildKit에서 `pass-on-english:4c043e1` 이미지를 빌드하고 app health를 먼저 확인한 뒤 cron·nginx를 순서대로 전환했다. app·cron·nginx 모두 실행 중이며 app은 healthy, nginx 설정 검사도 통과했다.
- 새 앱 런타임에서 VAPID 공개·비밀키가 존재하고 키 쌍이 일치함을 값 노출 없이 확인했다. 운영 HTTPS의 `/ko`, `/zh-CN`, `/ko/signup`, `/api/health`, `/manifest.json`, `/sw.js`는 모두 200이고 주요 보호 API 익명 요청은 401이다.
- 수강변경 정책 053과 기존 앱 호환 054가 운영 DB에 이미 적용된 상태에서 연계 UI·DB 권위 정책·재수강 대기 일괄 조회 최적화를 함께 활성화했다. 이전 `5618074` 이미지와 릴리스는 롤백용으로 보존했다.

2026-10-08 migration 055 학생 잔여수업 정합성 및 범위 조회 최적화 배포 검증:

- migration `055_repair_enrollment_session_counters.sql`을 싱가포르 운영 DB에 단독 적용하고 완료 trigger의 `SECURITY DEFINER`, 복합 인덱스, 학생 범위 채팅 RPC, 역할별 실행 권한을 읽기 전용으로 확인했다. 양의 완료 카운터 누락과 잔여수업 부족 행은 모두 0건이었다.
- 커밋 `662886c`를 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/662886c`에 아카이브해 배포했다. 운영 이미지 `pass-on-english:662886c`의 ID는 `sha256:b0a4e6a2040d1676bf19a7f58a0e600ef2e2b5320161e2df27c84492957ef97f`이다.
- 2GB 호스트에서 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 빌드했으며, production build·타입 검사와 정적 페이지 86개 생성을 통과했다. app health 통과 후 cron·nginx를 순서대로 전환했다.
- 운영 app·cron·nginx가 정상 실행 중이고 app은 healthy다. 서버 내부 및 외부 HTTPS에서 `/ko`, `/zh-CN`, `/ko/signup`, `/api/health`, `/manifest.json`, `/sw.js`가 모두 200이며 최근 app 오류·nginx 5xx는 확인되지 않았다. cron 예약 발송 작업도 `failed: 0`으로 확인했다.
- 이전 `4c043e1` 릴리스와 이미지는 롤백용으로 보존했다. Supabase URL은 싱가포르 프로젝트와 일치하며 기존 운영 환경변수와 비밀값은 변경·노출하지 않았다.

2026-10-19 migration 057 및 관리자 보안 앱 배포 검증:

- migration `057_admin_security_audit.sql`은 싱가포르 운영 DB에 단독 적용하고 테이블·인덱스 2개·RLS·관리자 SELECT 정책과 역할별 실제 권한을 확인했다. `anon`은 거부되고 `authenticated`는 관리자 RLS를 통과한 SELECT만 가능하며 `service_role`은 감사 이벤트를 기록할 수 있다.
- 커밋 `ee6ad29`를 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/ee6ad29`에 배포했다. 운영 이미지 `pass-on-english:ee6ad29`의 ID는 `sha256:7f78c59f1e5fbee37e00d6ef01e9707e9142cb44d9c6c8be3ed2f5fb002187c9`다.
- CPU·메모리 제한 BuildKit에서 production build·타입 검사와 정적 페이지 89개 생성을 통과했다. 격리 후보 컨테이너에서 보안 환경값 주입, 주요 화면, 관리자 보호 API 익명 401, 보안 헤더와 오류 로그 0건을 확인한 뒤 app→cron→nginx 순서로 전환했다.
- 운영 app은 healthy·재시작 0이며 `/ko`, `/zh-CN`, `/ko/signup`, `/admin/login`, `/api/health`, `/manifest.json`, `/sw.js`가 HTTPS 200이다. `/admin/security` 익명 접근은 관리자 로그인으로 리다이렉트되고 보안 상태 API는 401이다. cron 두 작업은 연속 `failed: 0`, 최근 app·cron 오류와 nginx 5xx는 0건이다.
- 이전 `2bfa6a6` 이미지와 릴리스는 즉시 롤백용으로 보존했다. 중지된 과거 BuildKit 빌더 4개만 제거해 디스크 사용률을 94%에서 배포 후 68%로 낮췄으며 앱 이미지·운영 데이터는 삭제하지 않았다.

2026-10-20 관리자 MFA 비밀번호 변경 수정 배포 검증:

- 운영 로그에서 관리자 비밀번호 변경 실패의 실제 Supabase Auth 코드가 `insufficient_aal`임을 확인했다. 기존 API가 현재 비밀번호 확인을 위해 `signInWithPassword`를 다시 호출하면서 AAL2 세션을 AAL1로 낮춘 뒤 비밀번호 갱신을 시도한 것이 원인이었다.
- 커밋 `8725c94`에서 중복 재로그인을 제거하고 현재 AAL2 세션의 `updateUser` 요청에 `current_password`를 함께 전달했다. `insufficient_aal`, 현재 비밀번호 오류, 재인증, 세션 만료, 요청 제한을 안전한 앱 오류 코드로 구분하고 변경 성공 후 다른 세션 종료는 유지했다. Auth 호출도 1회 줄었다.
- 로컬 TypeScript 검사, 관리자 보안 경계 17개, TOTP QR 4개와 production build를 통과했다. 서버에서는 CPU·메모리 제한 BuildKit으로 정적 페이지 89개를 포함한 이미지를 생성했고 이미지 `pass-on-english:8725c94` ID는 `sha256:59995954214dc8be2efda1f361deaf05b4be7b321e9b75604a8220d6796440b0`이다.
- 격리 후보에서 `/ko`, `/zh-CN`, `/ko/signup`, `/admin/login`, `/api/health` 200, 비밀번호 변경 API 익명 401, 싱가포르 Supabase URL과 오류 로그 0건을 확인한 뒤 app→cron→nginx 순서로 전환했다. 운영 app은 healthy·재시작 0이고 cron 두 작업은 두 주기 연속 `failed: 0`, 최근 Nginx 5xx는 0건이다.
- DB 스키마와 Supabase 설정은 변경하지 않았다. 이전 `2ee8760` 릴리스와 이미지는 즉시 롤백용으로 보존했으며, 두 번째 관리자의 실제 AAL2 비밀번호 변경과 재로그인은 사용자가 최종 확인한다.

2026-10-21 관리자 MFA 의무화 검증:

- 사용자가 두 관리자 계정의 개별 TOTP 등록과 로그아웃 후 AAL2 재로그인을 모두 확인한 뒤 운영 릴리스 `8725c94`의 `ADMIN_MFA_MODE`를 `optional`에서 `required`로 전환했다.
- 변경 전 환경파일을 동일 서버의 `.env.production.pre-mfa-required-20261021T074629Z`에 `root:root`, 권한 `600`으로 백업했다. 보안 비밀값 원문은 출력하거나 변경하지 않았고 운영 Supabase가 싱가포르 프로젝트인지 다시 확인했다.
- Compose 설정 검증 후 app 컨테이너만 동일 이미지 `pass-on-english:8725c94`로 재생성했다. 런타임 `ADMIN_MFA_MODE=required`와 미들웨어 번들의 `process.env.ADMIN_MFA_MODE` 런타임 참조, app healthy·재시작 0을 확인했고 cron과 nginx는 중단 없이 계속 실행됐다.
- `/ko`, `/zh-CN`, `/ko/signup`, `/admin/login`, `/api/health`는 HTTPS 200, 관리자 보안 상태 API 익명 요청은 401, `/admin` 익명 요청은 로그인 화면으로 307 리다이렉트됐다. 최근 app 오류와 nginx 5xx는 0건이며 cron 두 작업은 연속 `failed: 0`이다.
- 코드·이미지·DB 스키마 변경은 없다. 비상 복구 시 백업 환경파일의 `optional` 설정을 복원하고 app 컨테이너만 재생성한다.

2026-12-09 migration 058 및 강사 온보딩·관리자 탐색 배포 검증:

- migration `058_teacher_onboarding_lifecycle.sql`을 싱가포르 운영 DB에 명시적 단독 트랜잭션으로 적용했다. 신청자 UUID 컬럼·인덱스·본인 조회 RLS·관리자 원자 승인/거절 RPC와 역할별 권한을 확인했고, 신청 7건 전부 신청자 UUID로 연결되며 기존 신청·강사·관리자 행 수는 보존됐다.
- 커밋 `6bceaed`를 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/6bceaed`에 배포했다. 기존 `f41fe05` 운영 환경파일을 서버 내부에서 복사하고 이미지 태그만 변경했으며 Supabase 싱가포르 URL, `ADMIN_MFA_MODE=required`, `NEXT_PUBLIC_FREE_TRIAL_MODE=paused`를 값 노출 없이 확인했다.
- 2GB 호스트에서 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 production build와 정적 페이지 93개 생성을 통과했다. 격리 후보 컨테이너에서 주요 화면 200, 강사 온보딩 비로그인 307, 신규 강사/관리자 API 익명 401을 확인한 뒤 app→cron→nginx 순서로 전환했다.
- 운영 app·cron·nginx는 모두 릴리스 `6bceaed`, 재시작 0이고 app은 healthy다. 외부 `/ko`, `/zh-CN`, `/ko/signup`, `/admin/login`, `/teacher/login`, `/api/health`, manifest, Service Worker는 모두 HTTPS 200이며 HTTP는 HTTPS로 301 리다이렉트된다. cron 두 작업은 2회 연속 `failed: 0`, 배포 후 Nginx 5xx는 0건이다.
- 기존 `f41fe05` 이미지와 릴리스는 즉시 롤백용으로 보존했다. 4주 전 중지된 실패 BuildKit 빌더만 제거해 디스크 사용률을 85%에서 빌드 후 64%로 낮췄으며 앱 이미지·운영 데이터는 삭제하지 않았다.

2026-12-18 학생·강사 계정 복구 배포 검증:

- 커밋 `b3a6e88`을 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/b3a6e88`에 배포했다. 기존 `6bceaed` 운영 환경파일을 서버 내부에서 복사하고 이미지 태그만 변경했으며 싱가포르 Supabase URL, 운영 앱 URL, `ADMIN_MFA_MODE=required`를 값 노출 없이 확인했다.
- Resend `auth.passonenglish.com` 발송 도메인과 Supabase Auth Custom SMTP·Site URL·`/auth/callback` 허용 URL 설정을 유지했다. DB migration이나 애플리케이션 환경변수 추가는 없다.
- 로컬 TypeScript, 계정 복구 경계, 회원가입 회귀 검사와 production build 96개 경로를 통과했다. 2GB 호스트에서는 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 이미지 `pass-on-english:b3a6e88`(`sha256:c46f7c1ca17374539145e10966ca7fa49af7ebfbe9885322414c1f71cae58abb`)를 생성했다.
- 격리 후보에서 한·중·강사 로그인·비밀번호 찾기·재설정 화면 200, 복구 목적지 검증 400/200, Secure·HttpOnly·SameSite=Lax 쿠키, 미분류 API 401과 싱가포르 Supabase 런타임을 확인한 뒤 app→cron→nginx 순서로 전환했다.
- 운영 app은 healthy·재시작 0이고 외부 주요 HTTPS/PWA 경로 200, HTTP→HTTPS 301, 관리자 익명 화면 307, 관리자·미분류 API 401을 확인했다. cron 두 작업은 2회 연속 `failed: 0`, 배포 후 app 오류와 Nginx 5xx는 0건이다. 이전 `6bceaed` 이미지와 릴리스는 즉시 롤백용으로 보존했다.
- 실제 메일 수신·PKCE 링크·비밀번호 변경·기존 세션 종료의 종단간 검증은 승인된 학생·강사 테스트 계정으로 사용자가 수행한다.

2026-12-22 migration 059 및 학생 온보딩·관리자 학생 현황 개선 배포 검증:

- migration `059_student_interests_hobbies.sql`을 싱가포르 운영 DB에 단독 적용했다. 학생 관심사·흥미·취미 텍스트 컬럼과 300자 제약이 존재하고 제약 위반 행은 0건임을 읽기 전용으로 확인했다.
- 커밋 `250078e`를 `origin/main`에 푸시하고 `/opt/pass-on-english/releases/250078e`에 배포했다. 기존 `b3a6e88` 운영 환경파일을 서버 내부에서 복사하고 이미지 태그만 변경했으며 싱가포르 Supabase URL, `ADMIN_MFA_MODE=required`, 필수 비밀값 존재를 원문 노출 없이 확인했다.
- 로컬 TypeScript·학생 관심사·회원가입·플랫폼·강사 수업·컴포넌트·관리자 학생 현황·탐색·API/부트스트랩/RLS 경계 테스트와 production build를 통과했다. 2GB 호스트에서는 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 96개 경로를 생성했고 이미지 `pass-on-english:250078e` ID는 `sha256:b4cd63d18c654973ea2edb85d05a2a232b52e1aef5f738d3c9ed6adcb75ce9f0`이다.
- 격리 후보에서 주요 화면·health 200, 관리자·학생·강사 보호 API 익명 401, 싱가포르 Supabase 런타임과 오류 로그 0건을 확인한 뒤 app→cron→nginx 순서로 전환했다. 운영 app은 healthy·재시작 0이고 외부 HTTPS/PWA 경로 200, HTTP→HTTPS 301, 보호 API 401, Nginx 설정 검사를 통과했다. 이전 `b3a6e88` 이미지와 릴리스는 즉시 롤백용으로 보존했다.

2026-12-23 의존성 보안 패치 배포 검증:

- 커밋 `6f9b915`에서 Next.js·`eslint-config-next`를 `15.5.31`로 올리고 PostCSS `8.5.24`, Sharp 하위 SemVer `7.8.6`을 고정했다. 잠금파일 기준 production 및 전체 `npm audit` 결과는 모두 취약점 0건이다. Recharts 2.x 지원 종료 경고는 보안 취약점이 아니며 3.x 전환은 별도 호환성 작업으로 유지한다.
- 로컬 clean install, TypeScript, production build, 회원가입·컴포넌트·다국어/SEO·PWA/Push 회귀 검사를 통과했다. 인증·거래 종단간 검사의 나머지 실패는 기존 테스트 계정 자격 증명 불일치로 분류했으며 운영 데이터나 계정을 자동 변경하지 않았다.
- 기존 `250078e` 운영 환경파일을 서버 내부에서 복사하고 이미지 태그만 변경했다. 싱가포르 Supabase URL, `ADMIN_MFA_MODE=required`, 필수 비밀값 존재를 원문 노출 없이 확인했다. DB migration과 운영 DB 변경은 없다.
- 2GB 호스트에서 CPU 1코어·RAM 1200MB·메모리+스왑 2GB 제한 BuildKit으로 96개 경로를 생성했고 이미지 `pass-on-english:6f9b915` ID는 `sha256:9e024b9d15e6fddb335cc97a346221af52eaa3b1d5ebf7155d411177f4a8d40f`이다.
- 격리 후보와 운영에서 주요 HTTPS/PWA 경로 200, HTTP→HTTPS 301, 관리자·학생·강사 보호 API 익명 401을 확인했다. app은 healthy·재시작 0, app 오류와 Nginx 5xx는 0건이며 cron 두 작업은 2회 연속 성공했다. 이전 `250078e` 이미지와 릴리스는 즉시 롤백용으로 보존했다.

## 7. 테스트 기준

변경 범위에 맞춰 최소한 다음을 실행한다.

```powershell
npx tsc --noEmit
npm run build
npm run test:auth:signup
npm run test:auth:default-deny
npm run test:auth:teacher-profile
npm run test:transactions
```

DB 연결 테스트는 반드시 싱가포르 프로젝트 대상임을 먼저 확인한다. 실제 사용자 생성, 운영 데이터 삭제, seed 적용은 테스트 명령이라는 이유만으로 자동 승인된 것이 아니다.

## 8. 성능과 Egress 원칙

- 공개 페이지 초기화에서 전체 강사 availability나 전체 테이블을 가져오지 않는다.
- 선택한 강사의 예약 가능 시간은 수강신청 단계에서 필요할 때만 조회한다.
- `select('*')`, 무제한 목록, 모든 요청마다 전체 bootstrap, 짧은 간격 polling을 피한다.
- 필요한 열만 선택하고 서버 필터, 페이지네이션, 요청 중복 제거와 적절한 cache를 적용한다.
- 정적 성격의 FAQ·요금제·공개 프로필은 변경 빈도에 맞는 cache/revalidation을 사용한다.
- 기능을 줄여 Egress를 낮추지 않는다. 동일 기능을 더 작은 응답과 더 적은 요청으로 제공한다.
- Supabase Usage 수치는 최대 24시간 이상 지연될 수 있으므로 배포 직후 일일 총량만으로 회귀를 단정하지 않는다. API별 요청 횟수·응답 크기·PostgREST 로그를 함께 본다.

## 9. 변경·문서화 원칙

- 공개 URL, API 응답 계약, 역할별 기능을 임의로 바꾸지 않는다.
- 기존 운영 데이터 보존이 최우선이다. 삭제·대량 UPDATE·seed는 명시적 승인과 백업 확인이 필요하다.
- 수정 후 관련 테스트를 실행하고 실패 원인을 숨기지 않는다.
- 커밋·푸시·배포는 사용자의 요청 범위를 구분한다. 하나를 요청했다고 나머지가 자동 승인되는 것은 아니다.
- 운영 인프라, DB project ref, 도메인, migration 기준이 바뀌면 같은 변경에서 이 문서와 개발요청서를 함께 갱신한다.
- 과거 문서의 날짜가 오래됐거나 이 문서와 충돌하면 이 문서를 우선하고 해당 문서에 폐기 표기를 추가하거나 정정한다.

## 10. 관련 문서 우선순위

1. `AI_GUIDE.md` — 운영 대상과 AI 작업 규칙의 최우선 SSOT
2. `docs/개발요청서_현재빌드및향후계획.md` — 현재 구현 상태와 후속 계획
3. `deploy/tencent-lighthouse/README.md` — 운영 배포 절차
4. `docs/db.md`, `docs/backend.md`, `docs/front.md`, `docs/guide.md` — 영역별 상세 설계
5. 과거 대화와 초기 요구사항 — 배경 자료이며 현재 운영 사실의 근거로 단독 사용 금지
