'use strict';
/**
 * Text of the PDF User Manual, keyed by tool id from js/catalog.js.
 * Run `npm run manual` after editing. Use plain Latin characters: the manual's fonts have no others.
 */
module.exports = {
  tools: {
    'merge-pdf': {
      name: 'Merge PDF',
      working: 'Drop multiple PDFs or images (JPG, PNG, WEBP, GIF, BMP, SVG). Drag cards to reorder, rotate individual files, or enable Alternate & Mix (with optional reverse 2nd file) inside Settings to interleave duplex scans cleanly into one PDF.',
      uses: 'Combine monthly invoices, interleave front-and-back single-sided scans, assemble academic assignments, or compile reports into one shareable PDF.'
    },
    'split-pdf': {
      name: 'Split PDF',
      working: 'Color-coded live preview supports Ranges (with clickable scissor icons directly on thumbnails to cut visually), Every N pages, Burst every page, and Half (lossless Left/Right or Top/Bottom book-spread splitter with live cut line).',
      uses: 'Split scanned double-page book spreads in half, separate multi-client billing packets, or visually slice large batches into individual PDFs.'
    },
    'organize-pdf': {
      name: 'Rotate & Organize',
      working: 'Visual thumbnail grid with S/M/L thumbnail zoom toggle lets you rotate individual pages (+/-90 deg), batch-rotate Odd or Even pages inside More, drag to reorder, duplicate, delete, or insert blank pages with Undo/Redo.',
      uses: 'Fix sideways scanned contracts or upside-down duplex sheets, rearrange presentation slides, and remove cover or blank separator pages.'
    },
    'extract-pages': {
      name: 'Extract Pages',
      working: 'Select All, Odd, Even, or invert selection visually on thumbnails to keep or remove specific pages and export only what you need.',
      uses: 'Pull signature pages out of lengthy agreements, strip cover/appendix sheets, or prepare odd/even sets for manual duplex printing.'
    },
    'compress-pdf': {
      name: 'Compress PDF',
      working: 'Vector-preserving compressor re-encodes embedded raster images at controlled quality/DPI while keeping all text, links, fonts, and fillable form fields intact. Supports Batch mode (compress multiple PDFs at once into a ZIP) plus Smart, Balanced, Lossless, Extreme, and Target KB with 1-click quick chips.',
      uses: 'Hit strict government/university upload limits (e.g. under 250 KB or 1 MB), shrink batches of scanned forms, and keep fillable fields editable.'
    },
    'protect-pdf': {
      name: 'Unlock & Protect PDF',
      working: 'Automatically detects whether an uploaded PDF is unlocked, password-locked, or editing-restricted (such as bank statements). Unlock removes passwords or restrictions locally; Protect adds an open password, optional owner password, and print/copy/edit permissions entirely in your browser.',
      uses: 'Remove editing restrictions from bank statements so they can be merged or printed, or add a password before emailing confidential contracts and tax returns.'
    },
    'flatten-pdf': {
      name: 'Repair & Flatten',
      working: 'Rebuilds damaged cross-reference tables and strips corrupted metadata, flattens interactive forms/annotations losslessly or as tamper-proof raster pages, and offers Grayscale (B&W Print) mode inside Settings.',
      uses: 'Fix PDFs that fail to open in viewers, lock filled forms before submission, and produce clean black-and-white print-ready handouts.'
    },
    'edit-pdf': {
      name: 'Edit PDF',
      working: 'Press Edit text to scan the page, then click any paragraph and type: the lines wrap again and the text below moves down. English, Nepali and scanned pages are recognised, and the color, opacity, size and font can be changed. The PDF itself stays as a locked background under your layers, and the Sign PDF box below Layers adds a drawn, typed or uploaded signature. Click "+ Text" (or press T) to add a text box (including Nepali Devanagari text) and type right on the PDF. Move with smart snapping, scale from 4 corners, rotate, draw, highlight, add shapes/images, and permanently redact sensitive areas (redacted pages are rasterized on export so hidden text cannot be copied).',
      uses: 'Correct the writing in a PDF, sign it, permanently redact sensitive account numbers, add callouts and arrows, and place logos precisely.'
    },
    'fill-pdf': {
      name: 'Fill PDF Forms',
      working: 'Detects all interactive AcroForm fields (text boxes, multiline areas, checkboxes, radio buttons, dropdowns, and option lists) alongside a live page preview. Filter fields quickly, fill them in, and save as an editable filled PDF or flatten to lock the entries permanently.',
      uses: 'Fill government, visa, banking, and university PDF application forms directly in your browser without printing or uploading personal information.'
    },
    'sign-pdf': {
      name: 'Sign PDF',
      working: 'Draw on the smooth pad, type in cursive script fonts with a live preview box, or upload a photo of your signature and remove its background. Auto-saves your last 3 signatures locally for 1-click reuse; move, resize, flip, rotate, and add inline date/text layers.',
      uses: 'Sign offer letters, NDAs, rental agreements, and approval forms in seconds without printing, scanning, or redrawing your signature every time.'
    },
    'watermark-pdf': {
      name: 'Watermark (Live Multi-Layer)',
      working: 'Build multiple independent Text and Logo watermark layers simultaneously with 1-tap presets (CONFIDENTIAL, DRAFT, COPY, PAID) while seeing every edit (size, color, opacity, angle, tiling, and page scope) live on the PDF.',
      uses: 'Brand proposals with a company logo plus a diagonal "CONFIDENTIAL" or "DRAFT" stamp, protect copyrighted files, and mark invoice status.'
    },
    'page-numbers': {
      name: 'Page Numbers (Live Preview)',
      working: 'Live PDF overlay renders headers or footers across a 6-position grid with Format presets (including Bates 0001) and a direct Custom Template box ({n}, {total}, {bates}). Inside Settings: Numbering start from page (e.g. start on PDF Page 2), Counter start from (e.g. 1 or 10), Size, Margin, Color (black default), and Facing Pages.',
      uses: 'Skip cover/title pages cleanly, add legal Bates numbering, or add book-style mirrored pagination while checking layout live.'
    },
    'crop-resize-pdf': {
      name: 'Crop & Resize (Visual + Page Scope)',
      working: 'Interactive live crop box with 8 handles, rule-of-thirds guides, and 1-click Auto-Trim (detects whitespace ink bounds automatically). Apply changes selectively via printer-style Pages selector (All, Current, Odd, Even, or Custom like "2, 4-6") plus optional A4/Letter/Legal resize.',
      uses: 'Auto-trim scanner margins in one click, crop headers/footers off specific pages while keeping others intact, and standardize mixed-size PDFs.'
    },
    'compare-pdf': {
      name: 'Compare PDF (Text + Visual Diff)',
      working: 'Drop Original and Revised PDFs to automatically run word-level text diffing and pixel-level visual diffing right in your browser. Inspect changes in 4 views (Side by Side, Overlay, Slider, Text Diff), filter and step through every change, and export as Annotated PDF, Side-by-Side Report PDF, CSV, TXT, or PNG.',
      uses: 'Audit contract revisions, compare updated policy drafts, spot subtle visual layout shifts on scans, and share color-coded diff reports privately.'
    },
    'metadata-pdf': {
      name: 'Metadata',
      working: 'Live Page 1 preview with exact page dimensions (pt & mm) and file size alongside editable Title, Author, Subject, Keywords, technical Creator/Producer properties, and one-click Strip All.',
      uses: 'Inspect page dimensions, remove personal author metadata for privacy before sharing, or add clean document titles and keywords.'
    },
    'write-pdf': {
      name: 'Write PDF (Word-Processor Studio)',
      working: 'Full browser word processor on a live A4/Letter paper sheet with 6 templates (Letter, Invoice, Resume, Minutes, Report), headings, fonts, colors, highlights, lists, checklists, tables, pictures, draw-signature modal, Find & Replace, Outline, Page Setup (margins, header/footer, page numbers, watermark), local auto-save, and instant vector PDF/DOCX/MD/HTML export.',
      uses: 'Draft letters, invoices, resumes, meeting notes, or project reports from scratch—or open existing DOCX/MD/HTML/PDF files—and create crisp vector PDFs locally.'
    },
    'images-to-pdf': {
      name: 'Images to PDF',
      working: 'Batch-convert JPG, PNG, WEBP, GIF, BMP, SVG, and ICO into one PDF. Drag to reorder, select A4/Letter/Fit, and choose 1-up, 2-up, or 4-up N-up grid layouts inside Settings.',
      uses: 'Turn phone photos of receipts, ID cards, or lecture notes into compact 1-up, 2-up, or 4-up printable PDF contact sheets.'
    },
    'docx-to-pdf': {
      name: 'Word to PDF',
      working: 'Parses .docx files locally via Mammoth with instant live document preview and word count badge, then exports crisp selectable vector PDF text.',
      uses: 'Lock resume layouts, business letters, and academic papers into universal PDF format without Microsoft Office installed.'
    },
    'excel-to-pdf': {
      name: 'Excel to PDF',
      working: 'Reads XLSX, XLS, CSV, ODS, and TSV spreadsheets with live multi-sheet preview, live row search filter, and rows x cols badge before exporting clean tabular PDFs.',
      uses: 'Inspect and share financial ledgers, attendance sheets, inventory lists, and price catalogs as clean print-ready PDF tables.'
    },
    'text-to-pdf': {
      name: 'Text / MD to PDF',
      working: 'Live split preview with a Quick Markdown formatting bar (H1, B, I, List, Table, Code, Divider), live word counter, and Font Theme selector (Clean Sans, Classic Serif, Code Mono) in Settings.',
      uses: 'Draft formatted notes, README docs, or code snippets and export directly to cleanly typeset vector PDFs.'
    },
    'pdf-to-images': {
      name: 'PDF to Images',
      working: 'Renders pages up to 300 DPI in PNG, JPG, or WEBP with live pixel readout, downloadable individually, as a ZIP, or stitched into 1 continuous vertical long image via Settings.',
      uses: 'Export social posts, slide graphics, or a single scrollable long image of multi-page receipts and brochures.'
    },
    'pdf-to-docx': {
      name: 'PDF to Word',
      working: 'Convert with formats keeps headings, bold and italic text, and tables (including merged cells) editable, and keeps formulas and scanned pages as pictures. Plain text only exports just the words. The live preview has keyword search, and a notice appears when letters in the PDF cannot be read.',
      uses: 'Search and recover editable text from old PDF reports, contracts, or resumes when the original Word file is lost.'
    },
    'pdf-to-text': {
      name: 'PDF to Text',
      working: 'Instant live preview switching across TXT, MD, JSON, and CSV formats with live search filter, match counter, word stats, and one-click Copy.',
      uses: 'Search text across long PDFs, quote passages accurately, or export structured page text for spreadsheets and analysis.'
    },
    'resize-image': {
      name: 'Resize Image',
      working: 'Crop with 8 handles or fixed ratios (2x2 in, 35x45 mm, 4x6 in, 16:9, 4:5), rotate, flip, and straighten. Then shrink by 25%, 50%, 75%, or a custom percentage, or enter a target size in KB or MB and get the best quality that fits. Saves as JPG, PNG, WEBP, AVIF, or BMP.',
      uses: 'Prepare passport and visa photos, meet the photo size limits of online application forms, and straighten tilted phone pictures.'
    },
    'image-converter': {
      name: 'Image Converter',
      working: 'Batch-convert WEBP, AVIF, PNG, JPG, BMP, and ICO with live filter/rotate/flip previews plus 1-click Size Presets (Original, HD 1920, 1080x1080, Passport 600, 64x64) inside Settings.',
      uses: 'Prep square social posts, 600x600 passport photos, app favicons (.ico), or lightweight WEBP/AVIF web graphics in seconds.'
    },
    'image-compressor': {
      name: 'Image Compressor',
      working: 'Multi-image batch compressor with clickable thumbnail selector feeding a live Before/After comparison slider, Auto-Best format selection, and Target KB quick chips (50 KB to 500 KB).',
      uses: 'Shrink batches of photos or portal uploads to exact KB limits (e.g. 50 KB / 100 KB) while verifying sharpness live.'
    },
    'data-converter': {
      name: 'Data Converter',
      working: 'Converts between CSV, TSV, JSON, Excel (.xlsx), Markdown, HTML, SQL INSERT statements, and XML. Features inline-editable table cells (click any cell to edit live before exporting) and a Sample dataset loader.',
      uses: 'Clean CSV/JSON values right in the browser, generate SQL INSERT or XML feeds, or turn API JSON into formatted Excel or Markdown tables.'
    },
    'markdown-converter': {
      name: 'MD <-> HTML',
      working: 'Bidirectional Markdown, HTML, and plain text studio with a Quick Formatting bar, synchronized editor-to-preview scrolling, live word count & reading-time badge, and 1-click Swap/Copy.',
      uses: 'Draft articles in Markdown with synced live preview and copy clean HTML, or convert HTML back into tidy Markdown.'
    },
    'zip-utility': {
      name: 'ZIP Archive',
      working: 'Create compressed .zip bundles (levels 0-9), or drop any .zip to search files live, preview images, PDFs, text, JSON, CSV, and code directly in the browser, and extract individually.',
      uses: 'Inspect downloaded ZIP packages safely before extracting or bundle multiple documents for single-file sharing.'
    },
    'date-converter': {
      name: 'Date Converter (AD <-> BS + Duration)',
      working: 'Accurate Bikram Sambat (1980-2090 BS) <-> Gregorian (1923-2034 AD) converter with English & Nepali script, weekday, Days Passed/Remaining, Next Birthday countdown, a Duration tab (exact days, weeks, hours & years between any two dates), and synced interactive AD & BS Month Calendars.',
      uses: 'Convert Nepali birthdates and official notices, browse BS months visually with Saturdays highlighted, check upcoming birthday countdowns, or measure exact date durations.'
    },
    'financial-calc': {
      name: 'Financial Calculator (EMI, SIP & RD)',
      working: 'Dual-mode NPR calculator. EMI mode solves for EMI, Principal, Rate %, or Tenure with interactive sliders, minimum-EMI validation, and Download Breakdown PDF (Standard or Custom). SIP/RD mode projects maturity and interest with a live doughnut chart and Principal/Interest bar.',
      uses: 'Plan home, auto, or personal loans; reverse-calculate interest rates from bank quotes; project SIP/RD savings maturity; and print itemized schedules as PDF.'
    },
    'ocr-text': {
      name: 'Image to Text',
      working: 'Reads printed Nepali and English from photos, scans, and PDFs on your device. Photos are cropped to the page, flattened, straightened, and freed of shadows first. Tap a word to see it in the picture; words underlined in amber need a second look. Fix the text in place, then Copy or save as TXT, DOCX, or a searchable PDF that keeps the original picture. PDF pages that already contain text are not read again.',
      uses: 'Type up old letters and notices without retyping, make scanned office files searchable, or copy text from a photo of a book page. Handwriting is not supported.'
    },
    'background-remover': {
      name: 'Background Remover & ID Photo',
      working: 'Cutout removes the background at full resolution, with Transparent, White, Blue, Custom, or Image backgrounds, edge softness, and an Erase/Restore brush. ID Photo finds the face, levels and crops it, and lays out a 4 x 6 inch sheet at 300 DPI: Passport 35 x 45 mm (8 copies), Auto 25 x 30 mm (15), and 2 x 2 in (6), plus US DV and Loksewa files for online forms. HD appears in Settings on devices with a supported graphics chip.',
      uses: 'Make passport and visa photo sheets at home and print them at any 4 x 6 photo shop, or cut out people and products. Print at actual size (100%). US DV photos are only cropped and resized, because edited backgrounds are not allowed.'
    },
    'nepali-unicode': {
      name: 'Nepali Unicode',
      working: 'Converts Preeti to Unicode, Unicode to Preeti, and Romanized typing (mero naam) to Nepali as you type, with word suggestions. Keep English leaves English words alone. Opens TXT and Word files; in Word files only text set in a Preeti-type font is changed and the layout stays.',
      uses: 'Move old Preeti documents to the web or phones, prepare text for offices that still ask for Preeti, or type Nepali on an English keyboard.'
    },
    'qr-studio': {
      name: 'QR Studio',
      working: 'Create codes for links, text, Wi-Fi, contacts, WhatsApp, email, and phone, with colors, dot styles, and a logo. Every code is read back at three sizes before it is saved as PNG, SVG, or PDF. Scan reads codes with the camera or from an image.',
      uses: 'Print Wi-Fi and menu codes, share a contact card, or read a code from a screenshot.'
    },
    'nepal-calculator': {
      name: 'Nepal Calculator',
      working: 'Salary Tax shows yearly and monthly tax, each slab, and take-home pay for fiscal year 2083/84 with SSF, PF, CIT, insurance, and remote area relief, and can start from take-home pay. VAT adds or removes 13%. Land converts between Ropani-Aana-Paisa-Dam, Bigha-Kattha-Dhur, square feet, and square meters without rounding loss.',
      uses: 'Check a salary slip, price goods with VAT, or compare land in the hills and the Terai. Tax results are estimates; confirm with the Inland Revenue Department before filing.'
    },
    'file-transfer': {
      name: 'File Transfer',
      working: 'Sends files of any type from one browser to another through a link or QR code. Files go directly between the devices over several connections at once, or encrypted through the site when a network blocks that, and are not stored on a server. An interrupted transfer continues where it stopped while both pages stay open.',
      uses: 'Move videos and photos between a phone and a laptop, or send a large file to someone far away without an account. Keep the page open until the transfer ends.',
      online: {
        privacy: 'They go only to the devices that open your link, encrypted with a key that is only in that link. They travel directly between the browsers, or through our server when a network blocks that. Nothing is stored on the server.',
        offline: 'It works on phones and desktops, but both devices need internet to connect.',
        steps: [
          '<strong>Add your files:</strong> Drop or select any files.',
          '<strong>Share the link:</strong> Send the link, or scan the QR code with the other device.',
          '<strong>Download:</strong> Press Download on the other device.',
          '<strong>Keep both pages open</strong> until the transfer ends.'
        ]
      }
    },
    'speed-test': {
      name: 'Internet Speed Test',
      working: 'Measures ping and jitter, then download and upload speed over four connections at once, and how much the ping rises while the line is busy. Each direction stops as soon as the speed is steady, or after 10 seconds. This tool needs the internet: it exchanges random test data with the nearest Cloudflare server.',
      uses: 'Check whether your provider delivers the speed you pay for, compare Wi-Fi spots at home, or find out why video calls stutter.',
      steps: [
        '<strong>Press Start:</strong> Ping, download, and upload run one after another. Press Stop to end early.',
        '<strong>Read the result:</strong> Download and upload are in megabits per second (Mbps). Lower ping and jitter are better.',
        '<strong>Compare fairly:</strong> Pause other downloads, stand near the router, and run the test again.'
      ],
      faqs: [
        { q: 'What does the test send?', a: 'Only random test data, exchanged with Cloudflare. Cloudflare sees your IP address, as any website does. None of your files are sent and no result is saved.' },
        { q: 'How much data does it use?', a: 'It depends on your speed: about 120 MB for both directions on a 100 Mbps line, and up to about 650 MB on very fast lines. When your browser reports mobile data or data saver, it stops at about 75 MB. Data used is shown after each test.' },
        { q: 'Why does another speed test show a different number?', a: 'Each test uses a different server and route. Wi-Fi signal, other devices, and the time of day also change the result.' },
        { q: 'Does it work offline?', a: 'No. This is a tool that needs the internet.' }
      ]
    }
  },
  quickStart: [
    ['1. Instant Smart Drop', 'Drop any file (PDF, images, DOCX, XLSX, CSV, JSON, MD, ZIP) on the home drop bar to launch the matching tool immediately.'],
    ['2. Global Search (Ctrl+K or /)', 'Jump directly to any of the {count} tools by name, format, or keyword from anywhere in the app.'],
    ['3. Settings Menu (Top-Right)', 'Switch Day/Night theme, download this User Manual PDF, toggle smooth animations, read the Privacy Policy, send a Suggestion via WhatsApp, or view Developer info.'],
    ['4. Tool Chaining & Start New', 'After processing a file, click "Continue in..." pills (Compress, Edit, Sign, Watermark, Crop) to chain workflows without re-uploading. Start New at the top of each tool clears the current work.'],
    ['5. Independent & 100% Local', 'Tools run inside your browser with zero data collection; only File Transfer sends files, to the device you choose, and Internet Speed Test exchanges random test data with a server. Toolkit Pro is an independent utility (not an official government service); verify important filings with the relevant authority or a qualified professional.']
  ],
  shortcuts: [
    ['Ctrl+K  or  /', 'Focus global tool search bar'],
    ['T  (Edit / Sign PDF)', 'Drop a new inline Text box on the current page'],
    ['Arrows / Shift+Arrows', 'Nudge selected layer 2px / 10px (or flip pages if unselected)'],
    ['Ctrl+C  /  Ctrl+V', 'Copy and paste selected layer across pages'],
    ['Ctrl+B / I / U', 'Toggle Bold, Italic, or Underline on selected text layer'],
    ['[  /  ]', 'Send selected layer backward or bring forward in stack'],
    ['Ctrl+Scroll Wheel', 'Zoom PDF canvas in / out smoothly'],
    ['Ctrl+Z  /  Ctrl+Y', 'Undo / Redo layer edits in Edit PDF & Sign PDF'],
    ['Delete / Backspace', 'Remove selected layer on canvas'],
    ['Enter (Date Converter)', 'Convert typed AD or BS date immediately'],
    ['Esc', 'Commit text edit, close Settings menu, or dismiss modal']
  ]
};
