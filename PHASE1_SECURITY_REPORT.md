# MediCare — Phase 1: Authentication & Security Remediation Report (`PHASE1_SECURITY_REPORT.md`)

**Date:** 2026-11-28
**Scope:** Phase 1 only — Authentication, Session Management, Role & RLS Enforcement, Biometric Authentication, AI Credential Protection, and Notification Edge Function Hardening.
**Constraint Compliance:** Existing UI layout and unrelated modules (`Medicines.tsx`, `Schedule.tsx`, `Dashboard.tsx`, `History.tsx`, `Refills.tsx`, `scheduleService.ts`, `medicationService.ts`, `adherenceService.ts`) were left untouched.

---

## 1. Problems Fixed

1. **Silent Authentication Bypass (`AuthContext.tsx`, `Login.tsx`):**
   - Previously, `signIn()` and `signUp()` caught any Supabase error (including invalid passwords) and silently logged the user into a mock `demo-user-1` account cached in `localStorage`.
   - `Login.tsx` also pre-filled hardcoded credentials (`sharma.senior@gmail.com` / `medicare123`).
   - **Fix:** Real Supabase authentication now throws actual errors on invalid credentials or missing configuration. Demo mode is strictly isolated behind explicit user action (`enterDemoMode('patient' | 'caregiver')` via `sessionStorage` flag `medicare_demo_mode`), and hardcoded credentials were removed.
2. **Incomplete Session Cleanup (`AuthContext.tsx`, `offline.ts`):**
   - Previously, `signOut()` did not clear `medicare_bio_unlocked` or cached patient data (`medicare_medications`, `medicare_schedules`, `medicare_dose_logs`, `medicare_caregiver_links`, `medicare_sync_queue`, legacy `medicare_gemini_api_key`).
   - **Fix:** `signOut()` and `SIGNED_OUT` auth state events now clear `medicare_bio_unlocked`, demo session keys, and call `offlineService.clearUserCache()` (clearing `localStorage` PHI keys and native SQLite tables).
3. **Caregiver / Patient Role Escalation & Broken Signup Trigger (`001_initial.sql`, `002_security_hardening.sql`, `AuthContext.tsx`):**
   - `handle_new_user()` in `001_initial.sql` omitted `role`, defaulting all Supabase signups to `'patient'`. Meanwhile, `profiles` `UPDATE` RLS allowed users to modify their own `role` column directly.
   - **Fix:** Created `002_security_hardening.sql` updating `handle_new_user()` to safely store `'patient'` or `'caregiver'` from signup metadata, adding `prevent_profile_role_change()` trigger to block client-side role updates, and stripping `role`/`id` in `AuthContext.updateProfile()`.
4. **Insecure Biometric Authentication (`biometric.ts`, `Login.tsx`, `ProtectedRoute.tsx`, `Profile.tsx`):**
   - `biometricService.verify()` previously returned `verified: true` unconditionally on Web and when hardware biometrics were unavailable on Android. `Login.tsx` used biometrics to auto-login with hardcoded demo credentials.
   - **Fix:** `biometricService.verify()` now fails closed (`verified: false`) on Web and whenever biometric hardware/enrollment is unavailable. Biometrics now unlock only an existing authenticated session; `ProtectedRoute.tsx` provides a password-based re-authentication fallback (`verifyPassword()`) and a Sign Out option when locked.
5. **Client-Side Gemini API Key Exposure & Unvalidated AI Execution (`aiService.ts`, `AIAssistant.tsx`, `vite-env.d.ts`, `.env.example`, `supabase/functions/ai-assistant/index.ts`):**
   - Previously, `aiService.ts` read `VITE_GEMINI_API_KEY` and `localStorage` (`medicare_gemini_api_key`) and called Google's Gemini endpoint directly from the browser, bypassing the `ai-assistant` Edge Function.
   - **Fix:** Removed all client-side API key inputs, `localStorage` key storage, `VITE_GEMINI_API_KEY` usage/types, and direct Gemini URLs. Online requests now route through `supabase.functions.invoke('ai-assistant')` using server-side `Deno.env.get('GEMINI_API_KEY')`. Both backend and client validate proposed schedules against the user's actual owned medications, 24-hour `HH:MM` regex, and `meal_relation` enum before creating or executing proposals, and clearly label `Live Cloud AI` vs `Offline Fallback Mode`.
6. **Unauthenticated Notification Edge Function (`supabase/functions/notification-service/index.ts`):**
   - Previously accepted unauthenticated requests for any arbitrary `patient_id` using `SUPABASE_SERVICE_ROLE_KEY`.
   - **Fix:** Added mandatory JWT authentication via user-scoped Supabase client, strict UUID/input validation, and an authorization check verifying the caller is either `patient_id` itself or an explicitly `'approved'` caregiver in `caregiver_links` before querying `device_tokens` with the service-role client.
7. **Database Row-Level Security Gaps (`supabase/migrations/002_security_hardening.sql`, `caregiverService.ts`):**
   - Added explicit `WITH CHECK` policies across tables, added read-only (`SELECT`) caregiver policies on `medication_schedules` and `dose_logs` for approved links, made `caregiver_links.caregiver_id` nullable for pending invites, and replaced direct client updates with the `SECURITY DEFINER` RPC `accept_caregiver_invite(p_invite_code)` (requiring caregiver role and preventing self-linking or invite enumeration).

---

## 2. Files Modified

| File | Summary of Changes |
|---|---|
| `.env.example` | Removed `VITE_GEMINI_API_KEY`; documented server-side Edge Function secrets. |
| `src/vite-env.d.ts` | Removed `VITE_GEMINI_API_KEY` and `VITE_AI_API_KEY` from `ImportMetaEnv`. |
| `src/contexts/AuthContext.tsx` | Removed implicit mock fallback; added explicit `enterDemoMode`, `verifyPassword`, role stripping in `updateProfile`, and full cache/biometric cleanup on `signOut`. |
| `src/pages/Login.tsx` | Removed hardcoded credentials; restricted biometric button to active sessions; added explicit Patient/Caregiver Demo Mode buttons. |
| `src/pages/Register.tsx` | Handled email confirmation state cleanly instead of assuming immediate session login. |
| `src/components/ProtectedRoute.tsx` | Added password-based fallback form and Sign Out button on biometric lock screen; gated biometric retry on hardware availability. |
| `src/pages/Profile.tsx` | Synced `bioActive` state with `profile.biometric_enabled`; passed `user.id` to `generateInviteCode()`; added web biometric fallback note. |
| `src/services/biometric.ts` | Changed web and unavailable-hardware branches to fail closed (`verified: false`). |
| `src/services/offline.ts` | Added `clearUserCache()` to purge sensitive cached PHI and legacy key on logout. |
| `src/features/caregiver/caregiverService.ts` | Updated invite creation (`caregiver_id: null`), acceptance (`supabase.rpc('accept_caregiver_invite')`), and removed fake default caregiver seeding. |
| `src/features/ai-assistant/aiService.ts` | Removed client Gemini key & direct API fetch; routed online calls to `ai-assistant` Edge Function; added prompt bounds, user ownership checks, proposal status persistence, and strict schedule argument validation. |
| `src/features/ai-assistant/useAIChat.ts` | Passed `user?.id` to `rejectProposal(proposalId, user?.id)`. |
| `src/pages/AIAssistant.tsx` | Removed Gemini API key form; added Secure Edge vs Offline status pill, per-message `Live Cloud AI` / `Offline Fallback` badge, and double-click guard on proposals. |
| `supabase/functions/ai-assistant/index.ts` | Enforced JWT check, prompt/history validation, server-side `GEMINI_API_KEY` check, upstream error handling, and strict validation of AI `proposed_schedules`. |
| `supabase/functions/notification-service/index.ts` | Enforced JWT check, payload validation, patient/approved-caregiver authorization (`403`), and minimized service-role scope to token lookup only. |

---

## 3. Database Migrations Created

- **`supabase/migrations/002_security_hardening.sql`** (additive migration preserving existing `001_initial.sql` data):
  - Updates `handle_new_user()` to store `'patient'` or `'caregiver'` role safely.
  - Adds `prevent_profile_role_change()` trigger on `profiles`.
  - Adds `"Linked users can view counterpart profile"` RLS on `profiles`.
  - Tightens `WITH CHECK` policies on `medications`, `medication_schedules`, `dose_logs`, `ai_action_proposals`, and `device_tokens`.
  - Adds read-only `"Caregivers can view patient schedules"` and `"Caregivers can view patient dose logs"` RLS policies for approved caregiver links.
  - Drops `NOT NULL` on `caregiver_links.caregiver_id` for pending invites, restricts `INSERT`/`UPDATE`/`DELETE` policies, and adds `accept_caregiver_invite(p_invite_code TEXT)` RPC.

---

## 4. Security Improvements Summary

- **Zero Client Secret Exposure:** Confirmed via source scan and production bundle scan (`dist/assets/*.js`) that no `GEMINI_API_KEY`, `VITE_GEMINI_API_KEY`, or hardcoded demo password is shipped to the browser.
- **Fail-Closed Auth & Biometrics:** Invalid logins return explicit errors; unavailable/failed biometrics never return `verified: true`.
- **Least-Privilege DB & Edge Functions:** Database triggers prevent role escalation; caregivers only receive `SELECT` access via approved `caregiver_links`; `notification-service` requires a verified JWT and confirmed patient/caregiver authorization before touching `SUPABASE_SERVICE_ROLE_KEY`.

---

## 5. Tests Executed and Actual Results

| Check / Test | Command | Result | Scope & Notes |
|---|---|---|---|
| **TypeScript Type Check** | `npx tsc --noEmit` | **PASS (`exit 0`)** | Verified all modified `.ts`/`.tsx` files compile without errors after final edit. |
| **Production Vite Build** | `npm run build` (`tsc -b && vite build`) | **PASS (`exit 0`)** | Built 2,391 modules cleanly into `dist/`. |
| **Phase 1 Security Verification Script** | `node "...\scratch\phase1_security_test.mjs"` | **PASS (`exit 0`)** | Verified: (1) 44 `src/` files free of `VITE_GEMINI_API_KEY`, `VITE_AI_API_KEY`, `generativelanguage.googleapis.com`, `medicare123`, `sharma.senior@gmail.com`; (2) `biometric.ts` fail-closed branches; (3) `AuthContext.tsx` cleanup & no implicit demo fallback; (4) Edge Function JWT/ownership/validation checks; (5) Migration `002_security_hardening.sql` presence; (6) 11 built `dist/assets/*.js` bundles free of Gemini URL and demo credentials. |
| **Deno / Supabase Live Runtime** | `deno --version` / live DB | **NOT RUN** | `deno` CLI is not installed locally and `.env` is not configured in this workspace, so live Supabase RLS, Edge Function execution, and Android native biometrics were **not** executed at runtime. |

---

## 6. Remaining Issues & Next-Phase Items

1. **Migrations & Edge Functions Not Yet Deployed:** `002_security_hardening.sql` must be applied to your Supabase project, and `ai-assistant` + `notification-service` must be deployed with `GEMINI_API_KEY` and FCM credentials set as Supabase secrets before live cloud testing.
2. **Legacy FCM Endpoint in `notification-service`:** `notification-service` still posts to `https://fcm.googleapis.com/fcm/send` with `FCM_SERVER_KEY` (deprecated by Google in favor of FCM HTTP v1 OAuth2); migrate when configuring Firebase credentials.
3. **Unencrypted Local Cache (`offline.ts`):** Native SQLite (`mode: 'no-encryption'`) and browser `localStorage` caches remain unencrypted while a session is active (cleared on explicit `signOut`).
4. **Deferred Functional Fixes (Out of Phase 1 Scope):**
   - `scheduleService.ts` / `medicationService.ts` Supabase `{ error }` checking, `medication` field stripping on `medication_schedules` insert, UUID `dose_logs` IDs, and `dose_logs` history overwrite bug.
   - `offline.ts` `getCachedDoseLogs()` SQLite read bug.
   - Caregiver Dashboard UI for viewing linked patient data, Android notification channel/icon/permissions, and real DB-backed `History.tsx` metrics.
