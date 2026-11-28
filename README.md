# MediCare — Elderly Medicine Companion

> **Hybrid Mobile & Web Application with Bounded Agentic AI**  
> Built with **React + TypeScript + Vite + Capacitor + Supabase + Gemini AI**

MediCare helps elderly patients and their caregivers manage daily medications safely, track adherence, receive native reminders, work seamlessly offline, and consult a bounded Agentic AI assistant that proposes schedules and flags drug-interaction precautions for explicit human approval.

---

## Key Capabilities

- **Hybrid App Architecture (Single Codebase):** Shared React + TypeScript UI running in the browser and inside a native Android WebView shell via Capacitor.
- **Native Mobile Capabilities:**
  - **Biometric Lock:** Fingerprint verification (`@capgo/capacitor-native-biometric`) protecting patient schedules and caregiver actions.
  - **Local Notifications:** Scheduled daily dose reminders (`@capacitor/local-notifications`) with meal-relation context.
  - **Offline Cache & Sync:** On-device SQLite storage (`@capacitor-community/sqlite`) with an idempotent sync queue (`@capacitor/network`) and `localStorage` fallback on web.
  - **Remote Caregiver Push Alerts:** Firebase Cloud Messaging (`@capacitor-firebase/messaging`) to alert linked caregivers on missed doses.
  - **Light / Dark / System Theme:** High-contrast elderly-friendly visual modes synced to profile preferences.
- **Bounded Agentic AI (Trust & Control):**
  - Uses scoped application tools (`get_medications`, `get_schedule`, `check_safety_concerns`, `propose_reminders`, `save_approved_reminders`).
  - Explains **why** behind each timing and flags drug-drug interactions as *"ask your doctor or pharmacist"* warnings.
  - **Human-in-the-Loop:** Never modifies schedules or reminders until the user explicitly clicks **Approve & Set Reminders**.
  - **Resilient Offline Fallback:** Automatically switches to an offline rule-based agentic responder if the network or Gemini API is unavailable.

---

## System Architecture

```mermaid
flowchart TB
    subgraph CLIENTS["Client Applications (Shared React Codebase)"]
        WEB["Web Browser (Vite + React + Tailwind)"]
        AND["Android Native Shell (Capacitor WebView)"]
    end

    subgraph NATIVE["Native Capacitor Plugins"]
        BIO["Biometric Auth"]
        NOTIF["Local Notifications"]
        SQL["SQLite Offline Cache"]
        NET["Network Listener"]
        FCM_DEV["FCM Device Token"]
    end

    subgraph FRONTEND["React Application Modules"]
        DASH["Dashboard & Adherence Charts"]
        MEDS["Medicine Cabinet (CRUD)"]
        SCHED["Dose Schedule & Tick/Skip"]
        REFILL["Refill Stock Alerts"]
        CARE["Caregiver Invite & Linking"]
        AIUI["Agentic AI Chat + Approval Cards"]
    end

    subgraph BACKEND["Supabase Backend & Edge Functions"]
        AUTH["Supabase Auth"]
        DB["PostgreSQL + Row Level Security"]
        EDGE_AI["Edge Function: ai-assistant"]
        EDGE_PUSH["Edge Function: notification-service"]
    end

    subgraph EXTERNAL["External Services"]
        GEMINI["Gemini / Gemma AI API"]
        FCM["Firebase Cloud Messaging"]
    end

    WEB --> FRONTEND
    AND --> FRONTEND
    AND --> NATIVE
    FRONTEND --> AUTH
    FRONTEND --> DB
    FRONTEND --> EDGE_AI
    EDGE_AI --> GEMINI
    EDGE_PUSH --> FCM
    FCM --> FCM_DEV
```

---

## Overall Application Flow

```mermaid
flowchart TD
    START(["User Opens MediCare"]) --> AUTH{"Authenticated?"}
    AUTH -->|No| LOGIN["Login / Register\n(Email or Biometric)"]
    AUTH -->|Yes| BIO{"Biometric Lock\nEnabled?"}
    BIO -->|Yes| FINGER["Native Fingerprint Prompt"]
    BIO -->|No| DASH
    LOGIN --> DASH
    FINGER --> DASH["Dashboard\n(Today's Doses, Adherence %, Low Stock)"]

    DASH --> MEDS["Medicines\n(Add / Edit / Search / Stock)"]
    DASH --> SCHED["Schedule\n(Mark Taken ✓ / Skipped ✕)"]
    DASH --> HIST["History\n(7-Day Recharts Analytics)"]
    DASH --> REFILL["Refills\n(Low-Stock Warnings + Restock)"]
    DASH --> CARE["Caregiver\n(Generate / Accept Invite Code)"]
    DASH --> AI["AI Assistant\n(Schedule + Safety Precautions)"]

    SCHED -->|Mark Taken| STOCK["Decrement Pill Stock\n& Update Adherence"]
    SCHED -->|Dose Time| LNOTIF["Local Notification Fires"]
    CARE -->|Missed Dose| PUSH["FCM Push to Caregiver"]

    subgraph OFFLINE["Offline-First Mode"]
        CACHE["Read Cached Meds & Schedules (SQLite)"]
        QUEUE["Mark Dose Offline -> Add to Sync Queue"]
        CACHE --> QUEUE
    end

    DASH -.->|No Internet| OFFLINE
    QUEUE -.->|Internet Restored| DASH
```

---

## Bounded Agentic AI Workflow (Human-in-the-Loop)

```mermaid
sequenceDiagram
    participant U as Elderly User / Caregiver
    participant UI as AI Assistant UI
    participant AI as AI Orchestrator (aiService / Gemini)
    participant TOOLS as App Tools & Safety Table
    participant DB as Schedule & Notifications

    U->>UI: "I have BP + diabetes meds. Make a simple schedule + precautions."
    UI->>AI: Send goal + conversation history
    AI->>TOOLS: get_medications()
    AI->>TOOLS: get_schedule()
    AI->>TOOLS: check_safety_concerns()
    TOOLS-->>AI: Meds (Metformin, Amlodipine, Atorvastatin) + Interaction flags
    AI-->>UI: Warm explanation ("why") + safety notes ("ask doctor/pharmacist") + AIProposalCard
    Note over UI: Nothing is saved yet — awaiting explicit approval
    U->>UI: Clicks "Approve & Set Reminders"
    UI->>DB: save_approved_reminders(proposal)
    DB-->>UI: Schedules created & local notifications scheduled
```

---

## Offline & Sync Flow

```mermaid
flowchart LR
    OPEN["App Opens"] --> NET{"Online?"}
    NET -->|Yes| FETCH["Fetch Supabase Data"] --> SAVE["Update SQLite / Local Cache"]
    NET -->|No| READ["Load Cached Meds & Schedules"]
    MARK["User Marks Dose Taken / Skipped"] --> NET2{"Online?"}
    NET2 -->|Yes| WRITE["Save to Supabase + Cache"]
    NET2 -->|No| LOCAL["Save Locally + Push to Sync Queue"]
    RECONNECT["Connection Restored"] --> SYNC["Idempotent Upsert Sync Queue -> Clear Queue"]
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS |
| **Charts & Icons** | Recharts, Lucide React, date-fns |
| **Hybrid Native Shell** | Capacitor 6 (Android) |
| **Native Plugins** | Local Notifications, Network, Splash Screen, Status Bar, Native Biometric, SQLite, Firebase Messaging |
| **Backend & Auth** | Supabase (PostgreSQL, Row-Level Security, Edge Functions) |
| **Agentic AI** | Gemini API (`gemini-3.8-flash` / `gemma-4-26b-a4b-it`) + local resilient fallback |

---

## Project Structure

```text
medicare/
├── android/                        # Generated Capacitor native Android project
├── supabase/
│   ├── migrations/001_initial.sql  # 7 PostgreSQL tables + RLS policies + indexes
│   └── functions/
│       ├── ai-assistant/           # Server-side AI orchestrator Edge Function
│       └── notification-service/   # Caregiver missed-dose FCM push Edge Function
├── src/
│   ├── components/                 # Layout, Navbar, Sidebar, DoseCard, MedicineCard, AIProposalCard, etc.
│   ├── contexts/                   # AuthContext, ThemeContext
│   ├── features/
│   │   ├── adherence/              # adherenceService.ts, useAdherence.ts
│   │   ├── ai-assistant/           # aiService.ts, useAIChat.ts
│   │   ├── caregiver/              # caregiverService.ts, useCaregiverLinks.ts
│   │   ├── medication/             # medicationService.ts, useMedications.ts
│   │   └── scheduling/             # scheduleService.ts, useSchedule.ts
│   ├── hooks/                      # useConnectivity.ts
│   ├── pages/                      # Dashboard, Medicines, Schedule, History, Refills, AIAssistant, CaregiverLink, Profile, Login, Register
│   ├── services/                   # supabase.ts, offline.ts, sync.ts, biometric.ts, notifications.ts, fcm.ts
│   └── types/                      # index.ts
├── capacitor.config.ts
├── .env.example
└── package.json
```

---

## Getting Started

### 1. Install Dependencies
```bash
cd medicare
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and add your keys:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_GEMINI_API_KEY=your-gemini-api-key
```
> **Note:** MediCare also works in **offline/demo mode** out of the box if Supabase isn't configured yet, and you can paste a Gemini API key directly in the AI Assistant UI.

### 3. Run Web App
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Build & Run Native Android App
```bash
npm run build
npx cap sync android
npx cap open android
```

---

## Demo Walkthrough

1. **Login / Biometrics:** Sign in on `/login` (or use **Biometric Fingerprint Login**).
2. **Medicine Cabinet:** View seeded elderly prescriptions (`Metformin 500mg`, `Amlodipine 5mg`, `Atorvastatin 20mg`) or add a new medicine.
3. **Agentic AI Workflow:** Open **AI Assistant**, click **"Make a schedule + precautions"**, review the AI's reasoning and *"ask your doctor or pharmacist"* interaction notes, then click **Approve & Set Reminders**.
4. **Dose Tracking & Refills:** On **Dashboard** or **Schedule**, click ✓ (**Taken**) or ✕ (**Skipped**) — remaining pill stock decrements automatically and updates adherence.
5. **Caregiver & Offline:** Generate an invite code on **Caregiver**, toggle Light/Dark theme or Biometric Lock on **Profile**, and test offline mode with automatic sync on reconnect.
