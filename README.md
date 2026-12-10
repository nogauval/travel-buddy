# הטיול הגדול — Asia Backpacker PWA

A mobile-first, 100% offline-capable Progressive Web App built specifically for **iPhone Safari** (deployed on GitHub Pages) to manage a multi-month backpacking trip across **Thailand, Vietnam, Taiwan, Hong Kong, South Korea, Japan, and the Philippines**.

---

## Files Included (Upload to GitHub Pages Root)

- `index.html` — Complete UI, dark/light/auto themes, bilingual HE (RTL) / EN (LTR), IndexedDB offline persistence, Driver Mode, Document Vault, Google Sheets CSV Sync, Smart AI Paste Import, Daily Planner + Leaflet Route Map, and Gemini Spontaneous Discovery.
- `manifest.json` — Standalone iOS/PWA manifest configured for Home Screen installation.
- `sw.js` — Service Worker caching the app shell, Google Fonts, Leaflet assets, OpenStreetMap tiles (LRU offline map cache), attraction photos, and handling iOS 16.4+ PWA notifications.
- `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` — Pre-generated minimalist backpack + location-pin Home Screen icons.

---

## 1. Deploy to GitHub Pages (2 Minutes)

1. Create a new public GitHub repository (e.g., `hatiyul-hagadol`).
2. Upload all files from this folder (`index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) directly to the **root** of the `main` branch.
3. Open **Settings → Pages** in your GitHub repository.
4. Under **Build and deployment**, set **Source** to `Deploy from a branch`, select `main` and `/ (root)`, then click **Save**.
5. Within ~1 minute your PWA is live at `https://<your-username>.github.io/<repo-name>/`.

---

## 2. Install on iPhone Safari (Home Screen + Push Alerts)

1. Open your GitHub Pages URL in **Safari** on your iPhone (must be Safari, not Chrome/in-app browser).
2. Tap the **Share** icon (`⎙` / square with upward arrow) at the bottom bar.
3. Scroll down and tap **Add to Home Screen (הוסף למסך הבית)** → **Add**.
4. Launch **"הטיול הגדול"** from your iPhone Home Screen (runs full-screen without Safari toolbars).
5. To enable **iOS 16.4+ Smart Booking Alerts**, tap the **Sync/Settings (`↻`)** button in the top header → **Alerts & Backup** → **Enable Push Alerts**.

---

## 3. Connect Google Sheets Live Sync (Published CSV)

1. Open your trip spreadsheet in **Google Sheets** (you can click **Download CSV Template** inside the app's Settings modal to start with the exact schema).
2. Recommended column headers (Hebrew or English aliases are supported automatically):
   ```text
   id, type, mode, country, city, title, title_en, local_name, local_address, date, end_date, time, arrival_time, origin, destination, platform, category, opening_hours, lat, lng, status, reminder_days, notes, image_url
   ```
   - `type`: `transit` | `hotel` | `attraction`
   - `mode` (for transit): `flight` | `train` | `bus` | `ferry`
   - `country`: `Thailand` | `Vietnam` | `Taiwan` | `HongKong` | `SouthKorea` | `Japan` | `Philippines`
   - `status`: `booked` | `not_booked`
   - `date` / `end_date`: `YYYY-MM-DD`
3. In Google Sheets, go to **File → Share → Publish to web (פרסם באינטרנט)**.
4. Choose your specific sheet tab and change the format dropdown from *Web page* to **Comma-separated values (.csv)**.
5. Click **Publish** and copy the generated `...pub?output=csv` URL.
6. In the app, tap the **Sync/Settings (`↻`)** icon → **Google Sheets** tab → paste the URL → tap **Sync Now**.
   - **Non-destructive merge:** Future automatic syncs on launch will add new rows and update unmodified fields **without ever overwriting** your local edits, `"Booked / הוזמן"` checkmarks, uploaded photos, or attached vouchers.

---

## 4. Customizing the App Icon

Ready-to-use icons (`apple-touch-icon.png` at `180×180`, `icon-192.png` at `192×192`, and `icon-512.png` at `512×512`) are already included and wired into both `index.html` and `manifest.json`.
To replace them with your own custom artwork:
1. Export a square PNG (`512×512`, `192×192`, and `180×180`) with an opaque background (iOS rounds the corners automatically).
2. Overwrite `icon-512.png`, `icon-192.png`, and `apple-touch-icon.png` in your repo root.
3. Bump `APP_CACHE = 'bigtrip-app-v2'` in `sw.js` so iPhones fetch the refreshed icon immediately.
