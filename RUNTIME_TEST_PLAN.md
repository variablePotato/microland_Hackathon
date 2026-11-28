# MediCare — Phase 2: Runtime & Functional Testing Plan (`RUNTIME_TEST_PLAN.md`)

**Target Project:** `microland_Hackathon/` (MediCare — Elderly Medicine Companion)
**Baseline:** Derived from [PROJECT_AUDIT.md](./PROJECT_AUDIT.md) without modifying any application source code.
**Goal:** Verify actual runtime behavior across Web Browser, Supabase Cloud, and Android Native Device, separating **what works in local demo mode** from **what actually persists, syncs, and triggers natively**.

---

## 1. Exact Commands to Run & Prepare the Project

> **Current Workspace Check:** `.env` does **not** exist yet (`isSupabaseConfigured === false`), `dist/` has not been built, and `android/app/google-services.json` is absent.

### A. Run in Web Browser (Demo / Offline Mode — No `.env` Required)
```powershell
cd c:\Users\DELL\OneDrive\Desktop\medicine\microland_Hackathon
npm install
npm run dev
```
- Opens Vite dev server at `http://localhost:3000` (configured in `vite.config.ts`).
- Runs `tsc` type check without emitting:
```powershell
npx tsc --noEmit
```

### B. Connect Real Supabase Backend (Required to Test Real DB Persistence)
1. Create `.env` from `.env.example` in `microland_Hackathon/`:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```
2. Apply database schema (`supabase/migrations/001_initial.sql`) in Supabase SQL Editor.
3. Optional Edge Function deployment (note: frontend does not call `ai-assistant` or `notification-service` yet):
```powershell
supabase functions deploy ai-assistant
supabase functions deploy notification-service
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY FCM_SERVER_KEY=YOUR_FCM_KEY
```
4. Restart `npm run dev` after creating `.env` so Vite loads `VITE_*` variables.

### C. Build & Run on Real Android Device (Capacitor 6)
```powershell
cd c:\Users\DELL\OneDrive\Desktop\medicine\microland_Hackathon
npm run build
npx cap sync android
npx cap open android
```
- Or deploy directly from CLI with a USB-connected Android device (USB Debugging enabled):
```powershell
npx cap run android
```
- *(Optional for FCM push tests)* Place Firebase `google-services.json` inside `android/app/` before running `npx cap sync android`.

---

## 2. Environment Matrix: Browser vs. Real Android Device & Mocked Data Inventory

### A. Browser vs. Real Android Device Testability
| Testable in Desktop Browser (`http://localhost:3000`) | Requires Real Android Device (USB / APK) |
|---|---|
| Patient/Caregiver Registration & Login UI (`Login.tsx`, `Register.tsx`) | Real Android Fingerprint / Biometric prompt (`@capgo/capacitor-native-biometric`) |
| Medicine CRUD, Refills, Search (`Medicines.tsx`, `Refills.tsx`) | Native Scheduled Local Notifications when app is backgrounded/closed (`@capacitor/local-notifications`) |
| Dose Schedule `Taken` / `Skipped` UI & Stock decrement (`Dashboard.tsx`, `Schedule.tsx`) | On-device SQLite DB (`medicare_offline` via `@capacitor-community/sqlite`) |
| AI Assistant chat, Gemini API calls, `AIProposalCard` Approve/Reject (`AIAssistant.tsx`) | Native Network Status Listener (`@capacitor/network`) |
| Offline mode simulation via Chrome DevTools (`Network -> Offline`) + `localStorage` sync queue | FCM Device Token generation & background push alerts (`@capacitor-firebase/messaging`) |
| Caregiver invite code generation & acceptance (`CaregiverLink.tsx`) | Splash Screen & Status Bar native styling (`capacitor.config.ts`) |
| Light / Dark / System theme switching (`ThemeContext.tsx`) | Touch-only UX verification (e.g., `MedicineCard` hover buttons on touchscreens) |

### B. Features Currently Using Mocked or Hardcoded Data
| Feature / File | What Is Mocked or Hardcoded Right Now |
|---|---|
| **Auth Fallback** (`src/contexts/AuthContext.tsx`) | Falls back to `localStorage` `medicare_demo_user` (`id: 'demo-user-1'`, `role: 'patient'`) on **any** login error or missing `.env`. |
| **Login Defaults & Biometric Login** (`src/pages/Login.tsx`) | Pre-fills `sharma.senior@gmail.com` / `medicare123`; Biometric Login button signs in with those hardcoded credentials. |
| **Web Biometrics** (`src/services/biometric.ts`) | Returns `{ available: true, verified: true }` immediately in browsers without any prompt. |
| **Dashboard Greeting & Initial State** (`src/pages/Dashboard.tsx`) | Falls back to `'Mr. Sharma'` if `profile.full_name` is empty; initializes `adherenceRate` state to `91`. |
| **Initial Medications & Schedules** (`medicationService.ts`, `scheduleService.ts`) | Auto-seeds `Metformin 500mg`, `Amlodipine 5mg`, `Atorvastatin 20mg` and 3 default schedules (`08:30`, `09:00`, `21:30`) if DB/cache is empty. |
| **Adherence History & KPIs** (`src/pages/History.tsx`, `adherenceService.ts`) | `History.tsx` hardcodes `"14 Days Clean"`, `"88 Doses"`, `"93.4%"`; `adherenceService.ts` fills days without local logs using hardcoded `baselinePattern`. |
| **Caregiver Link Default** (`caregiverService.ts`) | Seeds fake link `'Rahul Sharma (Son)'` (`cg-1`) into `localStorage` if empty. |
| **Web Notifications** (`src/services/notifications.ts`) | Only runs `console.log('[Web Notification] Scheduled ...')`; never creates browser notifications. |
| **AI Offline Responder & Safety Table** (`aiService.ts`) | Uses static 5-pair `KNOWN_INTERACTIONS` array; uses deterministic `buildLocalFallbackResponse()` when offline or no Gemini key is set. |

---

## 3. How to Verify Real Supabase Persistence During Testing

Before running any P0/P1 database test, keep **two verification windows open**:
1. **Browser DevTools → Network Tab** (filter by `supabase.co`):
   - Confirm HTTP `200`/`201` (success) vs. `400`/`401`/`403`/`404` (failure—important because the app's `try/catch` silently swallows Supabase `{ error }` responses without showing UI errors!).
2. **Supabase Dashboard → SQL Editor** (run these queries after each test):
```sql
-- 1. Check profiles & roles
SELECT id, full_name, role, biometric_enabled, theme FROM profiles ORDER BY created_at DESC;

-- 2. Check medications & remaining stock
SELECT id, user_id, medicine_name, prescribed_dosage, quantity_remaining, refill_threshold, is_active FROM medications ORDER BY created_at DESC;

-- 3. Check schedules
SELECT id, medication_id, scheduled_time, frequency, meal_relation, is_active FROM medication_schedules ORDER BY created_at DESC;

-- 4. Check dose logs (Taken / Skipped / Missed)
SELECT id, schedule_id, scheduled_for, status, marked_at FROM dose_logs ORDER BY created_at DESC;

-- 5. Check caregiver links
SELECT id, patient_id, caregiver_id, permission_status, invite_code FROM caregiver_links ORDER BY created_at DESC;

-- 6. Check AI proposals & FCM tokens
SELECT id, user_id, action_type, status, created_at FROM ai_action_proposals ORDER BY created_at DESC;
SELECT id, user_id, platform, fcm_token FROM device_tokens ORDER BY created_at DESC;
```

---

## 4. Prioritized Runtime Test Plan (P0 / P1 / P2)

---

### P0: Critical Functionality (Core Demo & Safety Blockers)

#### P0-1: AI Medicine Assistant — Context Reading, Tool Execution & Approval Gate
- **Actual Implementation Files:**
  - `src/pages/AIAssistant.tsx`
  - `src/features/ai-assistant/aiService.ts`
  - `src/components/AIProposalCard.tsx`
  - `src/features/scheduling/scheduleService.ts`
  - `supabase/functions/ai-assistant/index.ts` (currently disconnected)
- **Environment:** Browser (`http://localhost:3000`) + Optional Real Android Device.
- **Manual Test Steps:**
  1. **Cold Cache Test:** Sign in fresh (clear `localStorage` first) and go **directly** to `/ai-assistant` via Sidebar without opening Dashboard or Medicines first. Click **"Make a schedule + precautions"**.
  2. **Warm Cache Test (Offline Fallback):** Visit `/medicines` (so default meds cache), return to `/ai-assistant` with **no Gemini key**, and click **"Make a schedule + precautions"**.
  3. **Live Gemini Key Test:** Click **Add Gemini API Key**, paste a valid key (`AIza...`), and send `"I have BP + diabetes meds. Make a simple schedule + precautions."`
  4. **Rejection Test:** When `AIProposalCard` appears (`status: 'pending'`), click **Reject**. Navigate to `/schedule` and reload.
  5. **Approval Test:** Trigger a new proposal, click **Approve & Set Reminders** once, and immediately inspect Network tab + `/schedule`.
  6. **Double-Click Guard Test:** Trigger a proposal and rapidly double-click **Approve & Set Reminders**.
- **Expected Output:**
  - *Cold Cache:* Expected to read patient's meds; **currently expected to fail** (`"you haven't added any medicines yet"`) because `aiTools.get_medications()` reads only local cache instead of `medicationService.getAll(userId)`.
  - *Warm Cache (No Key / With Key):* AI reads `Metformin`, `Amlodipine`, `Atorvastatin`, flags `Atorvastatin + Amlodipine` and `Metformin + Amlodipine` with *"ask your doctor or pharmacist"* wording, and displays `AIProposalCard`.
  - *Rejection:* Card displays `Rejected`; `/schedule` does **not** gain new rows.
  - *Approval:* Card updates to `Approved & reminders scheduled`; `/schedule` shows newly added reminders.
- **Supabase Verification:**
  - Check Network tab for `POST /rest/v1/medication_schedules` on Approve. **Currently expected to fail (`400 Bad Request`)** because `scheduleService.createSchedule()` sends nested `medication` field.
  - Run SQL #3 (`medication_schedules`) and SQL #6 (`ai_action_proposals` — expected empty from frontend since `aiService.ts` does not call the Edge Function).

---

#### P0-2: Taken and Missed Dose Tracking & Stock Calculation
- **Actual Implementation Files:**
  - `src/pages/Dashboard.tsx`
  - `src/pages/Schedule.tsx`
  - `src/components/DoseCard.tsx`
  - `src/features/scheduling/scheduleService.ts`
  - `src/features/medication/medicationService.ts`
- **Environment:** Browser + Real Android Device.
- **Manual Test Steps:**
  1. Note `quantity_remaining` on `/medicines` (e.g., `Metformin`: 28, `Atorvastatin`: 4).
  2. Go to `/schedule` or `/` (`Dashboard`). Click the **Check (✓)** button on `Metformin` to mark **Taken**, and click **X** on `Amlodipine` to mark **Skipped**.
  3. Return to `/medicines` and `/refills` to inspect remaining stock.
  4. **Missed Dose Test:** Leave a scheduled dose (e.g., `08:30`) unmarked past its scheduled time (test by setting system clock or adding a schedule 2 minutes in the past), wait 5–15 minutes, and reload `/schedule` and `/`.
  5. **History Preservation Test:** Open DevTools → Application → `localStorage` → `medicare_dose_logs`, manually edit one entry's `scheduled_for` to yesterday's date (`YYYY-MM-DD`), then refresh `/schedule` and inspect `medicare_dose_logs` again.
- **Expected Output:**
  - `Metformin` dose turns green (`Taken`) and `quantity_remaining` decreases from `28` to `27`. `Amlodipine` turns yellow (`Skipped`) with stock unchanged.
  - *Missed Dose Test:* **Currently expected to remain `'Pending'` forever** (no logic marks overdue doses `'missed'`).
  - *History Preservation Test:* **Currently expected to fail** — `getTodayDoses()` overwrites `medicare_dose_logs` with only today's doses, wiping out yesterday's log.
- **Supabase Verification:**
  - Check Network tab on `Mark Taken`: `POST /rest/v1/dose_logs` **expected to fail (`400 Bad Request`)** because `doseId` (`dose-sched-1-...`) is not a valid UUID and `schedule_id`/`scheduled_for` are omitted. Also check `PATCH /rest/v1/medications` for decremented `quantity_remaining`.

---

#### P0-3: Caregiver Data Synchronization & Authorization
- **Actual Implementation Files:**
  - `src/pages/CaregiverLink.tsx`
  - `src/pages/Profile.tsx`
  - `src/features/caregiver/caregiverService.ts`
  - `src/features/caregiver/useCaregiverLinks.ts`
  - `supabase/migrations/001_initial.sql` (lines 62–123)
- **Environment:** Two Browser Sessions (e.g., Chrome Normal = Patient, Chrome Incognito = Caregiver) with `.env` connected to Supabase.
- **Manual Test Steps:**
  1. **Session A (Patient):** Register a new `Patient / Senior` account at `/register`, log in, go to `/caregiver`, click **Generate Invite Code** (e.g., `CARE-4821`). Also test **Generate Invite Code** from `/profile`.
  2. **Session B (Caregiver):** Register a new `Caregiver` account at `/register`, log in, go to `/caregiver`, enter `CARE-4821`, and click **Connect**.
  3. **Monitoring Test:** As the logged-in Caregiver in Session B, navigate to `/`, `/medicines`, `/schedule`, `/history`, `/refills`.
- **Expected Output:**
  - Session A generates code `CARE-XXXX`. *(Note: `/profile` currently hardcodes `patient_id: 'demo-user-1'` instead of Session A's UUID).*
  - Session B **Connect** fails against live Supabase RLS (because caregiver cannot read/update a `caregiver_links` row owned by `patient_id`).
  - Even if linked in DB, Session B **cannot view Session A's medicines, doses, adherence, or stock** (no Caregiver Dashboard exists; every page queries Session B's own `user.id`).
- **Supabase Verification:**
  - Run SQL #1 (`profiles` — verify whether Caregiver's `role` saved as `'caregiver'` or dropped to `'patient'` by `handle_new_user()`).
  - Run SQL #5 (`caregiver_links`) and inspect DevTools Network tab for `403`/`406` on `PATCH /rest/v1/caregiver_links`.

---

#### P0-4: Offline Data Access & Offline-to-Online Synchronization
- **Actual Implementation Files:**
  - `src/services/offline.ts`
  - `src/services/sync.ts`
  - `src/hooks/useConnectivity.ts`
  - `src/components/OfflineBanner.tsx`
  - `src/features/medication/medicationService.ts`
  - `src/features/scheduling/scheduleService.ts`
- **Environment:** Browser (Chrome DevTools Network Throttling) **AND** Real Android Device (Airplane Mode).
- **Manual Test Steps:**
  1. **Browser Offline Test:** Log in online with `.env` configured. Open DevTools → Network → set to **Offline**. Verify amber `OfflineBanner` appears.
  2. While offline, add a new medicine on `/medicines`, refill a stock count on `/refills`, and mark a dose `Taken` on `/schedule`.
  3. Inspect `localStorage.getItem('medicare_sync_queue')` in DevTools Console.
  4. Switch DevTools Network back to **No throttling (Online)**. Watch Console & Network tabs for sync calls.
  5. **Real Android SQLite Test:** Install APK on Android phone, open app, mark a dose `Taken`, fully close/reopen app while offline (Airplane mode), and check if the `Taken` status persists.
- **Expected Output:**
  - Amber offline banner renders when disconnected. Cached meds & schedules appear locally.
  - **Currently expected failure in Browser:** `medicare_sync_queue` remains empty (`[]`) if Supabase failed silently without throwing, OR `sync_queue` items fail during `syncPendingChanges()` due to invalid `dose_logs` UUID / `medication` property on schedules.
  - **Currently expected failure on Android:** `getCachedDoseLogs()` reads `localStorage` instead of SQLite (`offline.ts:83`), so native SQLite dose logs are ignored.
- **Supabase Verification:**
  - After reconnecting, run SQL #2 (`medications`) and SQL #4 (`dose_logs`) to verify whether offline mutations actually landed in PostgreSQL.

---

#### P0-5: Actual Medicine Notifications (Including When App Is Closed)
- **Actual Implementation Files:**
  - `src/services/notifications.ts`
  - `src/services/fcm.ts`
  - `capacitor.config.ts`
  - `android/app/src/main/AndroidManifest.xml`
  - `supabase/functions/notification-service/index.ts`
- **Environment:** **Real Android Device Required** (Browser only logs to `console.log`).
- **Manual Test Steps:**
  1. **Browser Check:** Create a schedule via AI Assistant and check DevTools Console for `[Web Notification] Scheduled ...`.
  2. **Android Device — Scheduled Local Reminder (App Closed):**
     - Build & install on real Android phone (`npm run build && npx cap sync android && npx cap run android`).
     - Via AI Assistant, approve a schedule set for **2 minutes in the future**.
     - **Force-close / swipe away** the MediCare app from Android Recents, lock the phone screen, and wait 2 minutes.
  3. **Android Device — Remote Missed-Dose Push:**
     - Check if `device_tokens` gets a row on app launch (requires `google-services.json`).
     - Invoke `notification-service` Edge Function via `curl`/Postman with `{ "patient_id": "...", "medicine_name": "Metformin", "scheduled_time": "08:30" }`.
- **Expected Output:**
  - *Browser:* Console log only; **no OS/browser notification appears**.
  - *Android Local Notification (App Closed):* **Currently expected to fail/be suppressed** on Android 8–14+ because `LocalNotifications.createChannel('medicine-reminders')` is never called, `ic_stat_pill` drawable is missing, and `POST_NOTIFICATIONS` / `SCHEDULE_EXACT_ALARM` permissions are absent from `AndroidManifest.xml`.
  - *Android Remote Push:* **Currently expected to fail** because `google-services.json` is absent and `notification-service` uses deprecated `fcm.googleapis.com/fcm/send`.
- **Supabase Verification:**
  - Run SQL #6 (`device_tokens`) to check if an Android FCM token was registered. Check Android Logcat (`adb logcat | findstr Capacitor`) for notification or FCM errors.

---

### P1: Important Functionality (Auth, Biometrics, Stock & Real Analytics)

#### P1-1: User Registration, Login & Session Security
- **Actual Implementation Files:** `src/pages/Login.tsx`, `src/pages/Register.tsx`, `src/contexts/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`
- **Environment:** Browser (with `.env` configured).
- **Manual Test Steps:**
  1. On `/login`, enter an **intentionally wrong password** for an existing account and submit.
  2. Register a new `Caregiver` account at `/register`, then inspect `profiles` table.
  3. Sign out from the top-right `Navbar` icon and inspect `localStorage` & `sessionStorage` in DevTools.
- **Expected Output:**
  - *Wrong password:* **Currently expected bug** — instead of showing an `"Invalid login credentials"` error, `signIn()` catches the error and silently logs in as mock `demo-user-1`!
  - *Sign out:* `medicare_demo_user` is removed, **but** `medicare_medications`, `medicare_schedules`, `medicare_dose_logs`, `medicare_gemini_api_key`, and `medicare_bio_unlocked` remain in storage.
- **Supabase Verification:**
  - Check Network tab `POST /auth/v1/token?grant_type=password` (returns `400`) and SQL #1 (`profiles`).

---

#### P1-2: Biometric Authentication (Web vs. Real Android Device)
- **Actual Implementation Files:** `src/services/biometric.ts`, `src/pages/Login.tsx`, `src/pages/Profile.tsx`, `src/components/ProtectedRoute.tsx`
- **Environment:** Browser (simulated) **AND Real Android Device with Enrolled Fingerprint** (emulators often lack real hardware behavior).
- **Manual Test Steps:**
  1. **Browser Test:** Enable Biometric Login on `/profile`, open a new tab or clear `sessionStorage.medicare_bio_unlocked`, and reload `/`. Also click **Biometric Fingerprint Login** on `/login`.
  2. **Real Android Device (Fingerprint Enrolled):** Enable Biometric Login on `/profile`, close and reopen the app -> verify native fingerprint sheet appears. Cancel/fail fingerprint 3 times -> verify `MediCare Locked` screen blocks access.
  3. **Real Android Device (No Fingerprint Enrolled):** Test on a device/profile without enrolled biometrics.
- **Expected Output:**
  - *Browser:* Unlocks instantly with zero prompt (`verified: true` mock); `/login` biometric button signs into hardcoded `sharma.senior@gmail.com`.
  - *Android (Enrolled):* Native fingerprint prompt triggers on `ProtectedRoute` mount; cancelling shows `MediCare Locked` + `Unlock with Biometrics` button.
  - *Android (Not Enrolled):* **Currently expected security gap** — `biometricService.verify()` returns `{ available: false, verified: true }`, bypassing the lock.
- **Supabase Verification:**
  - Run SQL #1 (`SELECT id, biometric_enabled FROM profiles`) after toggling switch on `/profile`.

---

#### P1-3: Medicine CRUD & Refill Stock Calculations
- **Actual Implementation Files:** `src/pages/Medicines.tsx`, `src/pages/Refills.tsx`, `src/components/MedicineForm.tsx`, `src/components/MedicineCard.tsx`, `src/features/medication/medicationService.ts`
- **Environment:** Browser + Android Device (touchscreen check).
- **Manual Test Steps:**
  1. On `/medicines`, click **Add Medicine**, enter `"Vitamin D3"`, `"1000 IU"`, `quantity_remaining: 3`, `refill_threshold: 5`, submit.
  2. Verify low-stock warning appears on `/medicines`, `/` (`Dashboard` banner & `Refill Alerts` KPI), and `/refills`.
  3. On `/refills`, click **Add +30 Pills (Refilled)** on `Atorvastatin` (starts at `4`, threshold `5`). Verify it becomes `34` and low-stock warning disappears.
  4. On Android or Chrome DevTools Mobile Emulation (no mouse hover), try to locate the **Edit** and **Delete** icons on a `MedicineCard`.
- **Expected Output:**
  - Low-stock rule (`quantity_remaining <= refill_threshold`) evaluates accurately in UI.
  - On mobile touch viewports, Edit/Delete icons are hidden (`opacity-0`) until tapped (`group-hover`).
- **Supabase Verification:**
  - Check Network tab `POST /rest/v1/medications` and `PATCH /rest/v1/medications`, and run SQL #2 (`medications`).

---

#### P1-4: Real Database-Backed Adherence Reports
- **Actual Implementation Files:** `src/pages/History.tsx`, `src/pages/Dashboard.tsx`, `src/features/adherence/adherenceService.ts`, `src/components/AdherenceChart.tsx`
- **Environment:** Browser.
- **Manual Test Steps:**
  1. Open `/history` immediately after registering a brand-new user with zero logged doses.
  2. Mark 2 doses `Taken` and 1 dose `Skipped` on `/schedule`, then reload `/history` and `/`.
  3. Open `adherenceService.ts` and compare the 7-day chart bars against actual rows in `dose_logs`.
- **Expected Output:**
  - On `/history`, the 3 KPI cards **always display hardcoded numbers** (`14 Days Clean`, `88 Doses`, `93.4%`) regardless of user data.
  - On the 7-day `AdherenceChart`, the past 6 days display hardcoded `baselinePattern` mock values (`3, 3, 2/1, 3, 3, 2/1`) rather than querying Supabase `dose_logs`.
- **Supabase Verification:**
  - Run SQL #4 (`dose_logs`) and confirm `adherenceService` makes **zero** network requests to `supabase.co/rest/v1/dose_logs`.

---

### P2: Additional Improvements & Polish

#### P2-1: Light, Dark & System Themes
- **Actual Implementation Files:** `src/contexts/ThemeContext.tsx`, `src/components/Navbar.tsx`, `src/pages/Profile.tsx`
- **Environment:** Browser + Android Device.
- **Manual Test Steps:**
  1. Toggle theme via the top-right `Navbar` icon (`Light` -> `Dark` -> `System`) and via `/profile`.
  2. Reload page and verify persistence. Check `profiles.theme` in Supabase.
- **Expected Output:**
  - UI switches cleanly between light/dark modes and persists in `localStorage` (`medicare-theme`), **but does not sync** to `profiles.theme` in Supabase.

#### P2-2: Voice Input Verification
- **Actual Implementation Files:** *None (Not implemented).*
- **Manual Test Steps:** Check `/ai-assistant` and `/medicines` for any microphone or speech-to-text controls.
- **Expected Output:** No voice input control exists.

#### P2-3: Android Build & Edge Function Readiness
- **Actual Implementation Files:** `package.json`, `vite.config.ts`, `supabase/functions/ai-assistant/index.ts`, `supabase/functions/notification-service/index.ts`
- **Manual Test Steps:**
  1. Run `npm run build` and check `dist/` output and bundle warnings.
  2. Test `ai-assistant` Edge Function directly with a valid Supabase user JWT via `curl` to confirm server-side Gemini integration works independently of the frontend.
- **Expected Output:**
  - `vite build` succeeds cleanly (externalizing `firebase/messaging`, `firebase/app`).
  - `ai-assistant` Edge Function works only if `GEMINI_API_KEY` secret is set and Gemini returns valid JSON; errors if Gemini returns non-200 or malformed JSON.

---

## 5. Recommended Execution Order for Your Manual Test Run

1. **Step 1 (5 min — Baseline Web Demo):** Run `npm run dev` (without `.env`) and walk through **P0-1**, **P0-2**, **P1-3**, **P1-4**, **P2-1** in Chrome to observe current demo behavior and confirm the mock/hardcoded behaviors listed in Section 2B.
2. **Step 2 (10 min — Live Supabase Audit):** Add `.env` + run `001_initial.sql`, open Chrome DevTools Network tab + Supabase SQL Editor, and execute **P0-1**, **P0-2**, **P0-3**, **P0-4**, **P1-1** to observe the exact SQL/RLS/payload errors documented above.
3. **Step 3 (15 min — Real Android Device):** Run `npm run build && npx cap sync android && npx cap run android` on a physical Android phone and test **P0-4** (SQLite offline), **P0-5** (closed-app local notifications & FCM), and **P1-2** (real fingerprint prompt).

Once you finish Phase 2 verification (or confirm which fixes you want prioritized first), we can proceed to **Phase 3: Bug Fixing & Hardening**.
