# Aaradhya Jewellers

Responsive React + Vite + TypeScript jewellery catalogue. Customers browse and enquire; there is no checkout or payment functionality.

## Run locally

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

## Connect email delivery

Copy `.env.example` to `.env`, then choose either:

1. **EmailJS:** Set `VITE_EMAIL_SERVICE_ID`, `VITE_EMAIL_TEMPLATE_ID`, and `VITE_EMAIL_PUBLIC_KEY`. Configure the template recipient to the real business email **in the EmailJS dashboard**. Template variables: `subject`, `name`, `email`, `reply_to`, `phone`, `city`, `interest`, `message`, `product_name`, `product_code`, `product_url`. Restrict allowed origins in EmailJS to your domain. Only the public key belongs in the browser.
2. **Backend:** Set `VITE_API_URL` to your API base URL (for example `https://api.example.com/api`). The frontend posts JSON to `${VITE_API_URL}/enquiry`. The endpoint must validate input, limit request rate, send email to a fixed business recipient, and return a 2xx response **only when the email provider accepts delivery**. Add CORS for the website origin if cross-origin. Keep all private email credentials on the server.

An unconfigured service displays an error and never a false success. The form validates required fields and prevents duplicate submissions while sending. A successful provider/API response displays the thank-you message.

## Business configuration

Optional public variables: `VITE_BUSINESS_EMAIL`, `VITE_BUSINESS_PHONE`, `VITE_BUSINESS_ADDRESS`, `VITE_BUSINESS_HOURS`, `VITE_DIRECTIONS_URL`, `VITE_SITE_URL` (absolute website URL, for canonical metadata). These are build-time values: rebuild after changes.

## Content before launch

Products in `src/data/products.ts` are clearly identified illustrative mock data. Replace them with approved jewellery photography and verified specifications. Unsplash images and Google Fonts currently load externally. No real customer reviews are fabricated. Replace the testimonial holding section only with consented customer reviews. Privacy/terms pages are labelled drafts and need the business's approved policy, contact and retention details.

Collections and categories are separate data modules. Components consume typed product objects; replace the data import with a repository/API service when connecting a CMS. Product structured data should be generated from verified production data; no fabricated prices or reviews are emitted.

## Deployment

Import this repository into Vercel. Build command: `npm run build`; output: `dist`. Add public environment variables in project settings. `vercel.json` rewrites client routes to `index.html`, allowing deep links and browser refresh. Other hosts need the same SPA fallback. No deployment is performed by this local build.

## Accessibility and performance

Native modal dialog provides focus containment, Escape handling and focus restoration. Forms have labels and validation feedback. Mobile navigation, responsive grids, reduced-motion styling, lazy-loaded product images and route-level code splitting are included. Catalogue photography uses width-limited responsive image URLs. Verify real email delivery, keyboard/mobile interactions and approved content before launch.
