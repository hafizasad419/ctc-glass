# Wholesale Application System — Technical Documentation

## Overview

The wholesale application system allows B2B customers to apply for a wholesale account through a multi-step form on the Shopify storefront. The form collects business information, contacts, addresses, tax documents, and consent — then submits the data to AWS Lambda, which creates a Shopify customer record with structured metafields.

## Architecture

```
Browser (Shopify Storefront)
    |
    |-- File Upload --> ctc-wholesale-presign (Lambda)
    |                        |
    |                        v
    |                   ctc-wholesale (S3 Bucket)
    |
    +-- Form Submit --> ctc-wholesale-submit (Lambda)
                             |
                             v
                        Shopify Admin API
                        (Customer + Metafields + Tags)
```

## Components

### 1. Front-End (Shopify Theme)

**Files:**

| File | Purpose |
|---|---|
| `sections/wholesale-application-stepper.liquid` | HTML structure, Liquid template, section schema with configurable settings |
| `assets/wholesale-application-stepper.js` | All form logic: navigation, validation, file uploads, submission, draft saving |
| `assets/wholesale-application-stepper.css` | Styling, responsive layout, upload status states |
| `templates/page.ctc-wholesale.json` | Template that includes the wholesale section on the page |

**Section Settings (configured in Shopify Theme Editor):**

| Setting | Purpose |
|---|---|
| Title | Page heading |
| Description | Subtitle text |
| Terms & Conditions URL | Link for the terms checkbox |
| Education / Products Page URL | Link shown after successful submission |
| Presign Endpoint (S3 Upload) | AWS API Gateway URL for `ctc-wholesale-presign` |
| Submit Endpoint (Shopify) | AWS API Gateway URL for `ctc-wholesale-submit` |

**Form Steps:**

1. **Country & Business** — Country selection (searchable dropdown), state/province, business name, type, website, social media, referral source. Country-specific fields render dynamically (e.g., Mexico shows Razon Social / Regimen Fiscal).
2. **Contacts** — Primary contact (first name, last name, email, phone with country code, job title). Additional contacts can be added dynamically.
3. **Address** — Shipping/business address. State/province uses searchable dropdown for US/Canada/Mexico. PO Box detection with warning.
4. **Tax Information** — Conditional logic: US companies see tax-exempt options (reseller/nonprofit/no), international companies see optional VAT/tax ID fields. File uploads for certificates.
5. **Consent** — Terms acceptance and final sale acknowledgment checkboxes.
6. **Review & Submit** — Summary of all entered data with uploaded file links. Submit button POSTs to Lambda.

**Key Behaviors:**

- **Draft saving**: Form data is saved to `localStorage` on every input/change event (debounced at 1 second). Drafts are restored on page load. Cleared on successful submission.
- **File upload on select**: When a user selects a file, it is immediately uploaded to S3 via the presign Lambda. The UI shows "Uploading..." then "filename ✓" or "Upload failed." The S3 URL is stored in memory (`_uploadedFiles` object) and included in the final submission payload.
- **Graceful fallback**: If no endpoint URLs are configured (dev/preview mode), files are not uploaded and submission logs to console instead. The form remains fully functional for UI testing.
- **Validation**: Client-side validation runs on each step before allowing navigation. Includes email format checking, phone number normalization, address sanity checks, placeholder detection, country-aware postal code validation, and strict list matching for country/state dropdowns.

### 2. AWS Lambda: `ctc-wholesale-presign`

**Purpose:** Generates presigned S3 PUT URLs so the browser can upload documents directly to S3.

**Runtime:** Node.js 24.x

**Region:** us-east-2

**Environment Variables:**

| Key | Value |
|---|---|
| `BUCKET_NAME` | `ctc-wholesale` |
| `REGION` | `us-east-2` |

**IAM Permissions:** `s3:PutObject` on `arn:aws:s3:::ctc-wholesale/*`

**Request:**
```json
POST { "filename": "cert.pdf", "contentType": "application/pdf", "companyName": "Acme Corp" }
```

**Response:**
```json
{ "uploadUrl": "https://ctc-wholesale.s3...?X-Amz-...", "fileUrl": "https://ctc-wholesale.s3.us-east-2.amazonaws.com/2026-02-12_acme-corp/1707234567890_cert.pdf" }
```

**S3 Key Format:** `{date}_{company-slug}/{timestamp}_{sanitized-filename}`

**Allowed MIME Types:** PDF, JPEG, PNG, WebP, GIF, TIFF

**Security:** Presigned URLs expire after 5 minutes. CORS configured on S3 bucket.

### 3. AWS Lambda: `ctc-wholesale-submit`

**Purpose:** Receives the full form payload, creates/updates a Shopify customer, and writes metafields.

**Runtime:** Node.js 24.x

**Region:** us-east-2

**Timeout:** 15 seconds (multiple Shopify API calls)

**Environment Variables:**

| Key | Value |
|---|---|
| `SHOPIFY_STORE` | `rdhjrk-ez.myshopify.com` |
| `SHOPIFY_ACCESS_TOKEN` | `shpat_...` (rotate periodically, never commit to code) |

**Logic Flow:**

1. Validate required fields (`contact_email`, `business_name`)
2. Search Shopify for existing customer by email
3. If found: update customer (append `wholesale-pending` tag, write metafields)
4. If not found: create new customer with name, email, phone, address, tag, metafields
5. Return `{ success: true, customerId: ... }`

**Shopify API Version:** `2024-10`

**Shopify App:** "Wholesale Backend" (created via Dev Dashboard, scopes: `read_customers`, `write_customers`)

### 4. S3 Bucket: `ctc-wholesale`

**Region:** us-east-2

**Public Access:** Block public access OFF, bucket policy allows `s3:GetObject` on `*` (files are publicly readable via URL)

**CORS:** Allows PUT and GET from Shopify domains (`ctcglasses.com`, `*.myshopify.com`)

**Structure:**
```
ctc-wholesale/
  2026-02-12_acme-corp/
    1707234567890_resale-cert.pdf
    1707234568000_business-license.jpg
```

### 5. Shopify Customer Metafields

| Name | Key | Type | Purpose |
|---|---|---|---|
| Wholesale Application | `custom.wholesale_application` | JSON | Full application data blob — all form fields, contacts, addresses, documents array |
| Wholesale Status | `custom.wholesale_status` | Choice list (Single text) | `pending`, `approved`, or `rejected` — staff selects from dropdown |
| Wholesale Submitted At | `custom.wholesale_submitted_at` | Date and time | Submission timestamp |
| Wholesale Tax Certificate | `custom.wholesale_tax_certificate` | List of URLs | Clickable links to tax/resale certificates in S3 |
| Wholesale Business Document | `custom.wholesale_business_document` | List of URLs | Clickable links to business registration/license docs in S3 |
| Wholesale Notes | `custom.wholesale_notes` | Multi-line text | Internal staff notes (not written by Lambda — blank for staff use) |

All metafields have **Storefront API access OFF** and **Customer Account API access: No access**.

**Customer Tag:** `wholesale-pending` is added on submission. Staff can change it to `wholesale-approved` or `wholesale-rejected` as needed.

## Data Flow: What Gets Stored Where

| Data | Stored In |
|---|---|
| All form fields (business info, contacts, addresses, tax info, consent) | `custom.wholesale_application` JSON metafield |
| Application status | `custom.wholesale_status` metafield (choice list) |
| Submission timestamp | `custom.wholesale_submitted_at` metafield |
| Tax certificate file(s) | S3 bucket; URL(s) in `custom.wholesale_tax_certificate` metafield |
| Business document file(s) | S3 bucket; URL(s) in `custom.wholesale_business_document` metafield |
| Staff notes | `custom.wholesale_notes` metafield (manually entered by staff) |
| Quick status indicator | `wholesale-pending` tag on customer record |

## Things to Watch Out For

### Front-End

- **`_uploadedFiles` is in-memory only.** If the user refreshes the page after uploading a file but before submitting, the S3 URL reference is lost. The file still exists in S3 but won't be linked to the application. Draft save does NOT persist file uploads — only form field values.
- **Country selection drives conditional logic.** Changing the country re-renders state dropdowns, tax sections, and phone codes. Test thoroughly when adding new country-specific fields.
- **`getFormData()` collects everything as flat key-value pairs.** Additional contacts use indexed names like `contact_1_first_name`, `contact_2_email`, etc. The submit handler restructures these into an `additional_contacts` array before sending to Lambda.
- **Validation is client-side only.** The Lambda does minimal validation (just checks for email and business name). If you need server-side validation, add it to the Lambda.

### AWS / Lambda

- **The Shopify access token (`shpat_...`) must be kept secret.** It is stored as a Lambda environment variable. Never commit it to Git, front-end code, or logs. Rotate it if compromised.
- **Lambda timeout is 15 seconds.** If Shopify API is slow, the Lambda could time out. Monitor CloudWatch logs for timeout errors. Increase to 30 seconds if needed.
- **Node.js runtime needs periodic updates.** Node.js 24.x is current (as of Feb 2026). AWS will deprecate it around mid-2028. Update the runtime dropdown when AWS adds newer versions — the code is standard JS and does not need changes.
- **The presign Lambda allows `application/octet-stream` as a fallback content type.** Some browsers don't correctly report MIME types. This is intentional but means the S3 file might not have the correct Content-Type header.
- **S3 files are never deleted.** Even if an application is rejected, the uploaded documents remain in S3. Implement a cleanup policy if storage costs become a concern.

### Shopify

- **Customer search by email is the deduplication key.** If the same email submits twice, the existing customer is updated (metafields overwritten, tag preserved). This is intentional — the latest application replaces the previous one.
- **Metafield definitions must match Lambda code exactly.** If you rename a metafield key in Shopify, update the corresponding key in the Lambda's `buildMetafields()` function. Mismatched keys create orphaned metafields.
- **The `wholesale_application` JSON metafield is the source of truth.** Individual metafields (status, dates, URLs) are convenience fields for the admin UI. The JSON blob contains everything.
- **Metafield type for status is `single_line_text_field`** even though the Shopify definition is a "Choice list." Shopify choice lists are a UI-layer validation on top of single line text. The Lambda writes `"pending"` as a plain string and Shopify accepts it.

## Making Changes

| Change | What to Update | Lambda Change? |
|---|---|---|
| Add/remove form fields | `wholesale-application-stepper.liquid` + `.js` | No — JSON blob captures all fields automatically |
| Add new country-specific fields | `.js` (`renderCountryFields` function) | No |
| Change validation rules | `.js` (validation functions) | No |
| Restyle the form | `.css` | No |
| Add a new dedicated metafield | Shopify metafield definitions + Lambda `buildMetafields()` | Yes |
| Change a metafield key | Shopify metafield definitions + Lambda `buildMetafields()` | Yes |
| Add email notifications on submit | Lambda handler | Yes |
| Change allowed upload file types | Lambda `ALLOWED_TYPES` array | Yes |
| Increase file size limit | `.js` (10MB check in `initFileUploads`) + Lambda if enforcing server-side | Maybe |

## Environment Reference

| Resource | Identifier | Region |
|---|---|---|
| S3 Bucket | `ctc-wholesale` | us-east-2 |
| Lambda (presign) | `ctc-wholesale-presign` | us-east-2 |
| Lambda (submit) | `ctc-wholesale-submit` | us-east-2 |
| Shopify Store | `rdhjrk-ez.myshopify.com` | N/A |
| Shopify App | Wholesale Backend | N/A |
| Shopify API Version | 2024-10 | N/A |

## Testing Checklist

- [ ] Fill out all 6 steps with valid data
- [ ] Upload a document on Step 4 — verify "filename ✓" appears
- [ ] Submit the application — verify confirmation screen shows
- [ ] Check Shopify Admin > Customers — new customer with `wholesale-pending` tag
- [ ] Check customer metafields — all 5 populated correctly (application JSON, status, timestamp, file URLs)
- [ ] Check S3 bucket — uploaded file exists under the correct prefix
- [ ] Click the file URL in the metafield — document opens in browser
- [ ] Test with existing email — verify customer is updated, not duplicated
- [ ] Test with no endpoints configured — verify graceful fallback (console.log)
- [ ] Test on mobile — verify responsive layout
- [ ] Test draft save — fill partial form, refresh page, verify data restored
