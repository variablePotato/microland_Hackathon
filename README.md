# MediCare — Medicine Companion for Elderly

> Hybrid Mobile & Web Application with Bounded Agentic AI built with React + Capacitor + Supabase.

## 🚀 Key Features

1. **Hybrid Architecture (Capacitor + WebView)**:
   - Single React codebase deployed as Web application and Native Android APK shell.
2. **Native Mobile Features**:
   - **Biometric Login**: Fingerprint recognition via `@capgo/capacitor-native-biometric`.
   - **Local Notifications**: Scheduled medicine alerts with meal relations via `@capacitor/local-notifications`.
   - **Offline Mode & Sync**: Local storage + SQLite caching with an idempotent sync queue.
   - **Light / Dark Themes**: Native theme-adaptive and user-customizable visual modes.
3. **Bounded Agentic AI Workflow**:
   - Understands user's health goals (e.g., *"I have BP + diabetes meds. Make a simple schedule + precautions"*).
   - Retrieves active medications and dosage from system.
   - Cross-checks with safety interaction database for drug-drug adverse interactions.
   - Proposes tailored times, meal relationships, and warnings.
   - **Human-in-the-Loop**: Explains rationale and explicitly awaits user approval before committing reminders to the schedule.

## 🛠️ Run Locally

```bash
cd medicare
npm install
npm run dev
```

For Android native build:
```bash
npm run build
npx cap add android
npx cap sync
npx cap open android
```
