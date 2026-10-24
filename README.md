# Aaradhya Jewellers

For Enhance Hosting, see [the deployment guide](docs/ENHANCE_DEPLOYMENT.md), including the required enquiry backend proxy, document-root confirmation, and production verification checklist. `.github/workflows/deploy.yml` builds and uploads an artifact, then deploys over SSH only after the documented secrets, verified target, and activation variable are configured. Deployment is disabled by default.

React + Vite + TypeScript jewellery catalogue. The existing enquiry modal, Contact page and general enquiry page all reuse `EnquiryForm`. There are no checkout or payment features.

## Development and verification

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

Vite's dev/preview server serves only the frontend. To exercise `/api/enquiry` locally, use the Vercel CLI's `vercel dev` with server environment variables in ignored `.env.local`, or test a deployed Vercel preview. Do not expect real email sending from `npm run dev` alone. Use Node 22 or later.

## Enquiry architecture

`EnquiryForm → sendEnquiry → POST /api/enquiry → Vercel Function → Resend → configured business recipient`

`api/enquiry.ts` is a root-level serverless function, outside the React bundle. It validates required name/email/phone and optional city/message/interest/product metadata; trims fields; rejects malformed types, lengths, control characters and unsafe URLs; limits request size; escapes all user values in branded HTML; supplies a plain-text alternative; and sets `replyTo` to the customer email. Product name/code/URL come from the selected product, including enquiries launched from catalogue cards. General enquiries omit the product section. The hidden `website` honeypot silently discards filled submissions. Future durable rate limiting or Turnstile checks should run before email delivery; no unreliable in-memory rate limiter is used.

API response statuses: 200 accepted, 400 invalid request, 405 non-POST, 500 configuration/provider failure. A provider acceptance is not a guarantee of inbox delivery. The browser shows a generic failure, keeps entered details for retry, disables sending while pending, and displays success without closing the modal; customer fields are reset after success. No provider details or secrets are sent to the browser.

## Exact Vercel setup

1. Vercel → **Aaradhya Jewellers Project → Settings → Environment Variables**.
2. Add `RESEND_API_KEY` with **your existing Resend key**. Never paste it into source or chat and never prefix it with `VITE_`.
3. Add `ENQUIRY_TO_EMAIL` with the single business email address that should receive enquiries.
4. Optionally add `ENQUIRY_FROM_EMAIL`. Testing default: `Aaradhya Jewellers <onboarding@resend.dev>`. After verifying a sending domain in Resend, configure an address on that domain, such as `Aaradhya Jewellers <enquiry@aaradhyajewellers.com>`.
5. Select Production and any Preview/Development environments where you intend to test. Save, then redeploy the latest commit so the variables apply.
6. Use Vite framework settings, build command `npm run build`, output directory `dist`, and Node 22 or later. `vercel.json` resolves files/functions first, returns 404 for unknown API paths, and falls back to `index.html` only for frontend routes.

The `resend.dev` testing sender can send only to the email associated with your Resend account. For another recipient, verify your own sending domain and set `ENQUIRY_FROM_EMAIL` accordingly. No new API key is needed.

Optional public display settings remain in `.env.example`: business email/phone/hours, site URL and other business fields. These are separate from the server recipient. Both real shop addresses and proprietor are configured in `src/data/business.ts`.

## Test on the deployed website

1. Open a product detail page, click **Enquire now**, and enter your own name, email and valid phone. Add city/message and submit.
2. In browser Developer Tools → Network, confirm `POST /api/enquiry` returns JSON with `success: true`. The page should show “Thank you!” and the modal should remain open.
3. Check the business inbox and spam folder. Confirm the selected product name, code and URL are present. Click Reply and confirm the recipient is your customer email.
4. Submit Contact and `/enquiry` forms. Check selected interests appear and Product Details is absent.
5. Refresh `/product/royal-kundan-necklace`, `/jewellery`, `/collections`, `/about`, `/contact`, `/enquiry`; they should load the application. Visiting `/api/enquiry` with GET should return JSON 405, not the homepage.

For failures: Vercel → Project → **Logs** → filter the runtime/function requests for `/api/enquiry` at the submission time. Logs include configuration failure, generic failure, provider rejection category, or an accepted email ID; they intentionally exclude keys, request bodies and customer details. In Resend → **Emails**, locate the matching recipient/time or logged email ID, inspect delivery/bounce status, and check API logs when a send was rejected. A successful HTTP response only confirms Resend accepted the message.

## Git safety

`.env`, `.env.local`, `.env.production`, all `.env.*` and `.vercel/` are ignored. Only the blank `.env.example` is committable. The browser never imports Resend and the API key is read only as `process.env.RESEND_API_KEY`. Tests use a non-secret placeholder and injected delivery, with no real emails sent.

## Content before launch

Products are illustrative mock data; replace with approved photography and verified specifications. Images load from Unsplash and fonts from Google Fonts. No real customer reviews are fabricated. Review draft privacy/terms with the business before publication. Route-level code splitting, responsive styles, keyboard focus, native modal containment and image lazy-loading remain intact.
