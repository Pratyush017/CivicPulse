# 🛡️ CivicPulse

**Autonomous Infrastructure Triage & Gamification Platform**  
*Built for the Vibe2Ship Hackathon (June 2026)*

CivicPulse eliminates the manual bottleneck of city maintenance and infrastructure reporting. By empowering citizens to report issues via a mobile-first web app, CivicPulse utilizes Multi-AI routing (Google's Gemini 2.5 Flash and Groq's Llama 3) as an autonomous, 24/7 "City Inspector"—categorizing damage, rejecting false positives, verifying physical repairs, providing city-wide insights, and distributing community gamification points securely.

---

## 🚀 The Architecture (Key Features)

### 1. Multi-AI Routing & Automated Insights
CivicPulse isn't just a reporting tool; it's a data analytics platform.
* **AI City Insights:** A dedicated dashboard tab analyzes active city reports and provides a high-level summary, trend analysis (`improving`, `degrading`), and actionable recommendations for city administrators.
* **Intelligent Routing Engine:** 
  * The Insights Engine primarily routes text-heavy analytics tasks to **Groq (Llama 3.3 70B)** for extreme speed.
  * We built a highly resilient fallback mechanism: if Groq hits rate limits, the system seamlessly fails over to **Gemini 2.5 Flash** to guarantee 100% uptime.
* **Edge Caching for Quota Protection:** The Insights API is wrapped in a Next.js cache (`revalidate = 3600`) to aggressively save API quotas, generating insights once per hour and serving them globally at edge speeds.

### 2. The AI Triage Gate (Cost & Data Integrity)
To prevent gamification farming and database bloat, every submitted report passes through a strict multimodal triage gate using Gemini 2.5 Flash.
* **False-Positive Rejection:** The AI categorically rejects non-issues (e.g., clean roads, blank walls, random selfies).
* **Automated Cloud Cleanup:** If an image is flagged as a false positive, the Next.js backend intercepts the rejection, extracts the filename, and autonomously executes a Supabase `remove()` command to delete the junk image from the storage bucket, saving cloud costs.

### 3. Dual-Factor AI Anti-Spoofing
Verifying that a civic issue has been resolved requires strict proof to unlock "Civic Points". We utilize a two-pronged verification loop:
* **Factor A (Spatial GPS):** A Haversine algorithm calculates the distance between the original report coordinates and the verifier's active GPS location, enforcing a strict <50m bounding box.
* **Factor B (Multimodal Forensics):** Gemini 2.5 Flash analyzes `Image A` (the original damage) and `Image B` (the newly uploaded repair) side-by-side. It compares background structures, road textures, and lighting angles to mathematically verify it is the exact same physical location *and* that the repair is visually complete.

### 4. Zero-Trust Supabase Backend
This is not a public sandbox. CivicPulse is built on a hardened, production-ready database architecture:
* **Row Level Security (RLS):** Strict policies ensure users can only insert verified data via authenticated JWT tokens.
* **Server-Side RPC Gamification:** The `increment_civic_points` engine is fully detached from the frontend. Points are awarded exclusively by the secure server after AI verification passes, eliminating client-side injection attacks.
* **Crypto UUIDs:** Filenames are generated via Node's native `crypto.randomUUID()` to prevent high-concurrency overwrites.

### 5. Responsive & Native UX (Performance Optimizations)
* **Mobile-First Engine Throttling:** Heavy interactive JS physics (like Framer Motion 3D card tilts and GSAP pointer tracking) are automatically disabled on touch devices using `window.innerWidth` detectors, saving massive battery and execution time.
* **Resilient Map Navigation:** The Leaflet canvas utilizes safe DOM-settling timeouts and `try/catch` fallbacks to `map.setView()` to prevent the notorious `_leaflet_pos` layout thrashing bug during dynamic map re-renders.
* **Device-Aware Capture:** Desktop users see a seamless Drag-and-Drop zone, while mobile users get a native HTML5 camera integration (`capture="environment"`) to shoot high-res photos directly in the field.
* **Tactile UX vs Hover States:** CSS `:hover` states are explicitly stripped on mobile viewports to prevent "sticky" double-paints, relying purely on tactile `:active` states for immediate touch feedback.
* **Layout Stability:** Strict grid logic and `overflow-x-hidden` containers prevent horizontal scroll-bars or layout shifts caused by complex nested animations.
### 6. Offline-First Progressive Web App (PWA)
* **Installable PWA:** Registered via `@ducanh2912/next-pwa` with a Web App Manifest, enabling native "Add to Home Screen" on mobile devices.
* **IndexedDB Caching:** When offline, reports are cached locally via `localforage` with a typed `OfflineReportPayload` schema and synced automatically via a `useBackgroundSync` hook when connectivity is restored.

---

## 🛠️ Tech Stack

* **Frontend:** Next.js 16 (App Router), React, Tailwind CSS, shadcn/ui.
* **PWA:** `@ducanh2912/next-pwa`, `localforage` (IndexedDB).
* **Mapping:** Leaflet.js (CartoDB Dark Matter tiles).
* **Backend & Auth:** Supabase (PostgreSQL, Storage, RLS, Edge RPC).
* **AI Engine:** Google Gemini 2.5 Flash (`@google/genai`) & Groq Llama 3 (`groq-sdk`).

---

## ⚙️ Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Pratyush017/CivicPulse.git
   cd CivicPulse
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Environment Variables:**
   Create a `.env.local` file and add your keys:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   GEMINI_API_KEY=your_google_ai_key
   GROQ_API_KEY=your_groq_api_key
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

---

## 👤 Developer

* **Pratyush Raj** - *Pursuing B-Tech Information Technology @ VIT Vellore*
