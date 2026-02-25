# Custom Engraving Stepper — Technical Documentation

## Overview

The custom engraving system is a 5-step wizard that lets customers upload a logo or image, convert it to a black-and-white vector suitable for laser engraving, add custom text, preview the design on glassware products, and add to cart. The final design files (SVG and PNG) are uploaded to AWS S3 and attached to the Shopify cart line item as properties.

## Architecture

```
Browser (Shopify Storefront)
    |
    |-- Image uploaded by user
    |       |
    |       v
    |   Canvas processing (B&W conversion, threshold, contrast)
    |       |
    |       v
    |   Potrace.js (raster-to-vector SVG conversion)
    |       |
    |       v
    |   SVG + PNG generated in-browser
    |       |
    |       +-- Upload to S3 --> ctc-engravings-presign (Lambda)
    |       |                        |
    |       |                        v
    |       |                   ctc-engravings (S3 Bucket)
    |       |
    |       +-- Add to Cart --> Shopify AJAX Cart API (/cart/add.js)
    |                           (design URLs stored as line item properties)
```

## Components

### 1. Front-End (Shopify Theme)

**Files:**

| File | Purpose |
|---|---|
| `sections/custom-engraving-stepper.liquid` | HTML structure, 5-step wizard layout, section schema with product/pricing/upload settings |
| `assets/engraving-stepper.js` | All logic: image processing, vectorization, text rendering, product preview, pricing, cart integration (~3150 lines) |
| `assets/engraving-stepper.css` | Styling, responsive layout, step progress indicator, canvas sizing |
| `assets/potrace.js` | Potrace library — high-quality raster-to-SVG vectorization (primary) |
| `assets/imagetracer_v1.2.6.js` | ImageTracer library — fallback vectorization if Potrace fails |

### 2. Wizard Steps

#### Step 1: Upload Image

- User uploads an image (JPG, PNG, SVG) via drag-and-drop or file browser
- Alternatively, user can choose **"Text Only"** mode (no logo, text engraving only)
- Image is loaded into an `<img>` element and processed through canvas
- Processing pipeline: draw to canvas → apply contrast → threshold to B&W → transparent background
- Side-by-side preview shows original and converted B&W result
- **Advanced Color Selection** mode available: detects dominant colors using median-cut algorithm, lets user pick which colors to include in the engraving

#### Step 2: Adjust Preview

- **Threshold slider** (0-255, default 165): controls the B&W cutoff point — higher = more white, lower = more black
- **Contrast slider** (0.5-3.0, default 1.3): enhances separation between light and dark areas
- **Noise reduction** toggle: uses Potrace's `turdsize` parameter to remove small speckles
- **Fill gaps** toggle: morphological closing to fill small holes in the design
- **Invert colors** button: flips black/white
- All adjustments update the canvas preview in real-time
- Skipped entirely in text-only mode

#### Step 3: Add Text

- Up to **3 lines of text** (top, middle, bottom), each with:
  - Text input (max 30 characters per line)
  - Font selection from 10 Google Fonts: Roboto, Lato, Open Sans, Montserrat, Raleway, Oswald, Playfair Display, Merriweather, Bebas Neue, Dancing Script
- **Drag-and-drop positioning**: users can drag text lines and the logo on the canvas to reposition them
- **Logo scale slider**: adjusts logo size from 5% to 100% of the engravable boundary
- **Reset positions** button: returns all elements to default positions
- Canvas renders at high-DPI (minimum 2x) for sharp preview on all displays
- Text is rendered directly on the canvas with proper font loading

#### Step 4: Preview on Glassware

- Shows the design overlaid on product images (Standard Proof and High Proof glasses)
- Uses **SVG preview** (not canvas) for final vector-quality output
- Applies a frosted glass effect using an SVG filter (`feTurbulence` + `feBlend`) for realistic appearance
- Frosted overlay image and engraving color/opacity are configurable in theme settings
- SVG is generated via Potrace with full-resolution logo paths and SVG transforms for positioning

#### Step 5: Purchase

- **Requires customer login** (checks `config.customerLoggedIn`)
- Product selection: Standard Proof Glass and/or High Proof Glass
- Quantity selectors (increments of 2 — glasses are sold in pairs)
- **Order summary** with live pricing:
  - Base glass price x quantity
  - Engraving fee per set of 2 (configurable in theme settings)
  - Text line fee per line per unit (configurable, free in text-only mode)
- **Add to Cart** button:
  1. Generates final SVG via Potrace (or builds text-only SVG)
  2. Crops and scales SVG to 40mm x 40mm
  3. Renders SVG to PNG at 300 DPI (472x472 pixels) with embedded DPI metadata
  4. Uploads both SVG and PNG to S3 via presigned URL
  5. Adds items to Shopify cart via `/cart/add.js` with line item properties
  6. Redirects to `/cart` on success
- **Download buttons**: SVG, PNG, or both (for customer's reference)

### 3. Image Processing Pipeline

```
User's Image (color, any resolution)
        |
        v
    Canvas draw (fit to 472x472 base, scaled by DPR)
        |
        v
    Contrast adjustment (per-pixel: (val/255 - 0.5) * contrast + 0.5)
        |
        v
    Threshold conversion (luminance < threshold = black, else transparent)
        |
        v
    [Optional] Invert (flip black/white)
        |
        v
    [Optional] Color Selection Mode (median-cut color detection,
               user selects colors, selected colors → black, rest → white)
        |
        v
    processedImageData stored in state
        |
        v
    Potrace vectorization (raster → SVG paths)
        |
        v
    buildSvgWithTransforms() — applies user's scale/position via SVG <g> transforms
        |
        v
    addTextToSvg() — embeds text elements with fonts, positions, styling
        |
        v
    cropAndScaleSvg() — crops to content bounds, scales to 40mm x 40mm
        |
        v
    Final SVG + rendered PNG at 300 DPI
```

### 4. Vectorization Strategy

The system uses a **two-tier vectorization** approach:

1. **Full-resolution logo SVG** (`generateFullResLogoSvg`): Vectorizes the processed image at 4x resolution for maximum detail. The SVG paths are cached in `state.fullResLogoSvg`.

2. **Transform-based positioning** (`buildSvgWithTransforms`): Instead of re-vectorizing when the user moves or scales the logo, the full-res paths are wrapped in SVG `<g>` elements with `transform` attributes. This is instant and preserves quality.

3. **Fallback** (`generateSvg` raster path): If the full-res approach fails, falls back to drawing the image at the user's scale on a high-res canvas, then vectorizing that directly.

4. **ImageTracer fallback**: If Potrace isn't available, ImageTracer provides basic vectorization for SVG downloads.

### 5. AWS Integration

**S3 Bucket:** `ctc-engravings` (us-east-2)

**Lambda:** Presign function (same pattern as wholesale — receives `{ filename, contentType }`, returns `{ uploadUrl, fileUrl }`)

**Upload flow in `uploadToAws()`:**

1. POST `{ filename, contentType }` to the presign endpoint
2. Receive `{ uploadUrl, fileUrl }`
3. PUT the blob (SVG or PNG) to `uploadUrl`
4. Return `fileUrl` — the permanent S3 URL

**Files uploaded per order:**

| File | Content Type | Purpose |
|---|---|---|
| `{name}-engraving.svg` | `image/svg+xml` | Vector design file — used for laser engraving production |
| `{name}-engraving.png` | `image/png` | 300 DPI raster — backup/reference, opens at correct size in Illustrator/Photoshop |

### 6. Shopify Cart Integration

When the user clicks "Add to Cart," the following **line item properties** are attached to the cart item:

| Property | Value | Purpose |
|---|---|---|
| `_Engraving SVG (40mm)` | S3 URL or "Not available" | Vector file for production |
| `_Engraving PNG (300dpi)` | S3 URL or "Not available" | Raster backup |
| `_Text Lines` | e.g. `top: "ACME" (Roboto), bottom: "EST 2020" (Bebas Neue)` | Text details |
| `_Text Line Count` | Number as string | For fee calculation |
| `_Engraving Type` | "Logo + Text" or "Text Only" | Mode indicator |
| `_Threshold` | Number as string (or "N/A" for text-only) | For reproduction if needed |
| `_Inverted` | "Yes" or "No" (or "N/A") | For reproduction if needed |
| `_Engraving Fee` | Dollar amount or "Included" | Fee breakdown |
| `_Text Fee` | Dollar amount or "Included (Text Only)" | Fee breakdown |

Properties prefixed with `_` are hidden from the customer in the cart/checkout but visible to staff in the Shopify Admin order view.

### 7. Section Settings (Theme Editor)

| Setting | Type | Purpose |
|---|---|---|
| Step 1-5 Titles | text | Configurable heading for each step |
| Step 1-5 Subtitles | text | Configurable description for each step |
| Standard Proof Glass Product | product | Shopify product for standard proof glass |
| Standard Proof Custom Engraving Variant ID | text | Specific variant ID for the engraving option |
| Standard Proof Glass Image | image | Product photo for preview overlay |
| High Proof Glass Product | product | Shopify product for high proof glass |
| High Proof Custom Engraving Variant ID | text | Specific variant ID for the engraving option |
| High Proof Glass Image | image | Product photo for preview overlay |
| Frosted Overlay Pattern | image | Semi-transparent texture for realistic engraving look |
| Engraving Color | color | Color of the frosted engraving effect (default `#888888`) |
| Engraving Opacity | range (0-100%) | Opacity of the engraving effect (default 60%) |
| Engraving Fee (per set of 2) | number | Additional charge per quantity increment in cents (default 50) |
| Text Line Fee in cents | number | Charge per text line per glass unit (default 50 = $0.50) |
| AWS Presign Endpoint | url | API Gateway URL for S3 presigned uploads |

## State Management

All state is managed in a single `state` object within the `initStepper` closure:

| State Property | Type | Purpose |
|---|---|---|
| `currentStep` | number (1-5) | Active wizard step |
| `completedSteps` | Set | Steps the user has completed |
| `originalImage` | HTMLImageElement | The uploaded image |
| `originalFileName` | string | Filename without extension |
| `processedImageData` | ImageData | Processed B&W pixel data |
| `threshold` | number (0-255) | B&W conversion threshold |
| `contrast` | number (0.5-3.0) | Contrast multiplier |
| `noiseReduction` | boolean | Potrace turdsize enabled |
| `fillGaps` | boolean | Morphological closing enabled |
| `inverted` | boolean | Black/white inverted |
| `colorModeEnabled` | boolean | Advanced color selection active |
| `detectedColors` | array | Detected colors with selection state |
| `textLines` | object | Three text lines (top/middle/bottom) with text, font, position, styling |
| `imageTransform` | object | Logo position (x, y) and scale |
| `logoContentBounds` | object | Bounding box of non-white pixels in processed image |
| `logoFitScale` | number | Scale at which logo exactly fills the boundary |
| `fullResLogoSvg` | string | Cached full-resolution vectorized SVG paths |
| `quantities` | object | Standard and high proof quantities |
| `textOnlyMode` | boolean | Text-only engraving (no logo) |
| `dragging` | object | Drag state for text/logo repositioning |

## Things to Watch Out For

### Image Processing

- **Canvas size is DPR-dependent.** Base size is 472px but actual canvas is `472 * DPR` (minimum 944px). All drawing uses base coordinates — the context is scaled by DPR. When doing pixel manipulation, you must reset the transform first (`ctx.setTransform(1,0,0,1,0,0)`), work with actual pixel dimensions, then restore.
- **Transparency is preserved.** White pixels become transparent (alpha=0) in the processed output. This is intentional — the engraving only includes the dark parts. Be careful not to fill backgrounds with white unintentionally.
- **Potrace is asynchronous.** `Potrace.process()` takes a callback. The SVG generation wraps it in a Promise. If Potrace is not loaded, the system gracefully falls back to ImageTracer or skips SVG generation.
- **SVG caching.** `state.finalSvgString` and `state.fullResLogoSvg` are cached. Any change to threshold, contrast, inversion, noise, or positions must clear these caches by calling `resetSvgPreview()` or setting them to `null`.

### Text Rendering

- **Google Fonts must be loaded before rendering text on canvas.** The `loadFontsForText()` function uses `document.fonts.load()` to ensure fonts are ready. If a font fails to load, text renders in the browser's default sans-serif.
- **Text positioning uses normalized coordinates** (0-1) relative to the engravable boundary, not pixel coordinates. This makes positions resolution-independent.
- **Text in SVG** is embedded as `<text>` elements (not paths). This means the final SVG requires the font to be installed on the production machine. If font independence is needed, text should be converted to paths.

### Product Preview (Step 4)

- **SVG preview, not canvas.** Steps 1-3 use canvas for real-time editing. Steps 4-5 use SVG injected into `<div>` containers for final vector output. These are different rendering pipelines.
- **Frosted effect** uses an inline SVG filter (`#frosted-grain`) with `feTurbulence`. This only works when the SVG is inline in the DOM — it won't work in an `<img>` tag.

### Cart and Pricing

- **Quantities are always even** (sold in pairs). The UI increments by 2.
- **Engraving fee** is per "set of 2" — so 4 glasses = 2 sets = 2x the engraving fee.
- **Text line fee** is per line per glass unit. In text-only mode, text fees are $0 (included).
- **Variant IDs must be configured** in theme settings. If missing, the "Add to Cart" button shows an error. These are specific variant IDs, not product IDs — they correspond to the "Custom Engraving" variant of each product.
- **Line item properties prefixed with `_`** are hidden from customers in Shopify. Remove the underscore prefix to make them visible in checkout.

### AWS Upload

- **Upload happens at cart-add time**, not during editing. If the upload fails, the cart item is still added but SVG/PNG URLs show "Not available." Staff should check for this.
- **The presign endpoint is the same pattern** as the wholesale system. It receives `{ filename, contentType }` and returns `{ uploadUrl, fileUrl }`.
- **Files are uploaded to `ctc-engravings` bucket** (separate from wholesale's `ctc-wholesale` bucket).

### Export Specifications

| Format | Dimensions | DPI | Purpose |
|---|---|---|---|
| SVG | 40mm x 40mm (longest edge) | Vector (infinite) | Production file for laser engraving |
| PNG | 472 x 472 pixels | 300 DPI (embedded in metadata) | Reference file, opens at 40mm in design software |

The `cropAndScaleSvg()` function crops the SVG to content bounds and sets `width` and `height` attributes in millimeters. The `embedPngDpi()` function modifies the PNG's `pHYs` chunk to embed 300 DPI metadata.

## Making Changes

| Change | What to Update | Notes |
|---|---|---|
| Add a new glass product | Liquid schema (new product/variant/image settings) + JS config + pricing logic | Follow the existing Standard/High Proof pattern |
| Change fonts available | Liquid `<link>` tag for Google Fonts + JS font list in text rendering | Font must be loaded before canvas rendering |
| Adjust default threshold/contrast | JS `state` initial values (lines 39-40) | Affects all new sessions |
| Change engraving area size | JS `ENGRAVE_BOUNDARY` constant + SVG crop dimensions | Currently 40mm square |
| Change export resolution | JS `EXPORT_SIZE_300DPI` and `EXPORT_SIZE_HIRES` constants | Affects PNG quality |
| Modify pricing structure | JS `calculatePrice()` and `updateOrderSummary()` functions + schema defaults | |
| Change cart properties | JS `addToCart()` function, `properties` object | Properties starting with `_` are hidden from customers |
| Change S3 bucket | Lambda environment variable + optional: theme setting URL | |

## Key Functions Reference

| Function | Purpose |
|---|---|
| `initStepper(root)` | Entry point — initializes everything for one stepper section |
| `processImage()` | Converts color image to B&W using threshold and contrast |
| `analyzeAndRenderColors()` | Detects dominant colors via median-cut algorithm |
| `processImageWithColorsOnCanvas()` | Color-selection-aware B&W conversion |
| `renderAdjustPreview()` | Re-renders Step 2 canvas with current settings |
| `renderTextPreview()` | Renders Step 3 canvas with logo + text + drag handles |
| `generateFullResLogoSvg()` | Vectorizes the processed image at 4x resolution via Potrace |
| `buildSvgWithTransforms()` | Builds final SVG using cached paths + transform attributes |
| `generateSvg()` | Orchestrates SVG generation (full-res or fallback) |
| `addTextToSvg()` | Injects `<text>` elements into an SVG string |
| `cropAndScaleSvg()` | Crops SVG to content bounds, sets to 40mm |
| `renderSvgToPngCanvas()` | Renders SVG string to a canvas for PNG export |
| `embedPngDpi()` | Embeds DPI metadata into PNG blob (modifies pHYs chunk) |
| `uploadToAws()` | Presign + PUT upload flow to S3 |
| `addToCart()` | Full add-to-cart flow: generate files, upload, cart API |
| `calculatePrice()` | Computes price for a product + quantity + fees |
| `handleTextDragStart/Move/End()` | Touch/mouse drag handlers for text and logo positioning |

## Environment Reference

| Resource | Identifier | Region |
|---|---|---|
| S3 Bucket | `ctc-engravings` | us-east-2 |
| Lambda (presign) | Existing presign function | us-east-2 |
| Shopify Store | `rdhjrk-ez.myshopify.com` | N/A |

## Dependencies

| Library | File | Version | Purpose |
|---|---|---|---|
| Potrace.js | `assets/potrace.js` | Custom build | High-quality raster-to-vector SVG conversion |
| ImageTracer | `assets/imagetracer_v1.2.6.js` | 1.2.6 | Fallback vectorization |
| Google Fonts | External CDN | Latest | 10 fonts for text customization |

## Testing Checklist

- [ ] Upload a color image — verify B&W conversion shows side-by-side
- [ ] Adjust threshold and contrast — verify live preview updates
- [ ] Toggle invert — verify colors flip
- [ ] Enable Advanced Color Selection — verify color palette appears
- [ ] Add 3 lines of text with different fonts — verify canvas preview
- [ ] Drag text and logo on Step 3 canvas — verify repositioning works
- [ ] Scale logo with slider — verify size changes
- [ ] Preview on Step 4 — verify frosted glass effect on both products
- [ ] Set quantities for both products — verify pricing updates correctly
- [ ] Add to cart — verify SVG and PNG upload to S3
- [ ] Check cart — verify line item properties contain S3 URLs and text details
- [ ] Check S3 bucket — verify SVG and PNG files exist
- [ ] Test "Text Only" mode — verify no logo, no text fees, text-only SVG generated
- [ ] Test without AWS endpoint configured — verify graceful fallback ("Not available")
- [ ] Download SVG and PNG — verify files open at 40mm / 300 DPI
- [ ] Test on mobile — verify touch drag works, responsive layout
- [ ] Test without customer login on Step 5 — verify login prompt shown
