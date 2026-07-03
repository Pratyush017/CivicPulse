# CivicPulse / CivicRadar: Empowering Communities Through Real-Time Civic Reporting

**Developer:** Pratyush Raj (VIT Vellore, B.Tech IT | Reg No: 24BIT0596)


## 1. Project Overview & The Problem
In most municipalities, reporting local issues—such as massive potholes, illegal dumping, or downed power lines—is a friction-heavy process involving outdated "311" phone systems or clunky, unresponsive web forms. This leads to civic disengagement and delayed municipal responses.

**CivicPulse** (dynamically branded as **CivicRadar** within the live UI) revolutionizes this process by providing a highly intuitive, gamified, and real-time reporting ecosystem. It empowers individuals to instantly report, categorize, and track local infrastructure issues using a premium, pitch-black aesthetic and fluid micro-animations. By replacing bureaucratic friction with a consumer-grade, highly responsive web application, CivicPulse encourages active, continuous community participation.

---

**Core Tech Stack:**
* **Frontend:** Next.js (App Router), React, Tailwind CSS v4, GSAP
* **AI & Logic:** Multi-AI Routing with Google Gemini Vision API & Groq Llama 3
* **Backend & DB:** Supabase (PostgreSQL, Edge Functions, Row Level Security)
* **Development Tools:** Antigravity IDE (AI-Assisted Workflow), Vercel Edge Network

## 2. Detailed Technical Architecture
CivicRadar operates on a modern, decoupled architecture prioritizing performance, real-time synchronization, and robust AI filtering.

### Frontend Layer (Next.js & React)
* **App Router:** Utilizes Next.js App Router for optimal Server-Side Rendering (SSR) of static layouts, while delegating complex interactive components (like the Map and Report Feed) to strictly typed Client Components.
* **Styling Engine:** Tailwind CSS v4 handles rapid utility-based styling, utilizing native CSS arbitrary variants and custom `@utility` classes for a highly optimized, zero-runtime-cost design system.
* **Geospatial Rendering:** Integrates `react-leaflet` to interface with the Leaflet.js engine. The map dynamically clusters and renders custom SVG markers natively on the HTML5 Canvas, isolated from standard DOM reflows.

### Animation Layer (GSAP)
* Rather than relying solely on CSS transitions, CivicRadar uses the **GreenSock Animation Platform (GSAP)** to orchestrate complex, multi-element timeline animations. 
* **Hardware Acceleration:** Animations manipulate the `transform` matrix via `xPercent` and `yPercent` instead of positional properties, pushing the rendering load to the GPU via `will-change: transform` to guarantee 60fps.

### AI & Data Layer (Multi-AI Routing + Supabase)
* **Intelligent Routing Engine:** CivicRadar utilizes a highly optimized `ai-router` architecture that routes multimodal/vision tasks (like fraud detection and image forensics) exclusively to **Google Gemini 2.5 Flash**, while routing high-volume text analytics (like summarizing city-wide data) to **Groq's Llama 3.3 70B** for lightning-fast inference.
* **Resilient Fallbacks & Edge Caching:** If Groq encounters rate limits, the system dynamically fails over to Gemini to guarantee 100% uptime. Expensive analytics endpoints are wrapped in Next.js edge caches (`revalidate = 3600`) to aggressively protect API quotas, running heavy AI workloads only once per hour and serving the cached JSON globally.
* **Database & Sync:** A robust PostgreSQL database hosted on Supabase stores geospatial coordinates. Real-time WebSockets instantly broadcast new verified reports to connected clients without a hard refresh.

### Security & Privacy
* **Authentication & Authorization:** Supabase Auth handles secure JWT token issuance and integrates seamless **Google OAuth Sign-In**. This provides a frictionless, single-click onboarding experience for citizens while ensuring we aren't rolling our own cryptography.
* **Cryptographic Resource Identification (Anti-Scraping):** To prevent Insecure Direct Object Reference (IDOR) attacks and malicious data scraping, the database strictly avoids sequential or timestamp-based primary keys. Every hazard report and user profile is assigned a mathematically unguessable, cryptographically generated UUID (Universally Unique Identifier) at the PostgreSQL level.
* **Row Level Security (RLS):** PostgreSQL policies (e.g., `002_add_update_policy.sql`, `005_fix_delete_policy.sql`) guarantee that users cannot mutate, update, or delete reports they do not own. This strictly prevents direct database manipulation via unauthorized API requests.
* **Data Anonymization:** The public map heavily anonymizes data. While anyone can see the hazard coordinates, severity, and photo, Personally Identifiable Information (PII) such as the reporter's identity or email is strictly isolated and hidden by the backend.
* **Frontend Throttling:** The custom `CooldownSubmitButton` imposes strict client-side state locks to prevent users from accidentally double-submitting or intentionally spamming the server with rapid-fire payloads.

---

## 3. Key Features: How They Work Under the Hood

### 🤖 Anti-Spam, Geofencing, & AI Verification
To prevent malicious actors from flooding the map with fake issues or farming gamification points, CivicRadar employs a rigorous verification pipeline at both the submission and resolution stages.
* **The Hardware Camera Lock:** To prevent users from uploading recycled gallery photos, the frontend input utilizes the native HTML5 `capture="environment"` attribute, strictly forcing mobile devices to launch the live rear camera.
* **Geofenced Resolution (Anti-Spoofing):** When a user attempts to verify a fix, the application captures their current device GPS coordinates and cross-references them against the original hazard's coordinates. If the user is outside a strict minimum physical radius (geofence) of the reported issue, the resolution upload is automatically rejected. This completely eliminates remote spoofing.
* **The Prompting Architecture (Gemini Integration):** The captured image payload is passed directly to **Google's Gemini Vision model** alongside a strict system prompt. The prompt is engineered to instruct Gemini to act as a municipal inspector: *"Analyze the following image. 1. Verify it depicts a legitimate civic infrastructure issue. 2. Check for signs of digital manipulation. 3. Output a strictly formatted JSON payload containing 'is_valid' (boolean) and a 'suggested_severity' (1-5)."*
* **The Filter Logic:** If the AI returns `is_valid: false`, the submission is instantly rejected. If valid, the AI's suggested severity score is attached to the payload, ensuring accurate categorization before it reaches human dispatchers.

### 📍 Dynamic Severity Mapping
When a verified report is loaded from Supabase, it carries its AI-assigned or user-confirmed `severity_score` (1 to 5). 
* **The Logic:** The `LeafletMap` component intercepts the rendering pipeline to dynamically assign custom SVG marker configurations and hex codes based on the severity. 
* **Tactile Filtering & Animation:** The map includes an overlaid `Dock` component that acts as a filter. When a user toggles a specific severity level (Low, Medium, or Critical), it triggers a time-bound animation. The targeted SVG map markers instantly enlarge and blink for several seconds to draw the user's eye, before settling into a persistent, emphasized state while non-relevant markers are dimmed.

### 🗺️ One-Click Navigation & Routing
To bridge the gap between digital reporting and physical resolution, the application integrates direct geospatial routing.
* **External Maps Handoff:** Every verified report card features a dedicated "Navigate" action. This securely passes the hazard's exact latitude and longitude coordinates into the user's native Google Maps application, generating instant turn-by-turn directions from their current location to the site of the issue.

### ⚡ The Real-Time Report Feed & Resolution Tracking
A perfectly synced sidebar feed provides a timeline of community reports, functioning as a transparent ledger of civic progress.
* **Active vs. Resolved State Toggling:** To maintain historical transparency, resolved issues are never hard-deleted from the database. Instead, the UI features a seamless toggle between "Active" and "Resolved" lists. When an issue is verified as fixed, its database state transitions and it instantly migrates to the Resolved tab. This allows users and city officials to track community improvements side-by-side with ongoing hazards.
* **The Layout Logic:** Built with a hybrid CSS Grid and Flexbox layout, the feed is fully responsive. On mobile, it utilizes CSS Grid `place-items: center` to ensure mathematical centering of complex staggered buttons, entirely avoiding flexbox layout shifts caused by hidden accessibility text nodes.
* **Interactive Geospatial Fly-To:** The feed and map are deeply interconnected. Clicking on any issue card within the feed triggers a programmatic GSAP/Leaflet map event. The camera instantly zooms to the hazard's exact coordinates and opens a dynamic dialogue box overlay, rendering the physical photo alongside the full AI-generated structural summary.

### 🎨 Premium "Vibe" & Glassmorphism UI
* **Dynamic Kinetic Branding:** The interface features a meticulously crafted dark mode (`#0a0f1a` background) complete with a dynamic, state-driven logo. The primary header continuously cycles between "CivicPulse" and "CivicRadar" using hardware-accelerated CSS keyframes, reinforcing the live-monitoring aesthetic of the application.
* **Mobile-First Micro-Layouts:** The header and controls utilize responsive Tailwind breakpoints (`hidden sm:block`, `hidden md:block`) to surgically strip away text overhead (like user display names and secondary subtitles) on mobile screens. The primary reporting trigger seamlessly collapses into an intuitive, icon-only action button, completely eliminating horizontal layout collisions on smaller viewports.
* **Bespoke Mobile View & Viewport Toggles:** Recognizing that mobile and desktop require fundamentally different spatial handling, the mobile view was engineered independently to guarantee an un-cramped, native-app feel. The UI features a fluid toggle switch at the bottom of the screen, allowing users to seamlessly swap the main viewport between the Geospatial Map and the active Report Feed. This is paired with a blur-backed (`backdrop-blur-md`) interactive filter toggle for localized triage.
* **Dynamic Feedback:** We utilize custom components like `BorderGlow` that track hover states to inject dynamic, animated gradient cones. This provides highly tactile feedback for interactive elements.
* **Mobile-Optimized Bubble Menu & Triage Filters:** On mobile viewports, the UI features a collapsible, floating bubble menu to maximize screen real estate. This serves a dual purpose: providing access to an integrated User Guide side-panel for non-technical citizens, and acting as the primary state filter (Active, Resolved, Attention, Critical) mirroring the desktop layout.
* **Tactile Animation Feedback:** When a user toggles one of these filter states via the mobile bubble menu, the application executes a targeted GSAP timeline. The corresponding report cards instantly receive a dynamic border-glow animation for 1-2 seconds. This provides immediate, highly tactile visual confirmation of the filter action without permanently cluttering the viewport or requiring a full DOM re-render.

### 📊 AI Automated City Insights
CivicRadar isn't just a reporting tool; it's a data analytics platform.
* **The Dashboard Tab:** The UI features a dedicated "✨ INSIGHTS" navigation tab that seamlessly replaces the report feed with a beautifully glassmorphic dashboard.
* **Actionable Intelligence:** Our AI ingests the latest 100 active reports, analyzing categories, severities, and text descriptions to output a high-level summary of the city's infrastructure health. It provides a macro trend indicator (e.g., `improving`, `degrading`) and the top 3 actionable recommendations for city administrators.

### 🏆 Gamification Schema
CivicRadar incorporates a gamified trust system handled entirely at the database level.
* **The Logic:** The `003_gamification_schema.sql` establishes a relational reputation model. When users submit accurate reports that get marked as "Resolved" by authorities, an SQL trigger increments their internal trust score. High-trust users bypass certain cooldown restrictions.

### 🚀 Performance & UX Optimizations
* **Mobile-First Engine Throttling:** Heavy interactive JS physics (like Framer Motion 3D card tilts and GSAP pointer tracking) are automatically disabled on touch devices using `window.innerWidth` detectors, saving massive battery and execution time.
* **Resilient Map Navigation:** The Leaflet canvas utilizes safe DOM-settling timeouts and `try/catch` fallbacks to `map.setView()` to prevent layout thrashing bugs during dynamic map re-renders.
* **Tactile UX vs Hover States:** CSS `:hover` states are explicitly stripped on mobile viewports to prevent "sticky" double-paints, relying purely on tactile `:active` states for immediate touch feedback.
* **Layout Stability:** Strict grid logic and `overflow-x-hidden` containers prevent horizontal scroll-bars or layout shifts caused by complex nested animations.

---

## 4. Key Benefits

> [!TIP]
> **Community-Driven Resolution**
> By making reporting frictionless and visually rewarding, CivicRadar drastically increases the volume of actionable data provided to city planners and maintenance crews.

* **Frictionless UX:** The mobile-first design guarantees that a citizen can report an issue in under 30 seconds directly from the street.
* **Zero Noise:** The hardware camera lock and AI verification pipeline ensure dispatchers aren't wasting time sorting through fake reports or internet memes.
* **Triage & Dispatch Efficiency:** The automated Severity Scale allows municipal workers to visually prioritize critical hazards instantly via the map overlay, while the one-click Google Maps integration ensures maintenance crews can route directly to the exact coordinates without manual data entry.

---

## 5. Current Flaws & Architectural Limitations

> [!WARNING]
> **Client-Side DOM Overhead**
> While GSAP is powerful, binding complex `useLayoutEffect` animations to deeply nested React components can cause React's Virtual DOM to fight with GSAP's direct DOM mutations. This required precise architectural workarounds to prevent layout tearing.

* **Dependence on Network Connectivity:** The app currently relies heavily on Supabase WebSockets. Without optimistic UI updates and local IndexedDB caching, a user reporting a pothole in a cellular dead zone will experience a failed submission.
* **Lack of EXIF Metadata Validation:** We initially planned to extract hidden GPS coordinates and timestamps natively from image EXIF data for bulletproof location verification. However, securely stripping and parsing EXIF data on the backend introduced too much complexity for the hackathon deadline, making our live-capture and AI forensic route a much more efficient compromise.
* **AI Hallucinations:** While the multimodal prompt is highly restrictive, Vision models can occasionally be tricked by complex shadows or unusual angles, leading to false negatives (rejecting a real pothole).
* **Mapping API Rate Limits:** Relying on third-party tile servers for Leaflet mapping can incur significant costs or rate-limiting if the app scales rapidly.

---

## 6. AI-Augmented Development Workflow

To meet the strict hackathon deadline without compromising on design or architecture, CivicRadar was developed using an AI-augmented workflow.
* **Antigravity IDE:** Utilized as the primary development environment to accelerate boilerplate generation, rapidly prototype Tailwind CSS micro-layouts, and manage complex component refactoring.
* **Human-in-the-Loop Engineering:** While Antigravity handled rapid syntax generation, all core system architecture—including the Supabase Row Level Security policies, the Gemini Vision multimodal prompting, and the GSAP hardware-accelerated animations—was strictly engineered and orchestrated by the developer. 

---

## 7. The Database Layer: Timestamp Tracking (Gamified Security)

CivicRadar employs a bespoke, gamified approach to API rate limiting that is deeply integrated into the relational database architecture, circumventing the need for expensive third-party Redis clusters.
* **The Logic:** We added a `last_submission_at` timestamp directly to the `profiles` table. Every incoming API request (whether a new report or a verification attempt) triggers a fast database fetch. The server dynamically checks this timestamp against `Date.now()`.
* **Dynamic Trust Thresholds:** Instead of a static cooldown for all users, the system checks the user's `civic_points` trust score. If a user is brand new (under 50 points), they are locked to a strict 60-second cooldown to prevent spam. If the user is a high-trust community member (>50 points), the cooldown dynamically drops to 10 seconds.
* **The Benefit:** If the threshold is violated, the API instantly returns a `429 Too Many Requests` status, aborting before any expensive Gemini Vision API calls or Supabase Storage image uploads can occur. This directly binds backend security with user-facing gamification.

### How to Test Gamified Security Live
1. **Submit a Baseline Report:** Submit an issue via the dashboard. Your account receives a `last_submission_at` timestamp.
2. **Trigger the Anti-Spam Lock:** Immediately attempt to submit a second report. If your account holds < 50 points, the API enforces a 60-second cooldown and intercepts the frontend, displaying a `429 Rate limit exceeded` toast error before any AI routing triggers.
3. **Trigger the High-Trust Bypass:** In the database, manually alter your `profiles.civic_points` to > 50. Attempt back-to-back submissions again. The system dynamically reads your high trust score and grants you the VIP 10-second cooldown tier, successfully processing the subsequent upload.

---

## 8. Offline-First Progressive Web App (PWA)

CivicRadar is architected as a fully installable Progressive Web App using `@ducanh2912/next-pwa` and `localforage`.

* **Service Worker Registration:** A production-only service worker (`next-pwa`) is registered via the Web App Manifest, enabling the app to be installed natively on mobile devices (Add to Home Screen) with a standalone dark-themed shell (`#0f1117`).
* **IndexedDB Report Caching:** When a user submits a report while offline (detected via `navigator.onLine`), the frontend converts the image to Base64, packages the full payload into a strictly typed `OfflineReportPayload` interface, and saves it to IndexedDB via `localforage.setItem()`. The user sees a "📡 Saved offline" success toast—not an error.
* **Background Sync Engine (`useBackgroundSync` hook):** A custom React hook listens for the browser's `online` event. When connectivity is restored, it silently iterates through all pending IndexedDB entries (keyed by `report_` prefix), reconstructs `FormData` payloads, and `POST`s them to `/api/report`. On `200`, the item is removed from the cache. On `401` (expired auth), the queue pauses. On `5xx`, items are left for the next reconnection cycle.
* **Resilient Header Indicator:** The dashboard header renders an amber pulsing "Syncing..." or "N pending" badge whenever the offline queue has items, providing transparent feedback without disrupting the core UI.

### How to Test Offline Submissions
1. **Build for production:** `npm run build && npm start` (Service Worker only activates in production).
2. **Open DevTools → Network → toggle "Offline".**
3. **Submit a report.** The toast should read "📡 Saved offline — will sync automatically."
4. **Toggle back to Online.** The sync engine auto-flushes and the report appears in the feed.

---

## 9. Future Roadmap

1. **Native EXIF Data Extraction:** Build a secure edge function to parse image EXIF metadata (GPS coords, timestamps) to prevent users from uploading old photos from their camera roll and claiming them as real-time issues.
2. **Optimistic UI:** Rewrite the submission flow to immediately render the new report on the map locally, rolling it back seamlessly if the Supabase backend or AI verification rejects the payload.
3. **Municipal Dashboard:** Build a dedicated, data-dense React portal specifically for city officials to manage dispatching, view heatmaps of recurring issues, and export automated compliance reports.
