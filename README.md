<div align="center">

<img src="./public/logo.jpg" alt="ComicCompressor logo" width="128" />

# ComicCompressor

### Compress entire image batches to an exact combined size — 100% in your browser.

Upload 50 photos, type **2 MB**, and get a verified result. No servers. No uploads. No quality surprises.

![Version](https://img.shields.io/badge/version-1.0.0-0d84a3?style=flat-square)
![React](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?style=flat-square&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-b81e8d?style=flat-square)
![Privacy](https://img.shields.io/badge/privacy-100%25--local-10b981?style=flat-square)
![Visitors](https://komarev.com/ghpvc/?username=Uganesh1-comic-compressor&label=Visitors&style=flat-square&color=b81e8d)
![Stars](https://img.shields.io/github/stars/Uganesh1/ComicCompressor?style=flat-square&color=f59e0b)
![Forks](https://img.shields.io/github/forks/Uganesh1/ComicCompressor?style=flat-square&color=0d84a3)

### 🌐 [**Live Demo → comiccompressor.vercel.app**](https://comiccompressor.vercel.app/)

[Report a Bug](https://github.com/Uganesh1/ComicCompressor/issues) · [Request a Feature](https://github.com/Uganesh1/ComicCompressor/issues) · [Contribute](#-contributing)

</div>

---

## 🌟 What is ComicCompressor?

**ComicCompressor** is a free, open-source, client-side batch image compressor. Most tools compress one file at a time or force you to guess a quality number. ComicCompressor lets you set a **combined target for the whole batch** — say `2 MB` for 10 photos totalling 50 MB — then plans a budget for every image, encodes each file **exactly once** on parallel Web Workers, and shows you the **measured** result.

Then it does something most compressors don't: it lets you **verify the quality with your own eyes** using a draggable comparison lens, synced zoom, and an amplified pixel-difference heatmap.

> **Everything runs locally.** Your images never leave your device — not to a server, not to an API, not to storage.

**Try it now:** [comiccompressor.vercel.app](https://comiccompressor.vercel.app/) — no install, no sign-up.

**Perfect for:** portfolio uploads, email attachments, form size limits, CMS media libraries, e-commerce product photos, and any "your file must be under X MB" situation.

---

## 📑 Table of Contents

- [Features](#-features)
- [Screenshots](#-screenshots)
- [Quick Start](#-quick-start)
- [How to Use](#-how-to-use)
- [Keyboard Shortcuts](#-keyboard-shortcuts)
- [How the Engine Works](#-how-the-engine-works)
- [Defaults & Limits](#-defaults--limits)
- [Project Structure](#-project-structure)
- [Tech Stack](#-tech-stack)
- [Browser Support](#-browser-support)
- [Privacy & Security](#-privacy--security)
- [Deploy to Vercel](#-deploy-to-vercel)
- [Other Hosts](#-other-hosts)
- [Troubleshooting](#-troubleshooting)
- [Performance Tips](#-performance-tips)
- [FAQ](#-faq)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Branding & Customization](#-branding--customization)
- [License](#-license)

---

## ✨ Features

### 🧭 Three-screen workflow
| Step | Screen | What you do |
|:--:|---|---|
| **1** | **Upload** | Drag & drop, browse, paste from clipboard, or load a generated sample batch. |
| **2** | **Configure** | See every image with its allocated budget. Pick mode, quality, format. Watch the live estimate. |
| **3** | **Compress** | Watch the shine-ring loader, two engine lanes, and a live dashboard. Download files as they finish. |

### ⚙️ Compression engine
- **Single pass** — every image is encoded **once**. No slow re-compression loops.
- **Exactly 2 parallel lanes** on persistent `OffscreenCanvas` Web Workers.
- **Auto mode** (default) — smart quality at full resolution. Fastest path, no input needed.
- **Target mode** (optional) — type a combined **KB / MB** size; budgets are split per image *before* encoding.
- **Water-filling** — as lanes finish, remaining budget adapts to real measured bytes. Finished files are never touched again.
- **Content-aware planning** — a detail score from each thumbnail shapes the quality/size prediction.
- **Smart resize** — dimensions shrink only *after* the quality floor is reached. Aspect ratio always preserved.
- **Already-optimal detection** — if re-encoding would grow a file, the original is kept untouched.
- **Triple fallback chain** — OffscreenCanvas worker → main-thread canvas → `browser-image-compression`.

### 🔍 Quality lens (the fun part)
Click **any finished image** to open the lens:
- **Slider view** — drag the bar to sweep original ↔ compressed.
- **Side-by-side** — synced zoom & pan across both panels.
- **Diff heat** — amplified pixel-difference heatmap with a ×1–×12 slider plus mean/max error readout.
- **Zoom 1×–6×** — scroll wheel or buttons, drag to pan, double-click to reset.
- **Walk the batch** with ← / → without ever closing the lens.

### 🎛️ Control & convenience
- **Formats:** Auto (WebP when supported) · Original · WebP · JPG · PNG.
- **Transparency aware** — alpha is detected and preserved; JPG flattens onto white *with a warning*.
- **Protect lock** — mark any image so it is never compressed.
- **Undo** after remove or clear-all.
- **Search, filter chips, and sorting** on both the queue and the results.
- **Cancel anytime** — completed files are kept and downloadable.
- **Tighten & re-run** — one click if a single pass landed above your target.

### 📦 Export
- **ZIP download** with safe filename de-duplication and a detailed `compression-report.txt`.
- **Individual downloads** the moment each file finishes — even mid-run.
- **Copy summary** to clipboard for emails, tickets, or changelogs.

---

## 📸 Screenshots

<!-- Add your images to docs/screenshots/ and they will render automatically -->

| Upload | Configure |
|:--:|:--:|
| ![Upload screen](docs/screenshots/upload.png) | ![Configure screen](docs/screenshots/configure.png) |

| Compressing | Quality lens |
|:--:|:--:|
| ![Processing screen](docs/screenshots/processing.png) | ![Quality lens](docs/screenshots/lens.png) |

---

## 🚀 Quick Start

### Prerequisites

| Requirement | Version |
|---|---|
| **Node.js** | `20.19+` or `22.12+` (Vite 7 requirement) — **22 LTS recommended** |
| **npm** | `9+` (or pnpm / yarn / bun) |
| **Browser** | Any modern browser (see [Browser Support](#-browser-support)) |

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Uganesh1/ComicCompressor.git
cd ComicCompressor

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
```

Open the printed URL — usually **http://localhost:5173** 🎉

> Just want to use it? Skip the install and open the **[live demo](https://comiccompressor.vercel.app/)**.

### Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Serve the production build locally to verify it |
| `npm run lint` | Run ESLint *(if configured in your template)* |

```bash
# Always sanity-check the production build before deploying
npm run build && npm run preview
```

> **No environment variables. No API keys. No backend.** Clone → install → run.

---

## 📖 How to Use

### Step 1 — Upload
Drop images onto the drop zone, click **Browse files**, paste from your clipboard (`Ctrl/Cmd + V`), or hit **Try sample images** to generate a demo batch locally.

- Accepted: **JPG · JPEG · PNG · WEBP**
- Limits: **100 images**, **80 MB** per file
- Duplicates and unsupported files are skipped with a clear notice

The app advances to the configure screen automatically.

### Step 2 — Configure
Every uploaded image appears with its dimensions, size, and (in target mode) its **allocated budget bar**.

| Control | What it does |
|---|---|
| **Auto / Target size** | Auto = fastest smart compression. Target = type an exact combined KB/MB. |
| **Quality bar** | In Auto: the encode quality. In Target: the **minimum floor** the planner will never go below. |
| **Output format** | Auto · Original · WebP · JPG · PNG |
| **Smart resize** | Allow dimension reduction after the quality floor is hit (target mode). |
| **🔒 Protect** | Lock an image so it is never compressed. |
| **Search / filter / sort** | Find files fast in big batches. |

The **Estimated output** card shows a live prediction and range. Press **Compress**.

### Step 3 — Compress
Watch the progress ring, the two engine lanes (A / B), and the live dashboard: original size, target, output so far, bytes saved, speed, elapsed time, and ETA.

- **Download any finished image immediately** — no need to wait for the batch.
- **Click a finished image** to open the quality lens.
- **Cancel** anytime; completed work is preserved.
- When the batch finishes: **Download ZIP**, **Run again**, **Tighten & re-run**, or **Adjust settings**.

### Step 4 — Verify with the lens
Drag the split bar. Scroll to zoom into the pixels. Press **D** for the diff heatmap and raise the amplification to see exactly where compression spent its bytes. Bright edges = detail changed. Dark flat areas = the saving was nearly free.

---

## ⌨️ Keyboard Shortcuts

Available while the quality lens is open:

| Key | Action |
|---|---|
| `Esc` | Close the lens |
| `←` / `→` | Previous / next image |
| `[` / `]` | Nudge the comparison bar |
| `+` / `-` | Zoom in / out |
| `0` or double-click | Reset zoom, pan, and bar position |
| `S` | Slider view |
| `B` | Side-by-side view |
| `D` | Diff heat view |
| `←` / `→` on the handle | Move the bar (`Shift` = larger steps) |
| `Home` / `End` on the handle | Jump the bar to 0% / 100% |
| Mouse wheel | Zoom at any time |
| Drag | Move the bar at 1× · pan when zoomed |

---

## 🧠 How the Engine Works

```
Upload → read dimensions + alpha + detail score → build tiny thumbnails
   ↓
Plan a budget for every image  (proportional to original size × 0.94 safety margin)
   ↓
Convert budget → quality + scale using format gain and image detail
   ↓
Encode on 2 parallel worker lanes  (ONE encode per image, always from the original)
   ↓
Measure real Blob sizes → water-fill the remaining budget for queued images
   ↓
Verify Σ output ≤ target → report honestly
```

1. **Budgets are decided up front.** No trial encodes, no guess-and-check loops.
2. **Each image is encoded exactly once**, always from the original file — never from an already-compressed result.
3. **Water-filling:** when a lane finishes, the remaining target is redistributed using *measured* bytes, so later images adapt automatically.
4. **Quality first, pixels second.** Quality descends toward your floor; only then does smart resize reduce dimensions.
5. **Verification is real.** "Target achieved" appears only when the summed size of the actual output files is `≤` your target.

### Auto vs Target

| | **Auto** (default) | **Target** |
|---|---|---|
| Input needed | None | Combined KB / MB |
| Quality | Exactly your slider value | Planner-chosen, never below your floor |
| Dimensions | Always preserved | Preserved unless smart resize is needed |
| Best for | "Make these smaller, fast" | "This upload must be under 2 MB" |

> ⚠️ **Honest by design.** A single pass is an *estimate*. If the result lands above your target, the UI says so, shows the overshoot, and offers **Tighten & re-run**. It will never silently destroy quality or falsely claim success.

> 📦 **The target applies to the sum of the image files, not the ZIP.** ZIP metadata adds a small overhead, which is always displayed separately.

---

## 🔧 Defaults & Limits

| Setting | Default | Where to change |
|---|---|---|
| Parallel lanes | `2` | `compressionEngine.js` → `Promise.all([lane(0), lane(1)])` |
| Default quality | `75%` | `imageCompressionUtils.js` → `DEFAULT_SETTINGS` |
| Quality range | `10–95%` | `ConfigureScreen.jsx` → quality input |
| Budget safety margin | `0.94` | `compressionEngine.js` → budget calculation |
| Minimum scale | `0.30` | `compressionEngine.js` → `decidePlan()` |
| Max files | `100` | `imageCompressionUtils.js` → `MAX_FILES` |
| Max file size | `80 MB` | `imageCompressionUtils.js` → `MAX_FILE_BYTES` |
| Thumbnail size | `220 px` | `imageCompressionUtils.js` → `readImageMeta()` |
| Lens zoom range | `1×–6×` | `ImageComparison.jsx` → `MIN_ZOOM` / `MAX_ZOOM` |
| Diff resolution cap | `1400 px` | `ImageComparison.jsx` → `DIFF_CAP` |
| Diff amplification | `×1–×12` | `ImageComparison.jsx` → amp slider |
| Worker timeout | `60 s` | `compressionEngine.js` → `createEncoderPool()` |

---

## 📁 Project Structure

```
ComicCompressor/
├── public/
│   ├── logo.jpg                       # Logo — README + favicon + app header
│   └── og-image.png                   # Social / link preview (optional)
├── docs/
│   └── screenshots/                   # README images
│       ├── upload.png
│       ├── configure.png
│       ├── processing.png
│       └── lens.png
├── index.html                         # Title, meta, favicon
├── vite.config.js                     # React + Tailwind v4 plugins
├── vercel.json                        # Deployment config
├── package.json
└── src/
    ├── main.jsx                       # Entry point
    ├── App.jsx                        # Mounts <ImageCompressor />
    ├── index.css                      # Tailwind v4 theme tokens + animations
    ├── utils/
    │   ├── imageCompressionUtils.js   # Formats, meta reading, ZIP, samples, reports
    │   └── compressionEngine.js       # Planner, worker pool, 2-lane scheduler
    └── components/
        └── image-compressor/
            ├── ImageCompressor.jsx    # Orchestrator: state, steps, toasts, undo
            ├── UploadScreen.jsx       # Screen 1 — drag & drop
            ├── ConfigureScreen.jsx    # Screen 2 — images + settings + estimate
            ├── ProcessingScreen.jsx   # Screen 3 — loader, lanes, dashboard, results
            ├── ImageComparison.jsx    # Quality lens: slider / split / diff / zoom
            └── ui.jsx                 # Cards, chips, stats, gauge, stepper, toasts
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| UI | **React 19** | Functional components + hooks |
| Styling | **Tailwind CSS v4** | `@theme` tokens, zero extra CSS frameworks |
| Build | **Vite 7** | Instant HMR, optimized static build |
| Language | **JavaScript** | No TypeScript required |
| Icons | **lucide-react** | Consistent icon set |
| Encoding | **OffscreenCanvas + Web Workers** | Off-main-thread, non-blocking |
| Fallback encoder | **browser-image-compression** | Resilience on older browsers |
| Archiving | **JSZip** | ZIP generation with progress |
| Downloads | **file-saver** | Reliable file saving |

```bash
# Dependencies used by this project
npm install browser-image-compression jszip file-saver lucide-react
npm install -D tailwindcss @tailwindcss/vite
```

Tailwind v4 needs **no `tailwind.config.js`** — all design tokens live in the `@theme` block inside `src/index.css`.

---

## 🌐 Browser Support

| Browser | Engine | Notes |
|---|---|---|
| **Chrome / Edge 105+** | ✅ Worker encoders | Full experience |
| **Firefox 105+** | ✅ Worker encoders | Full experience |
| **Safari 16.4+** | ✅ Worker encoders | Safari cannot **encode** WebP → automatic JPG/PNG fallback (reported in the UI) |
| **Older browsers** | ⚠️ Main-thread canvas | Automatic fallback, then `browser-image-compression` |

**Required APIs:** `createImageBitmap`, `Canvas.toBlob`, `Worker`.
**Optional (fast path):** `OffscreenCanvas.convertToBlob`.

---

## 🔒 Privacy & Security

- ✅ **Zero uploads** — images are processed by your own browser.
- ✅ **Zero analytics, cookies, or tracking.**
- ✅ **Zero persistence** — nothing is written to `localStorage`, `IndexedDB`, or disk.
- ✅ **Memory safe** — object URLs are revoked on removal, cancel, navigation, and unmount; workers are terminated when a run ends.
- ✅ **Small memory footprint** — lists use ≤220 px thumbnails; full-resolution decodes happen only inside the lens, one image at a time.

You can verify all of this in your browser's Network tab: after the page loads, **no image data ever leaves the device**.

---

## ▲ Deploy to Vercel

ComicCompressor is a **static single-page app** — it deploys perfectly on Vercel's free Hobby tier. No serverless functions, no environment variables.

> ✅ **Already live at [comiccompressor.vercel.app](https://comiccompressor.vercel.app/)** — the steps below let you deploy your own fork.

### Option A — Dashboard (recommended)

1. Push your repository to GitHub / GitLab / Bitbucket.
2. Go to **[vercel.com/new](https://vercel.com/new)** and **Import** the repository.
3. Vercel auto-detects **Vite**. Confirm these settings:

   | Setting | Value |
   |---|---|
   | **Framework Preset** | `Vite` |
   | **Build Command** | `npm run build` |
   | **Output Directory** | `dist` |
   | **Install Command** | `npm install` |
   | **Node.js Version** | `22.x` (Settings → General) |
   | **Environment Variables** | *none required* |

4. Click **Deploy**. Your app is live in ~30 seconds. 🎉
5. Copy the URL into the **Live Demo** link at the top of this README.

### Option B — Vercel CLI

```bash
# Install the CLI once
npm i -g vercel

# Log in
vercel login

# Deploy a preview build
vercel

# Deploy to production
vercel --prod
```

### `vercel.json`

Commit this file at the project root for consistent builds and SPA routing:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "installCommand": "npm install",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### Deployment notes

- **Node version matters.** If the build fails with an engine error, set Node to `22.x` in *Project Settings → General*.
- **Strict CSP?** Workers are created from Blob URLs. If you add a Content-Security-Policy, allow `worker-src blob:` and `img-src blob: data:`.
- **Custom domain:** add it under *Project Settings → Domains* — HTTPS is automatic (needed for clipboard copy).

---

## 🌍 Other Hosts

| Host | Configuration |
|---|---|
| **Netlify** | Build `npm run build` · Publish `dist` · add `public/_redirects` with `/* /index.html 200` |
| **Cloudflare Pages** | Build `npm run build` · Output `dist` |
| **GitHub Pages** | Set `base: './'` in `vite.config.js`, then publish `dist` |
| **Any static host / Nginx** | Upload the contents of `dist/` |

---

## 🧯 Troubleshooting

| Symptom | Cause & fix |
|---|---|
| Output landed **above** the target | Single-pass estimation. Click **Tighten & re-run** or lower the quality floor. Nothing is re-compressed automatically. |
| Output is **JPG/PNG instead of WebP** | Safari cannot encode WebP. The fallback is automatic and reported in the warnings panel. |
| **"alpha → white" warning** | JPG cannot store transparency. Use WebP / PNG / Auto, or 🔒 protect the image. |
| **PNG output barely shrinks** | PNG is lossless — quality has no effect. Enable smart resize or switch to WebP. |
| **Compress button is disabled** | Files are still being read, the queue is empty, or the target input is invalid. The reason is printed under the button. |
| **Copy summary fails** | `navigator.clipboard` requires a secure context (HTTPS or `localhost`). |
| **Workers blocked by CSP** | The engine automatically falls back to main-thread encoding. Allow `worker-src blob:` to restore the fast path. |
| **A file is skipped on upload** | Unsupported type, empty file, over 80 MB, or a duplicate of one already queued. |
| **Build fails on Vercel** | Set Node.js to `22.x` and confirm the output directory is `dist`. |

---

## ⚡ Performance Tips

- **Auto mode is the fastest path** — one encode per image at full resolution.
- **WebP** typically produces the smallest files at equivalent quality.
- **Protect** logos, screenshots, and text-heavy graphics — they often compress poorly and are better kept untouched.
- For **very large panoramas**, run 10–20 files per batch to keep memory comfortable.
- The queue renders **tiny thumbnails**, so 100 images stay smooth even on modest hardware.

---

## ❓ FAQ

**Do my images get uploaded anywhere?**
No. Compression happens in Web Workers on your machine. Open the Network tab and watch — nothing is sent.

**Why can the result exceed my target?**
Because the engine deliberately encodes each image only once for speed. It reports the truth and offers a one-click tighten instead of silently looping or destroying quality.

**Why is my ZIP slightly bigger than the reported total?**
The target measures the sum of the image files. ZIP metadata adds a small overhead, shown separately in the UI.

**Does it keep transparency?**
Yes — alpha is detected on upload and preserved in WebP and PNG. Only an explicit JPG conversion flattens it, and you are warned first.

**Can I use it offline?**
Once the page is loaded, all processing is local. Disconnect your network and compress away.

**Is there a file-count limit?**
100 images per batch and 80 MB per file by default — both are single constants you can change.

---

## 🗺️ Roadmap

Ideas and contributions welcome:

- [ ] AVIF output (where the browser supports encoding)
- [ ] Optional per-image quality overrides
- [ ] Drag-to-reorder the compression queue
- [ ] PWA / installable offline mode
- [ ] Additional languages (i18n)
- [ ] Optional multi-pass "exact target" mode for users who prefer precision over speed

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

```bash
# Fork on GitHub, then:
git clone https://github.com/Uganesh1/ComicCompressor.git
cd ComicCompressor
npm install
git checkout -b feature/my-improvement
npm run dev

# Before opening a PR:
npm run build
```

**Guidelines**
- Keep it **client-side only** — no backends, no external image APIs.
- Match the existing style: functional components, hooks, plain JavaScript, Tailwind utilities.
- Never report a target as achieved without verifying real byte sizes.
- Revoke any object URL you create.
- Update this README if you change behavior, defaults, or shortcuts.

Open issues and PRs at **[github.com/Uganesh1/ComicCompressor](https://github.com/Uganesh1/ComicCompressor)**.

---

## 🎨 Branding & Customization

All brand touchpoints are isolated — easy to fork and rebrand:

| Asset | Location |
|---|---|
| Page title, meta, favicon | `index.html` |
| Header logo + wordmark | `src/components/image-compressor/ImageCompressor.jsx` |
| Footer brand line | `src/components/image-compressor/ImageCompressor.jsx` |
| Intro paragraph | `src/components/image-compressor/UploadScreen.jsx` |
| ZIP report header | `imageCompressionUtils.js` → `buildReport()` |
| Clipboard summary header | `imageCompressionUtils.js` → `buildSummaryText()` |
| ZIP filename prefix | `imageCompressionUtils.js` → `zipFileName()` |
| Sample badge artwork | `imageCompressionUtils.js` → `renderLogo()` |
| README + favicon + header logo | `public/logo.jpg` |
| Colors, fonts, animations | `src/index.css` → `@theme` block |

Internal CSS classes and element ids use a `pp-` prefix — they are purely internal and safe to leave unchanged.

---

## 📄 License

Released under the **MIT License** — free for personal and commercial use.
See [LICENSE](LICENSE) for the full text.

---

## 🙏 Acknowledgements

- [browser-image-compression](https://github.com/Donaldcwl/browser-image-compression) — resilient fallback encoding
- [JSZip](https://stuk.github.io/jszip/) — archive generation
- [FileSaver.js](https://github.com/eligrey/FileSaver.js) — reliable downloads
- [Lucide](https://lucide.dev/) — beautiful open-source icons
- [Tailwind CSS](https://tailwindcss.com/) · [Vite](https://vite.dev/) · [React](https://react.dev/)

---

<div align="center">

**If ComicCompressor saved you time, consider giving it a ⭐**

[🌐 Live Demo](https://comiccompressor.vercel.app/) · [📦 GitHub](https://github.com/Uganesh1/ComicCompressor)

Built for people who care where every byte goes.

</div>
