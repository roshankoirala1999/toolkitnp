# Toolkit Pro — Complete PDF Editor & Universal File Suite

A fast, colorful, **100% client-side** PDF editor, universal file converter, and everyday utility suite built by **RK**. Every operation runs directly inside your browser—**your files are never uploaded to any server** (File Transfer sends them, encrypted, to the device you choose).

Works smoothly on **GitHub Pages, Netlify, any web host, or directly on your PC** (even by opening `index.html` locally with an internet connection for CDN engines; Background Remover and Image to Text need a web address).

After the first visit, pages also open **offline**. The two tools that use models download them once, on first use, and keep them.

---

## Features & All 38 Tools

### Organize PDF
- **Merge PDF** — Combine multiple PDFs and images (JPG, PNG, WEBP, GIF, BMP, SVG) with drag-and-drop sorting, per-file rotation, **Alternate & Mix** duplex scan interleaving (with optional reverse 2nd file), page-size matching, margins, and metadata stripping.
- **Split PDF** — Live color-coded split preview with **click-to-cut scissors (`✂`)** on thumbnails, custom ranges (`1-3, 5, 7-9`, `odd`, `even`, `last`), every `N` pages, burst every page, and **Half** lossless book-spread splitting (`Left / Right` or `Top / Bottom`) with live cut-line overlay.
- **Rotate & Organize** — Visual thumbnail manager with **`⊞ S / M / L`** thumbnail zoom toggle, individual page rotation (`±90°`), batch **Odd/Even +90°**, drag to reorder, duplicate, insert blank pages, reverse order, delete, and Undo/Redo (`Ctrl+Z / Y`).
- **Extract Pages** — Select all, odd, even, or invert selection to keep or remove specific pages visually.

### Optimize PDF
- **Compress PDF** — Production vector-preserving & batch compression engine:
  - **Smart Max Quality** — Surgically recompresses embedded PDF images (`DCTDecode`, `FlateDecode` with PNG predictors, raw bitmaps, and `/SMask` alpha preservation) while keeping vector text, fonts, links, and fillable form fields intact.
  - **Balanced / Lossless / Extreme / Target KB / Batch Mode** — Compress multiple PDFs at once into a ZIP, garbage-collect dead objects into PDF 1.5 object streams, use **1-click Target KB quick chips** (`100 KB`, `250 KB`, `500 KB`, `1 MB`, `2 MB`), and never output a larger file than the original.
- **Unlock & Protect PDF** — Automatically detects password-locked and editing-restricted PDFs (like bank statements), unlocks them locally, or encrypts any PDF with an open password and custom print/copy/edit permissions.
- **Repair & Flatten** — Rebuild corrupted object streams and flatten AcroForm fields losslessly, apply full raster read-only lock, or output print-ready **Grayscale (B&W Print)** PDFs.

> **Offline User Manual**: Download the complete PDF manual covering the working and uses of every tool via **Settings → User Manual (PDF)** or directly at [`assets/Toolkit-Pro-Guide.pdf`](assets/Toolkit-Pro-Guide.pdf).

### Edit & Sign PDF
- **Edit PDF** — Direct inline on-canvas text editing (including Nepali Devanagari text), smart snapping, 4-corner scaling, rotation, Draw, Highlight, Rect, Circle, Arrow, permanent **Redact** (rasterizes redacted pages so underlying text is completely destroyed), Image, and a full **Layers** panel with Undo/Redo.
- **Fill PDF Forms** — Auto-detects interactive AcroForm fields (text, multiline, checkboxes, dropdowns, radio groups) alongside a live page preview and saves as an editable or flattened PDF.
- **Sign PDF** — Draw on a smooth signature pad, type in handwriting fonts with a **live script preview**, or upload a PNG/JPG signature; **auto-saves your last 3 signatures locally** for 1-click reuse; move, resize, flip, rotate, and add inline date/text layers.
- **Watermark (Multi-Layer & Batch)** — Create multiple independent **Text** (including Nepali text) and **Logo** watermark layers at once with **1-tap presets** (`CONFIDENTIAL`, `DRAFT`, `COPY`, `PAID`) and apply them to one PDF or an entire batch of PDFs.
- **Page Numbers (Live Preview)** — 6-position grid picker, Format presets (`Page 1 of N`, `1 / N`, `Page 1`, `1`, `0001 (Bates)`), and **Custom Template** (`{n}`, `{total}`, `{bates}`) right upfront, plus **⚙ Settings** for **Numbering start from page**, **Counter start from**, Size, Margin, Color (black default), and **Facing Pages** (mirror even pages).
- **Crop & Resize (Visual + Page Scope)** — Live visual PDF preview with a draggable 8-handle crop box, rule-of-thirds overlay, **1-click ✨ Auto-Trim** (automatically detects ink bounds to crop whitespace), printer-style **Pages** selector (**All pages** default, **Current**, **Odd**, **Even**, or **Custom** like `2, 4-6`), and synced **⚙ Margins (pt)** drawer.
- **Compare PDF (Text + Visual Diff)** — Compare two PDF versions 100% locally with **Side by Side**, **Overlay** (pixel diff), **Slider** curtain, and **Text Diff** inline redline views; filter & step through changes; and export as **Annotated PDF** (searchable + summary), **Side-by-Side Report PDF**, **CSV**, **TXT**, or **PNG**.
- **Metadata** — Live Page 1 thumbnail with **exact page dimensions (`pt` & `mm`) and file size** alongside Title, Author, Subject, and Keywords, with Creator/Producer tucked in **⚙ Technical** and one-click Strip All (including XMP metadata).

### Convert to PDF
- **Write PDF (Word-Processor Studio)** — Full browser word processor on a live paper sheet with 6 templates (Letter, Invoice, Resume, Minutes, Report), rich formatting ribbon, tables with live row/col controls, pictures, draw-signature modal, checklists, Find & Replace, Outline sidebar, Page Setup (paper size, orientation, margins, headers/footers, page numbers, watermark), local auto-save with rolling recent drafts, open DOCX/MD/HTML/TXT/PDF, and instant client-side vector **Create PDF** / rich **DOCX** / Markdown / HTML export.
- **Images to PDF** — Convert JPG, PNG, WEBP, GIF, BMP, SVG, and ICO into a print-ready PDF with Page Size pills and **⚙ Settings** for **1-up / 2-up / 4-up N-up layouts**, orientation, margin, quality, and metadata stripping.
- **Word (`.docx`) to PDF** — Instant live `.docx` document preview on load with live word count badge, preserving images, bold/italic styles, lists, tables, and Nepali text.
- **Excel & CSV to PDF** — Instant live multi-sheet interactive table preview with **live row search filter** and `rows × cols` badge for `.xlsx`, `.xls`, `.ods`, `.csv`, and `.tsv`, exporting all rows with cell wrapping and repeated headers.
- **Text / MD to PDF** — Split editor with **Quick Markdown bar** (`H1`, `B`, `I`, `List`, `Table`, `Code`, `—`), live word count, instant sanitized **Live Preview**, Nepali Unicode support, and **Font Theme** (`Clean Sans`, `Classic Serif`, `Code Mono`) inside **⚙ Settings**.

### Convert from PDF
- **PDF to Images** — Live multi-page PDF stage with live output pixel readout (`W × H px · FMT`) across PNG, JPG, WEBP and 72–300 DPI pills, plus **Merge all into 1 long image** vertical stitch inside **⚙ Settings**.
- **PDF to Word (`.docx`)** — **Convert with formats** keeps headings, bold/italic, and tables (including merged cells) editable, and keeps formulas and scanned pages as pictures; **Plain text only** exports just the words. Live preview with **keyword search & yellow highlights**, a word count badge, and a notice when letters in the PDF can't be read.
- **PDF to Text** — Instant live extracted preview switching smoothly across `TXT`, `MD`, `JSON`, and `CSV` with **live search filter & match counter**, one-click Copy, and **⚙ Settings**.

- **Image to Text** — Reads printed **Nepali and English** from photos, scans, and PDFs (Tesseract, on your device). Photos are cropped to the page, flattened, straightened, and cleaned of shadows first; tap a word to see it in the picture, doubtful words are underlined, and results save as **TXT**, **DOCX**, or a **searchable PDF** that keeps the original picture.

### Media & Data
- **Background Remover** — Full-resolution cutouts (MODNet; **HD** with BiRefNet lite on devices with WebGPU) with colors or an image behind, edge softness, and an Erase/Restore brush; **ID Photo** finds the face, levels and crops it, and builds a 4×6 in, 300 DPI sheet for **Passport**, **Auto**, and **2×2 in**, plus **US DV** and **Loksewa** files.
- **Resize Image** — Crop with 8 handles or fixed ratios (`2×2"`, `35×45 mm`, `4×6"`, `16:9`, `4:5`), rotate, flip, and straighten, then shrink by percentage or to a target size in KB or MB at the best quality that fits. Saves as JPG, PNG, WEBP, AVIF, or BMP.
- **Image Converter** — Batch convert AVIF, WEBP, PNG, JPG, BMP, and ICO with live CSS thumbnail preview for Rotate, Flip H/V, Color Filters, and **1-click Size Presets** (`Original`, `HD 1920`, `1080×1080`, `Passport 600`, `64×64`) inside **⚙ Settings**.
- **Image Compressor** — **Multi-image batch compression** with clickable thumbnail strip feeding the live **Before/After split comparison slider**, transparency-safe Auto format selection, single-decode Target KB search, and batch ZIP export.
- **Data Converter** — Live **inline-editable Table** (`contenteditable` cells) & **Output** preview tabs with UTF-8 Nepali CSV support, exact text preservation (leading zeros, ISO dates, 20-digit IDs), UTF-8 BOM CSV downloads, and export across CSV, TSV, JSON, XLSX, HTML, Markdown Table, **`SQL` (`INSERT`)**, and **`XML`**.
- **MD ↔ HTML** — **Quick Markdown bar**, live word count & reading-time badge, Turndown HTML-to-Markdown (preserving numbered lists, images, and tables), sanitized Live **Preview**, and one-click `⇄ Swap` and Copy.
- **ZIP Archive** — Clean Create / Extract toggle with **live archive search** and **in-browser file preview modal** (`👁`) for images, PDFs, text, JSON, CSV, and code inside `.zip` archives.

### Utilities
- **Date Converter (AD ↔ BS + Duration)** — Instant live conversion across Bikram Sambat (`1980–2090 BS`) ↔ Gregorian (`1923–2034 AD`) with numeric-keypad auto-hyphen input (`0000-00-00 AD/BS`), English & Nepali script, weekday, **Days Passed / Remaining**, **Next Birthday countdown**, a **Duration** tab, and **synced interactive AD & BS Month Calendars**.
- **Financial Calculator (EMI, SIP & RD)** — Dual-mode NPR calculator: **EMI Calculator** with 4-way target solver (`EMI`, `Principal`, `Rate %`, `Tenure` with exact final payment), interactive sliders, min-EMI validation, and **Breakdown PDF export** (Standard or Custom); plus **SIP / RD Calculator** with deposit frequency, compounding selector, live Chart.js doughnut chart, and Principal/Interest bar.
- **Nepali Unicode** — **Preeti ⇄ Unicode** and **Romanized → Nepali** as you type, with suggestions, English words kept, and Word files converted in place.
- **QR Studio** — Codes for links, Wi-Fi, contacts, WhatsApp, and more with colors, dot styles, and a logo, read back before saving as PNG, SVG, or PDF; plus a camera and image scanner.
- **Nepal Calculator** — **Salary tax** for FY 2083/84 (both ways: from salary or from take-home pay), **VAT 13%**, and exact **land** conversion between Ropani, Bigha, ft², and m².
- **File Transfer** — Sends files of any size to another device by link or QR code: directly between the browsers (WebRTC, several connections at once), or encrypted through the site's Worker when a network blocks that. Received files are written to disk as they arrive, and interrupted transfers continue.
- **Internet Speed Test** — Download, upload, ping, jitter, and ping under load. It exchanges random test data with Cloudflare's public speed servers, and nothing else is sent.

---

## Settings, Download Center & Ergonomics
- **Settings Menu (Top-Right)** — Unified gear menu housing **Day / Night Mode**, **English / नेपाली Language**, **Offline Ready (Save All)**, **Install App (PWA)**, **User Manual (PDF)** download, **Animations** toggle, **Privacy Policy & Disclaimer**, **Suggestion**, and the **Developer** card (`RK` · WhatsApp).
- **Live Rename & Batch ZIP** — Customize output prefix/suffix/filename dynamically or download multi-file batches as a ZIP.
- **Start New** — Every tool page has a Start New button that clears the current work.
- **Built-in Preview Modal** — Inspect multi-page PDFs, images, and text before saving.
- **Workflow Chaining** — Send any finished PDF/image straight into another tool without re-uploading.
- **Quick Drop & Search** — Drop any file on the homepage to choose which tool to open it in, or press `Ctrl+K` / `/` to search tools instantly, even with typos or other words for the same thing (`pdf spliteer`, `join files`, `मिति`).

---

## Project Structure

Each of the 38 tools has its own dedicated HTML page at `/<tool-id>/index.html` (e.g., `/write-pdf/`, `/protect-pdf/`, `/fill-pdf/`, `/date-converter/`, `/financial-calc/`, `/watermark-pdf/`) for clean custom URLs, native browser Back/Forward navigation, and fast per-tool script loading. Run `node scripts/generate-pages.js` after editing `js/catalog.js` to regenerate all pages.

```text
fcpro/
├── index.html                   # Fast multi-page home shell (Settings menu & Developer modal)
├── manifest.webmanifest         # PWA manifest for Add to Home Screen / Desktop install
├── sitemap.xml & robots.txt     # Search engine indexing support
├── <tool-id>/index.html         # 38 dedicated tool pages (/write-pdf/, /protect-pdf/, /fill-pdf/, ...)
├── scripts/
│   ├── build-nepali-data.js     # Rebuilds js/data/nepali-words.js from word lists
│   ├── sw-template.js           # Source of sw.js (gradual offline support)
│   ├── generate-manual.js       # Generates the PDF User Manual
│   ├── manual-content.js        # Text of the PDF User Manual
│   └── generate-pages.js        # Generates index.html + all 38 dedicated tool HTML pages
├── assets/
│   └── Toolkit-Pro-Guide.pdf    # Comprehensive PDF User Manual (all 38 tools)
├── css/
│   ├── tokens.css               # Vibrant HSL category color tokens & dark theme
│   └── styles.css               # Responsive layout, @view-transition, layers, writer, compare & calculators
├── js/
│   ├── theme-init.js            # External theme/language init (enables strict CSP without inline script)
│   ├── utils.js                 # Escaping, DOMPurify sanitization, page ranges, downloads, ZIP
│   ├── catalog.js               # Single source of truth for all 38 tools & SVG icons
│   ├── search.js                # Tool search: typos, word forms, synonyms, "X to Y" direction
│   ├── pdf-engine.js            # Core pdf-lib & PDF.js engine (redaction, encryption, AcroForm, rotation, Nepali)
│   ├── converters.js            # Image/ICO/BMP, Target-KB, DOCX/XLSX/MD/Data/ZIP
│   ├── visual-editor.js         # Interactive layered canvas PDF editor & signature pad
│   ├── ui-widgets.js            # Reusable Drop Zone, Progress & Download Center
│   ├── tools-pdf.js             # PDF workspaces (live layers, batch compress & watermark, visual crop)
│   ├── tools-protect.js         # Unlock & Protect PDF workspace
│   ├── tools-forms.js           # Fill PDF Forms workspace
│   ├── tools-compare.js         # Compare PDF studio (word diff, visual overlay, slider, reports)
│   ├── tools-writer.js          # Write PDF word-processor studio (templates, tables, vector PDF export)
│   ├── tools-convert.js         # Document, Image, Data & Archive workspaces
│   ├── tools-utilities.js       # Nepali Date Converter (AD ↔ BS) & Financial Calculator (EMI/SIP/RD)
│   ├── nepali-text.js           # Preeti, Unicode & Romanized conversion
│   ├── tools-nepali.js          # Nepali Unicode
│   ├── tools-qr.js              # QR Studio
│   ├── tools-nepal-calc.js      # Nepal Calculator (rates in data/nepal-tax.js)
│   ├── transfer-link.js         # File Transfer engine (WebRTC, encryption, resume)
│   ├── tools-transfer.js        # File Transfer
│   ├── tools-speed.js           # Internet Speed Test
│   ├── tools-cutout.js          # Background Remover & ID Photo
│   ├── tools-ocr.js             # Image to Text
│   ├── data/                    # Nepali word list, tax rates
│   ├── vendor/                  # QR code generator (Nayuki, MIT)
│   ├── workers/                 # Background work: cutouts, page cleaning, saving transfers
│   └── app.js                   # Multi-page URL helpers, IndexedDB file handoff, search & Settings
├── worker/index.js              # Cloudflare Worker: lets File Transfer devices find each other
├── wrangler.jsonc               # Cloudflare deploy settings (.assetsignore lists files not served)
├── models/                      # MODNet & face landmark models (Apache-2.0)
├── sw.js                        # Offline support (generated)
├── tests/                       # Automated checks (not needed to run the site)
└── README.md
```

## Development

The site needs no build step. Node.js 20+ is only needed to regenerate files or run the checks:

```bash
npm ci
npx playwright install chromium
npm test            # dates, tax, Nepali text, QR codes, every page, PDF to Word, cutouts, OCR
npm run pages       # after editing js/catalog.js
npm run manual      # after editing scripts/manual-content.js
```

## Yearly update

Tax rates live in `js/data/nepal-tax.js`. Update them after each budget (mid-July) and check the test values in `tests/unit.test.js`.

## Credits

[MODNet](https://github.com/ZHKKKe/MODNet) (Apache-2.0), [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache-2.0), [BiRefNet](https://github.com/ZhengPeng7/BiRefNet) (MIT), [Tesseract](https://github.com/tesseract-ocr/tesseract) and its word lists (Apache-2.0), [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0), [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT), [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp) (Apache-2.0), [QR Code generator](https://www.nayuki.io/page/qr-code-generator-library) (MIT).
