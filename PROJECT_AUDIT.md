# MediCare — Complete Technical, Functional & Security Audit (`PROJECT_AUDIT.md`)

**Project:** MediCare — Smart Medicine Companion for Elderly People
**Repository Path:** `microland_Hackathon/`
**Audit Scope:** Full-stack inspection (Frontend React/TypeScript, Capacitor 6 Android shell, Supabase PostgreSQL/RLS/Edge Functions, Gemini AI integration, Offline Cache & Sync, Security, Performance & Reliability).
**Audit Method:** Static code & configuration inspection across all source files; `npx tsc --noEmit` verification (passed with exit code `0`); `.env` & `android/app/google-services.json` presence checks (`False`). No application code was modified during this audit.

---

## 1. Executive Summary & Actual Tech Stack

MediCare is a **hybrid Web + Android** application built with a shared React/TypeScript codebase wrapped by Capacitor 6, backed by Supabase (PostgreSQL + RLS + Deno Edge Functions) and Google Gemini/Gemma APIs, with a `localStorage` / SQLite offline fallback.

### Verified Tech Stack & Current Environment State
| Layer | Verified Technologies & Files | Current State in Workspace |
|---|---|---|
| **Frontend** | React `18.3.1`, TypeScript `5.6.3`, Vite `6.0.0`, Tailwind CSS `3.4.15`, React Router `6.28.0`, Recharts `2.13.0`, Lucide React, `date-fns` | TypeScript compiles cleanly (`npx tsc --noEmit` = 0 errors). `dist/` does not exist yet. |
| **Hybrid Mobile** | Capacitor `6.1.0` (`com.medicare.app`), Native Biometric, Local Notifications, SQLite, Network, Splash Screen, Status Bar, Firebase Messaging | `android/` project generated (`capacitor.build.gradle` includes all 7 plugins). Missing `google-services.json` and notification icon/permissions. |
| **Backend & DB** | Supabase JS `2.47.0`, PostgreSQL schema (`supabase/migrations/001_initial.sql`), 2 Deno Edge Functions (`ai-assistant`, `notification-service`) | **`.env` is missing** (`isSupabaseConfigured === false`). App currently runs in local demo/fallback mode. |
| **AI Integration** | Direct browser calls to Google Generative Language API (`gemini-3.8-flash` → `gemma-4-26b-a4b-it`) + local rule-based fallback (`aiService.ts`) | Backend Edge Function `ai-assistant` exists but is **never called** by the frontend. |

> **Core Finding:** The UI and local demo flows are visually polished and cohesive for a solo/offline demo, **but** live Supabase persistence, caregiver monitoring, background/closed-app reminders, offline-to-online sync error handling, and security boundaries have critical gaps that will break once `.env` / real multi-user accounts are enabled.

---

## 2. Requirement-by-Requirement Audit Matrix

| # | Feature Area | Sub-Requirement | Status | Backend / DB Connected? |
|---|---|---|---|---|
| **1** | **User Authentication** | Patient registration & login | **Partially implemented** | Conditional (silently falls back to mock user on any error) |
| 1 | | Caregiver registration & login | **Partially implemented** | Broken role persistence in DB trigger & sign-in fallback |
| 1 | | Biometric authentication | **Partially implemented** | Web is simulated (`verified: true`); Android bypasses if unavailable |
| 1 | | Session management | **Partially implemented** | `medicare_demo_user` short-circuits Supabase session check |
| 1 | | Patient profile management | **Partially implemented** | Read-only name/role; only `biometric_enabled` toggles |
| 1 | | Patient & caregiver role permissions | **Partially implemented** | Partial DB RLS only; no UI/route role separation |
| **2** | **Medicine Management** | Add, edit, and delete medicines | **Partially implemented** | Partial (unchecked `{ error }` breaks offline queue & error handling) |
| 2 | | Medicine name & prescribed dosage | **Fully implemented** | Yes (in `medications` table & local cache) |
| 2 | | Medicine timings, frequency & duration | **Partially implemented** | No manual schedule UI; `days_of_week`/`end_date` unused |
| 2 | | Daily medicine schedule | **Partially implemented** | Broken Supabase `insert` (extra `medication` field) & `dose_logs` upsert |
| 2 | | Correct database storage & retrieval | **Partially implemented** | Several schema/type mismatches with `001_initial.sql` |
| **3** | **Smart Medicine Reminders** | Automatic notifications & daily reminders | **Partially implemented** | Local only (Web = `console.log`; Android missing channel/icon/perms) |
| 3 | | Taken and Missed status | **Partially implemented** | `Taken` & `Skipped` work locally; `Missed` transition never implemented |
| 3 | | Missed-dose alerts | **Partially implemented** | Edge function exists, never invoked, uses deprecated FCM API |
| 3 | | Notifications when app is closed | **Not implemented** | Broken on Android (missing channel & permissions); none on Web |
| **4** | **Caregiver Dashboard** | Patient medication monitoring | **Not implemented** | No UI or service method to view linked patient's meds |
| 4 | | Missed medicine alerts | **Not implemented** | Disconnected Edge Function + missing `google-services.json` |
| 4 | | Daily adherence reports | **Not implemented** | Caregiver cannot view patient reports; patient `History.tsx` is hardcoded |
| 4 | | Medicine stock monitoring | **Not implemented** | Caregiver has no view of linked patient's stock |
| 4 | | Proper patient-caregiver authorization | **Partially implemented** | Broken RLS (`caregiver_links` update blocked; schedules/logs blocked) |
| **5** | **AI Medicine Assistant** | Reading actual patient medicine info | **Partially implemented** | Reads local cache (not Supabase directly if cache cold) |
| 5 | | Summarizing schedules & explaining precautions | **Fully implemented** | Via direct Gemini API + local fallback |
| 5 | | Flagging conflicts for professional review | **Partially implemented** | 5 hardcoded pairs in `KNOWN_INTERACTIONS` |
| 5 | | Proposing reminders & asking approval | **Fully implemented** | UI/client-side works; `ai_action_proposals` DB table unused |
| 5 | | Ensuring rejected proposals do not execute | **Fully implemented** | No schedule mutation on Reject |
| 5 | | Connecting AI tools to backend functions | **Not implemented** | `supabase/functions/ai-assistant` is never invoked by frontend |
| **6** | **Medicine Refill Management** | Medicine stock tracking & quantity updates | **Partially implemented** | Works locally (+30 refill, -1 on taken); DB errors silently ignored |
| 6 | | Low-stock calculations & refill alerts | **Partially implemented** | UI badges/banners only; no push/local notification alerts |
| **7** | **Native Mobile Features** | Capacitor & Android WebView integration | **Fully implemented** | Configured in `capacitor.config.ts` & `android/` |
| 7 | | Biometric authentication (Native) | **Partially implemented** | Integrated in `biometric.ts`, flawed fallback/login binding |
| 7 | | Native notifications | **Partially implemented** | Missing channel creation, `ic_stat_pill`, & Android 13+ permissions |
| 7 | | Offline cache | **Partially implemented** | SQLite `getCachedDoseLogs()` bug (reads `localStorage` only) |
| 7 | | Offline-to-online synchronization | **Partially implemented** | `sync.ts` exists, but services don't enqueue on Supabase `{ error }` |
| 7 | | Light and dark themes | **Fully implemented** | Client `localStorage` only (not synced to `profiles.theme`) |
| 7 | | Voice input | **Not implemented** | Not present anywhere in codebase |
| **8** | **Security** | Authentication, RLS, API keys, AuthZ, Validation, Privacy | **Partially implemented** | **Critical flaws** (mock auth fallback, client API key, broken RLS, unauthenticated Edge Function, unencrypted PHI) |
| **9** | **Performance & Reliability** | Query efficiency, Error handling, Loading states, Duplicates, Offline | **Partially implemented** | Missing `{ error }` checks, `dose_logs` overwrite bug, missing loading guards |

---

## 3. Detailed Feature-by-Feature Findings

---

### Feature 1: User Authentication
- **A. Implementation Status:** **Partially implemented** (Biometrics on Web: **UI only / simulated**).
- **B. Exact Source Files:**
  - `src/contexts/AuthContext.tsx`
  - `src/pages/Login.tsx`
  - `src/pages/Register.tsx`
  - `src/pages/Profile.tsx`
  - `src/components/ProtectedRoute.tsx`
  - `src/services/biometric.ts`
  - `src/services/supabase.ts`
  - `supabase/migrations/001_initial.sql` (lines 11–39)
- **C. How It Currently Works:**
  - `AuthContext` checks `localStorage.getItem('medicare_demo_user')` first; if present, it immediately sets a mock user/profile and skips Supabase session checks (`AuthContext.tsx:40-47`).
  - `signIn()` and `signUp()` wrap `supabase.auth` in `try/catch`, falling back to saving a mock `medicare_demo_user` object in `localStorage` whenever any error occurs (`AuthContext.tsx:74-122`).
  - `ProtectedRoute` redirects unauthenticated users to `/login` and enforces `biometricService.verify()` if `profile?.biometric_enabled` is true (`ProtectedRoute.tsx:20-36`).
- **D. Backend/Database Connection:** Conditional. When `.env` is absent (current state) or if Supabase throws/errors, it detaches from Supabase completely and uses local mock state.
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **Silent Mock Login Bypass (`AuthContext.tsx:101-122`):** Entering a wrong password in `signIn()` throws an error, which is caught and silently logs the user in as `demo-user-1` with hardcoded `role: 'patient'`—even if they are a caregiver.
  2. **Hardcoded Demo Credentials (`Login.tsx:8-9, 32`):** Default state pre-fills `'sharma.senior@gmail.com'` / `'medicare123'`, and `handleBiometricLogin()` blindly signs into those hardcoded credentials after `biometricService.verify()`.
  3. **DB Trigger Drops Role (`001_initial.sql:28-35`):** `Register.tsx` passes `{ full_name, role }` in `signUp` metadata, but `handle_new_user()` only inserts `(id, full_name)`—ignoring `role` so every new Supabase user defaults to `'patient'`.
  4. **Biometric Bypass (`biometric.ts:22-28`):** On Web, `verify()` always returns `{ available: true, verified: true }`. On Native, if hardware biometrics are unavailable (`!available.isAvailable`), it still returns `{ available: false, verified: true }`, unlocking the app.
  5. **Stale Biometric Session (`ProtectedRoute.tsx:20, 31`):** `sessionStorage.getItem('medicare_bio_unlocked')` is never cleared in `signOut()`.
  6. **Profile Defaults & Missing Fields (`Profile.tsx:11`):** `useState(profile?.biometric_enabled ?? true)` defaults to `true` before profile loads; users cannot edit `full_name` or `timezone`, and `ThemeContext` does not persist theme changes to `profiles.theme`.
- **F. Hackathon Production-Ready Fixes:**
  - Only allow demo mode when `!isSupabaseConfigured` or via an explicit "Try Demo Mode" button; surface real auth errors when `isSupabaseConfigured` is true.
  - Update `handle_new_user()` in `001_initial.sql` to read `COALESCE(NEW.raw_user_meta_data->>'role', 'patient')`.
  - Remove hardcoded credentials from `handleBiometricLogin()` (use `supabase.auth.getSession()` / refresh token or secure credential storage via `NativeBiometric.getCredentials()`).
  - Clear `medicare_bio_unlocked` on `signOut()`, and do not fail-open `verified: true` when biometrics are enabled but unavailable.

---

### Feature 2: Medicine Management
- **A. Implementation Status:** **Partially implemented**.
- **B. Exact Source Files:**
  - `src/pages/Medicines.tsx`
  - `src/pages/Schedule.tsx`
  - `src/components/MedicineForm.tsx`
  - `src/components/MedicineCard.tsx`
  - `src/components/DoseCard.tsx`
  - `src/features/medication/medicationService.ts`
  - `src/features/medication/useMedications.ts`
  - `src/features/scheduling/scheduleService.ts`
  - `src/features/scheduling/useSchedule.ts`
  - `supabase/migrations/001_initial.sql` (lines 44–105)
- **C. How It Currently Works:**
  - `Medicines.tsx` provides search, add, edit, and soft-delete (`is_active: false`) via `MedicineForm` and `MedicineCard`. If Supabase is unconfigured or returns empty, `medicationService.getAll()` seeds 3 elderly prescriptions (`Metformin`, `Amlodipine`, `Atorvastatin`).
  - `Schedule.tsx` calls `scheduleService.getTodayDoses()` which maps active schedules to today's `DoseLog` entries.
- **D. Backend/Database Connection:** **Partially broken.** Reads work when configured, but writes to `medication_schedules` and `dose_logs` have schema mismatches, and `medicationService` fails to detect Supabase errors.
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **Unchecked Supabase `{ error }` (`medicationService.ts:96-148`, `scheduleService.ts:76-88, 138-150`):** Supabase JS v2 returns `{ data, error }` rather than throwing exceptions on RLS/SQL/network errors. Wrapping `await supabase.from(...).insert(...)` in `try/catch` without `if (error) throw error` means DB failures are silently swallowed and **never added to `sync_queue`**.
  2. **Broken `medication_schedules` Insert (`scheduleService.ts:57-78`):** `newSched` includes the nested `medication: med` object, and is passed directly to `supabase.from('medication_schedules').insert(newSched)`. PostgreSQL will reject this with `column "medication" of relation "medication_schedules" does not exist`.
  3. **Broken `dose_logs` Upsert (`scheduleService.ts:104, 140`):** `getTodayDoses()` assigns synthetic string IDs (`dose-${s.id}-${today}`), which are invalid for the `UUID` primary key of `dose_logs`. Moreover, `markDose()` upserts `{ id, status, marked_at }` without `schedule_id` or `scheduled_for` (`NOT NULL` in `001_initial.sql:94-95`).
  4. **No Manual Schedule Management:** `MedicineForm.tsx` lacks inputs for timing, frequency, duration (`start_date`/`end_date`), or `meal_relation`. `Schedule.tsx` cannot add, edit, or delete schedules; `frequency` (`weekly`, `monthly`, `as_needed`) and `days_of_week`/`end_date` are ignored by `getTodayDoses()`.
  5. **Mobile Hover-Only Controls (`MedicineCard.tsx:47`):** Edit/Delete buttons use `opacity-0 group-hover:opacity-100`, making them invisible on mobile touchscreens until tapped.
- **F. Hackathon Production-Ready Fixes:**
  - Check `const { error } = await supabase...; if (error) throw error;` across all service methods so errors surface or properly enqueue for sync.
  - Strip joined fields (`medication`) before inserting into `medication_schedules`.
  - Generate real `crypto.randomUUID()` IDs for `dose_logs`, fetch existing today logs from Supabase when online, and include `schedule_id` + `scheduled_for` when upserting `dose_logs`.
  - Add optional timing/meal-relation fields or a "Create Schedule" modal on `Schedule.tsx`, and keep card action buttons visible on mobile (`opacity-100 sm:opacity-0 sm:group-hover:opacity-100`).

---

### Feature 3: Smart Medicine Reminders
- **A. Implementation Status:** **Partially implemented** (Notifications when app is closed: **Not implemented / Broken**).
- **B. Exact Source Files:**
  - `src/services/notifications.ts`
  - `src/services/fcm.ts`
  - `src/features/scheduling/scheduleService.ts`
  - `capacitor.config.ts`
  - `android/app/src/main/AndroidManifest.xml`
  - `supabase/functions/notification-service/index.ts`
- **C. How It Currently Works:**
  - `scheduleService.createSchedule()` calls `notificationService.scheduleMedicineReminder(newSched, med)`.
  - On Web, `scheduleMedicineReminder()` only executes `console.log(...)`. On Native Android, it calls `LocalNotifications.schedule` with `channelId: 'medicine-reminders'`, `smallIcon: 'ic_stat_pill'`, and `allowWhileIdle: true`.
  - `App.tsx` calls `fcmService.registerDevice(user.id)` on login (Native only) to save an FCM token to `device_tokens`.
- **D. Backend/Database Connection:** Disconnected for missed-dose alerts; `notification-service` Edge Function exists but is never called.
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **Missing Android Notification Channel & Icon (`notifications.ts:31-32`):** `LocalNotifications.createChannel({ id: 'medicine-reminders', ... })` is never called; on Android 8+, notifications targeting an uncreated channel are silently dropped. `ic_stat_pill` drawable does not exist in `android/app/src/main/res/`.
  2. **Missing Android Permissions (`AndroidManifest.xml:38-41`):** Only `INTERNET` is declared. Missing `POST_NOTIFICATIONS` (Android 13+), `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`, and `RECEIVE_BOOT_COMPLETED`.
  3. **Seeded Schedules Never Scheduled:** Default schedules created in `getAllSchedules()` never trigger `scheduleMedicineReminder()`. Also `notificationService.requestPermission()` is never called anywhere in the app!
  4. **No Missed-Dose Detection:** Nothing ever marks overdue `pending` doses as `'missed'`, and nothing ever calls `notification-service`.
  5. **Deprecated & Insecure Edge Function (`notification-service/index.ts:45-63`):** Uses legacy FCM endpoint `https://fcm.googleapis.com/fcm/send` (deprecated/shut down by Firebase in favor of HTTP v1 OAuth2), and has **no authentication check** on incoming requests while using `SUPABASE_SERVICE_ROLE_KEY`.
  6. **Missing Firebase Config:** `android/app/google-services.json` is absent (`Test-Path` = `False`), so `@capacitor-firebase/messaging` cannot initialize on Android.
- **F. Hackathon Production-Ready Fixes:**
  - Call `notificationService.requestPermission()` + `LocalNotifications.createChannel()` on app init/native startup; use `ic_launcher` or add `ic_stat_pill.png`, and add required permissions to `AndroidManifest.xml`.
  - Add a client-side Web Notification scheduler/banner fallback while open, and an overdue dose detector (e.g., Supabase scheduled pg_cron or client check marking >60 min overdue doses `'missed'` and invoking `notification-service` with caller JWT verification).

---

### Feature 4: Caregiver Dashboard
- **A. Implementation Status:** **Not implemented** (Caregiver invite linking is **Partially implemented**).
- **B. Exact Source Files:**
  - `src/pages/CaregiverLink.tsx`
  - `src/pages/Profile.tsx` (lines 20–23, 91–113)
  - `src/features/caregiver/caregiverService.ts`
  - `src/features/caregiver/useCaregiverLinks.ts`
  - `src/pages/Dashboard.tsx` (patient-only)
  - `supabase/migrations/001_initial.sql` (lines 62–123)
- **C. How It Currently Works:**
  - `CaregiverLink.tsx` lets a user generate a `CARE-XXXX` invite code, enter an invite code, or delete links. `getLinks()` seeds a fake `'Rahul Sharma (Son)'` link into `localStorage` if empty.
  - There is **no Caregiver Dashboard page** and **no patient-selection mechanism**. All data pages (`Dashboard`, `Medicines`, `Schedule`, `History`, `Refills`) hardcode queries to the logged-in `user.id`.
- **D. Backend/Database Connection:** Broken for multi-user caregiver workflows due to schema/RLS mismatches.
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **Missing Caregiver Monitoring UI:** A logged-in caregiver cannot view a linked patient's medications, missed doses, daily adherence reports, or refill stock anywhere in the app.
  2. **Broken Invite Flow in DB (`caregiverService.ts:45-73` vs `001_initial.sql:113, 121-122`):**
     - `caregiver_id` is `NOT NULL`, so `generateInviteCode()` sets `caregiver_id = patientId`.
     - When a caregiver runs `acceptInvite(code, caregiverId)`, RLS (`"Patients can manage their links" FOR ALL USING (auth.uid() = patient_id)`) **blocks the caregiver** from reading or updating that pending row!
     - `Profile.tsx:21` calls `caregiverService.generateInviteCode()` without passing `user.id`, defaulting `patient_id` to `'demo-user-1'`.
  3. **Caregiver Blocked by RLS on Schedules & Dose Logs (`001_initial.sql:84-87, 102-105`):** RLS grants approved caregivers `SELECT` on `medications`, **but NOT** on `medication_schedules` or `dose_logs`.
- **F. Hackathon Production-Ready Fixes:**
  - Make `caregiver_links.caregiver_id` nullable for pending invites (or resolve invites via a `SECURITY DEFINER` Postgres RPC `accept_caregiver_invite(code)`).
  - Add caregiver `SELECT` RLS policies to `medication_schedules` and `dose_logs` for approved links.
  - Build a Caregiver View (or patient switcher on `Dashboard.tsx` when `profile.role === 'caregiver'`) displaying the linked patient's doses, missed alerts, adherence, and low-stock medicines.

---

### Feature 5: AI Medicine Assistant
- **A. Implementation Status:** **Partially implemented** (Proposing reminders, human approval gate, and rejecting without execution: **Fully implemented in client UI**; Backend Edge Function connection: **Not implemented**).
- **B. Exact Source Files:**
  - `src/pages/AIAssistant.tsx`
  - `src/features/ai-assistant/aiService.ts`
  - `src/features/ai-assistant/useAIChat.ts` (unused alternate hook)
  - `src/components/AIProposalCard.tsx`
  - `supabase/functions/ai-assistant/index.ts`
- **C. How It Currently Works:**
  - `AIAssistant.tsx` invokes `getAIResponse(user.id, text, messages)` in `aiService.ts`.
  - `aiService.ts` calls `aiTools.get_medications()` (cached meds), `aiTools.get_schedule(userId)`, and `aiTools.check_safety_concerns(medications)` (matches against 5 static drug pairs in `KNOWN_INTERACTIONS`).
  - If a Gemini API key exists (`VITE_GEMINI_API_KEY` or `localStorage`), it posts `SYSTEM_PROMPT` + context + last 8 messages directly from the browser to `gemini-3.8-flash` (falling back to `gemma-4-26b-a4b-it`, 15s timeout), requesting strict JSON (`reply`, `should_propose_schedule`, `proposed_schedules`).
  - If offline or no key, `buildLocalFallbackResponse()` generates deterministic meal-aware timings + interaction warnings.
  - Validated proposals render inside `AIProposalCard` in `'pending'` state. Clicking **Approve & Set Reminders** calls `approveProposal()` → `scheduleService.createSchedule()` for each item. Clicking **Reject** calls `rejectProposal()` (no-op) and updates UI state to `'rejected'`.
- **D. Backend/Database Connection:** **Disconnected from `ai-assistant` Edge Function & `ai_action_proposals` table.** Approved reminders call `scheduleService.createSchedule()` (which currently fails Supabase `insert` due to the extra `medication` field).
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **Unused Backend Edge Function (`supabase/functions/ai-assistant/index.ts`):** The Edge Function is dead code from the frontend's perspective; `aiService.ts` bypasses it and exposes API key handling in the browser.
  2. **Cold-Cache Blindness (`aiService.ts:57-59`):** `aiTools.get_medications()` calls `offlineService.getCachedMedications()` instead of `medicationService.getAll(userId)`. If a user goes straight to `/ai-assistant` after login, the AI thinks they have 0 medications!
  3. **No Duplicate/Double-Click Guard (`AIAssistant.tsx:73-86`, `AIProposalCard.tsx:36-42`):** Rapidly clicking **Approve & Set Reminders** before `approveProposal` resolves can create duplicate schedules.
  4. **Proposals Not Persisted to `ai_action_proposals`:** Proposal history and audit statuses (`pending`/`approved`/`rejected`/`executed`) are lost on page refresh.
  5. **Dead Code Hook:** `useAIChat.ts` is unused (`AIAssistant.tsx` duplicates its state logic directly).
  6. **Edge Function Gaps (`supabase/functions/ai-assistant/index.ts:97-105`):** Does not check `geminiRes.ok`, does not validate `proposed_schedules` IDs against the user's meds, and returns `500` on malformed JSON.
- **F. Hackathon Production-Ready Fixes:**
  - Change `aiTools.get_medications(userId)` to call `medicationService.getAll(userId)` so meds are always loaded.
  - Route live Gemini requests through `supabase.functions.invoke('ai-assistant', ...)` when `isSupabaseConfigured` is true (keeping `GEMINI_API_KEY` server-side), retaining `buildLocalFallbackResponse()` for offline/demo mode.
  - Disable the Approve/Reject buttons while processing to prevent duplicate reminder creation, and persist status updates to `ai_action_proposals`.

---

### Feature 6: Medicine Refill Management
- **A. Implementation Status:** **Partially implemented**.
- **B. Exact Source Files:**
  - `src/pages/Refills.tsx`
  - `src/pages/Dashboard.tsx` (lines 26, 109–136)
  - `src/components/MedicineCard.tsx` (lines 22, 63–76)
  - `src/features/medication/medicationService.ts` (lines 113–131, 151–154)
  - `src/features/scheduling/scheduleService.ts` (lines 127–136)
- **C. How It Currently Works:**
  - `medicationService.getLowStock()` filters `quantity_remaining <= refill_threshold`.
  - `Refills.tsx` lists all medications with low-stock badges and an **"Add +30 Pills (Refilled)"** button that adds 30 to `quantity_remaining`.
  - `scheduleService.markDose(id, 'taken')` decrements `quantity_remaining` by 1.
- **D. Backend/Database Connection:** Partial (updates `localStorage` reliably; Supabase updates silently ignore errors).
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **Hardcoded Refill Increment:** Users can only add `+30` pills—no custom refill quantity input.
  2. **Silent DB Failure:** `medicationService.update()` ignores Supabase `{ error }`, so refills/decrements made during network drops are not queued in `sync_queue`.
  3. **No Proactive Refill Notifications:** Low-stock alerts only appear visually inside the app; no local notification or caregiver push is triggered when crossing `refill_threshold`.
- **F. Hackathon Production-Ready Fixes:**
  - Check `{ error }` in `medicationService.update()` and enqueue on failure.
  - Allow custom refill quantity input (defaulting to `30`) and add a loading/disabled state per card during update.
  - Optionally trigger a local notification or caregiver alert when a dose decrement drops `quantity_remaining <= refill_threshold`.

---

### Feature 7: Native Mobile Features
- **A. Implementation Status:**
  - Capacitor & Android WebView integration: **Fully implemented** (scaffolded)
  - Biometric authentication: **Partially implemented**
  - Native notifications: **Partially implemented**
  - Offline cache: **Partially implemented**
  - Offline-to-online sync: **Partially implemented**
  - Light & dark themes: **Fully implemented**
  - Voice input: **Not implemented**
- **B. Exact Source Files:**
  - `capacitor.config.ts`, `android/app/build.gradle`, `android/app/capacitor.build.gradle`, `android/app/src/main/AndroidManifest.xml`
  - `src/services/biometric.ts`
  - `src/services/notifications.ts`, `src/services/fcm.ts`
  - `src/services/offline.ts`, `src/services/sync.ts`, `src/hooks/useConnectivity.ts`, `src/components/OfflineBanner.tsx`
  - `src/contexts/ThemeContext.tsx`
- **C. How It Currently Works:**
  - `App.tsx` initializes `offlineService.init()` (opens SQLite DB `medicare_offline` on native; uses `localStorage` on web) and registers FCM device tokens on native.
  - `OfflineBanner.tsx` mounts `useConnectivity()`, listening to browser `online`/`offline` and `@capacitor/network` to trigger `syncService.syncPendingChanges()`.
  - `ThemeContext` toggles Tailwind's `.dark` class on `<html>` and persists preference in `localStorage`.
- **D. Backend/Database Connection:** Partial (`sync.ts` connects to Supabase, but upstream services fail to enqueue errors, and several payloads are invalid for PostgreSQL).
- **E. Bugs, Incomplete Logic & Security Concerns:**
  1. **SQLite Read Bug (`offline.ts:83-85`):** `cacheDoseLogs()` writes to SQLite `dose_logs` table on native, **but `getCachedDoseLogs()` ignores `this.db` and only reads `localStorage`!** On native Android, cached SQLite dose logs are never read back.
  2. **Offline Sync Queue Never Populated (`medicationService.ts`, `scheduleService.ts`):** Because Supabase `{ error }` is not thrown, offline/network errors during `insert`/`update` do not enter `addToSyncQueue()`.
  3. **Sync Pull Condition & Scope (`useConnectivity.ts:15-17`, `sync.ts:48-58`):** `pullLatestData()` only runs if `result.synced > 0`, and queries `medication_schedules` and `dose_logs` without `user_id` scoping.
  4. **Capacitor `dist/` Not Built:** `npm run build` has not been executed (`dist/` is missing), so `npx cap sync android` must be run before Android Studio testing.
- **F. Hackathon Production-Ready Fixes:**
  - Fix `offlineService.getCachedDoseLogs()` to query SQLite when `this.db` is initialized.
  - Fix `{ error }` throwing in services and sanitize payloads (`delete payload.medication`) before Supabase upsert/sync.
  - Run `npm run build && npx cap sync android` and add Android permissions + notification channel creation.

---

### Feature 8: Security Audit
- **A. Implementation Status:** **Partially implemented** (**High-risk issues present**).
- **B. Exact Source Files:** `src/contexts/AuthContext.tsx`, `src/pages/Login.tsx`, `src/features/ai-assistant/aiService.ts`, `supabase/migrations/001_initial.sql`, `supabase/functions/notification-service/index.ts`, `src/services/offline.ts`.
- **C. Findings & Security Concerns:**
  1. **Authentication Bypass (`AuthContext.tsx`):** Failed logins silently fall back to `demo-user-1`; `medicare_demo_user` in `localStorage` bypasses Supabase session validation.
  2. **API Key Exposure (`aiService.ts:43-54`):** `VITE_GEMINI_API_KEY` is exposed in client-side JS bundles if configured in `.env`, and user-entered Gemini keys are stored unencrypted in `localStorage`.
  3. **Unauthenticated Service-Role Edge Function (`notification-service/index.ts:17-40`):** Accepts unauthenticated `POST` requests with arbitrary `patient_id` and executes queries using `SUPABASE_SERVICE_ROLE_KEY`.
  4. **RLS Gaps (`001_initial.sql`):** Approved caregivers cannot read `medication_schedules` or `dose_logs`; joining caregivers cannot read/accept `caregiver_links` invite codes.
  5. **Unencrypted PHI & Incomplete Sign-Out (`AuthContext.tsx:124-129`, `offline.ts:16`):** SQLite uses `mode: 'no-encryption'`, and `signOut()` leaves `medicare_medications`, `medicare_schedules`, `medicare_dose_logs`, `medicare_caregiver_links`, `medicare_gemini_api_key`, and `medicare_bio_unlocked` intact in browser storage.
  6. **Minimal Input Validation:** No schema validation (e.g., Zod) on forms or Edge Function bodies; no AI prompt length cap or rate limiting.
- **D. Hackathon Production-Ready Fixes:**
  - Disable mock auth fallback when `isSupabaseConfigured` is true; clear all `medicare_*` storage keys on `signOut()`.
  - Move live Gemini calls exclusively to `supabase/functions/ai-assistant` when online with Supabase.
  - Require and verify caller JWT in `notification-service` (ensuring caller is the patient or an automated trusted webhook/cron).
  - Fix `001_initial.sql` RLS policies for `caregiver_links`, `medication_schedules`, and `dose_logs`.

---

### Feature 9: Performance and Reliability
- **A. Implementation Status:** **Partially implemented**.
- **B. Exact Source Files:** `src/pages/Dashboard.tsx`, `src/pages/History.tsx`, `src/pages/Medicines.tsx`, `src/pages/Schedule.tsx`, `src/pages/Refills.tsx`, `src/features/adherence/adherenceService.ts`, `src/features/scheduling/scheduleService.ts`, `src/services/offline.ts`.
- **C. Findings & Technical Concerns:**
  1. **Historical Dose Logs Erased Daily (`scheduleService.ts:113`):** `getTodayDoses()` calls `offlineService.cacheDoseLogs(todayLogs)`, which overwrites `localStorage.getItem('medicare_dose_logs')` with **only today's doses**, destroying yesterday's and all past dose logs!
  2. **Hardcoded Fake Analytics (`History.tsx:31, 41, 51`, `adherenceService.ts:10-18`):** `History.tsx` displays static hardcoded strings (`"14 Days Clean"`, `"88 Doses"`, `"93.4%"`), and `adherenceService.getWeeklyAdherence()` injects hardcoded `baselinePattern` numbers for days with no cached logs.
  3. **Duplicate Refetches & Missing Mutation Locks:** `Dashboard.tsx:48, 56` and `Schedule.tsx:26, 34` re-run all fetches immediately after `markDose`, and `Refills.tsx` / `AIAssistant.tsx` buttons lack in-flight `disabled` guards, allowing duplicate clicks/decrements.
  4. **Missing Loading & Error States:** `Medicines.tsx`, `Schedule.tsx`, `History.tsx`, and `Refills.tsx` lack loading spinners and user-facing error banners.
  5. **Potential Undefined Return (`medicationService.ts:130`):** `updated.find(m => m.id === id)!` returns `undefined` if `id` is missing from local cache.
- **D. Hackathon Production-Ready Fixes:**
  - Merge `todayLogs` into existing `medicare_dose_logs` by `(schedule_id, date)` rather than overwriting the entire array.
  - Compute `History.tsx` stats dynamically from `dose_logs` (or clear "Demo Baseline" labeling when no history exists).
  - Add `submittingId` / `loading` guards on Refill, Dose, and AI Proposal buttons, plus non-intrusive error toast/banner handling.

---

## 4. Prioritized Action Plan for Hackathon Demo Readiness

### P0 — Must Fix Before Live / Cloud Demo
1. **Fix Supabase Persistence Mismatches:**
   - Remove `medication` nested object from `scheduleService.createSchedule()` insert payload.
   - Use real UUIDs for `dose_logs` and include `schedule_id` + `scheduled_for` in `markDose()`.
   - Check `{ error }` in every Supabase call (`medicationService.ts`, `scheduleService.ts`, `caregiverService.ts`) so offline `sync_queue` actually triggers.
2. **Fix Dose History Erasure & SQLite Read Bug:**
   - Merge rather than overwrite `medicare_dose_logs` in `offlineService.cacheDoseLogs()`.
   - Implement the `if (this.db)` SQLite query in `offlineService.getCachedDoseLogs()`.
3. **Fix AI Cold-Cache & Double-Approve Guard:**
   - Update `aiTools.get_medications()` to call `medicationService.getAll(userId)`.
   - Add loading/disabled state on `AIProposalCard` buttons during `approveProposal()`.
4. **Fix Caregiver Role & Linking Flow:**
   - Update `001_initial.sql` `handle_new_user()` to store `role` from metadata, fix `caregiver_links` invite acceptance (via RPC or nullable `caregiver_id` + RLS), and add caregiver `SELECT` RLS on `medication_schedules` and `dose_logs`.
   - Add a **Caregiver View** (or patient selector on `Dashboard.tsx`) so logged-in caregivers can actually monitor their linked patient.

### P1 — High-Impact Fixes for Security & Native Mobile
5. **Fix Auth Fallback & Sign-Out Cleanup:**
   - Only use `medicare_demo_user` fallback when `!isSupabaseConfigured`; clear all `medicare_*` keys and `medicare_bio_unlocked` on `signOut()`.
6. **Fix Android Notifications:**
   - Call `LocalNotifications.createChannel()` and `requestPermission()`, fix `smallIcon`, and add `POST_NOTIFICATIONS` + `SCHEDULE_EXACT_ALARM` to `AndroidManifest.xml`.
7. **Secure Edge Functions & Gemini API Key:**
   - Route online AI requests through `supabase/functions/ai-assistant` (checking `geminiRes.ok` and validating `medication_id`) and enforce JWT authorization in `notification-service` + migrate off legacy FCM API.

### P2 — Polish
8. Replace hardcoded `History.tsx` metrics with computed adherence metrics from `dose_logs`.
9. Allow custom refill quantities in `Refills.tsx` and keep `MedicineCard` Edit/Delete buttons visible on mobile touchscreens.
10. Remove unused `useAIChat.ts` or refactor `AIAssistant.tsx` to use it cleanly.
