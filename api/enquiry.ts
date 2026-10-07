import type { IncomingMessage, ServerResponse } from 'node:http';
export interface EnquiryRequest extends IncomingMessage { body: unknown; }
export interface EnquiryResponse extends ServerResponse {
  status(code: number): EnquiryResponse;
  json(body: { success: boolean; message: string }): EnquiryResponse;
}
import { Resend } from 'resend';

interface EnquiryPayload {
  name: string;
  email: string;
  phone: string;
  city?: string;
  message?: string;
  interest?: string;
  productName?: string;
  productCode?: string;
  productUrl?: string;
  website?: string;
}
interface EmailContent {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
}
const failure = "We couldn't send your enquiry right now. Please try again.";
const success = { success: true, message: 'Enquiry sent successfully.' };
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const limits: Record<keyof EnquiryPayload, number> = {
  name: 100, email: 254, phone: 30, city: 100, message: 3000,
  interest: 100, productName: 200, productCode: 80, productUrl: 2048, website: 200,
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]!));

export function validatePayload(body: unknown): EnquiryPayload | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some(key => !Object.prototype.hasOwnProperty.call(limits, key))) return null;
  const cleaned: Record<string, string> = {};
  for (const [key, max] of Object.entries(limits)) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.length > max) return null;
    const trimmed = value.trim();
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(trimmed)) return null;
    if (key !== 'message' && /[\r\n]/.test(trimmed)) return null;
    cleaned[key] = trimmed;
  }
  if (!cleaned.name || cleaned.name.length < 2 || !emailPattern.test(cleaned.email || '')) return null;
  if (!/^\+?[\d\s()-]+$/.test(cleaned.phone || '')) return null;
  const digits = cleaned.phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (cleaned.productUrl) {
    try {
      const url = new URL(cleaned.productUrl);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    } catch { return null; }
  }
  return cleaned as unknown as EnquiryPayload;
}

export function renderEmail(data: EnquiryPayload) {
  const row = (label: string, value?: string) => value ? `<tr><td style="padding:8px 12px 8px 0;color:#766c65;vertical-align:top;width:110px">${label}</td><td style="padding:8px 0;word-break:break-word">${escapeHtml(value)}</td></tr>` : '';
  const heading = (text: string) => `<h2 style="font-size:12px;letter-spacing:2px;color:#7b1e2b;margin:28px 0 12px">${text}</h2>`;
  const hasProduct = !!(data.productName || data.productCode || data.productUrl);
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#faf7f0;font-family:Arial,sans-serif;color:#352d29"><table role="presentation" style="width:100%;border-collapse:collapse"><tr><td style="padding:24px 12px"><table role="presentation" style="width:100%;max-width:650px;margin:auto;border-collapse:collapse;background:#fff"><tr><td style="padding:28px 24px;background:#7b1e2b;border-bottom:3px solid #c9a24d;color:#fff"><div style="font-family:Georgia,serif;font-size:25px;letter-spacing:2px">AARADHYA JEWELLERS</div><p style="margin:12px 0 0;font-size:14px">New Jewellery Enquiry</p></td></tr><tr><td style="padding:8px 24px 28px;font-size:14px;line-height:1.6">${heading('CUSTOMER DETAILS')}<table style="width:100%;border-collapse:collapse">${row('Name',data.name)}${row('Email',data.email)}${row('Phone',data.phone)}${row('City',data.city)}${row('Interested in',data.interest)}</table>${hasProduct?`${heading('PRODUCT DETAILS')}<table style="width:100%;border-collapse:collapse">${row('Product',data.productName)}${row('Product code',data.productCode)}${row('Product URL',data.productUrl)}</table>`:''}${data.message?`${heading('MESSAGE')}<p style="white-space:pre-wrap;word-break:break-word;margin:0">${escapeHtml(data.message)}</p>`:''}<p style="border-top:1px solid #e4ddd1;margin:28px 0 0;padding-top:20px;font-size:11px;color:#766c65">Enquiry received from Aaradhya Jewellers Website.<br/>Reply to this email to contact the customer.</p></td></tr></table></td></tr></table></body></html>`;
  const text = ['AARADHYA JEWELLERS','New Jewellery Enquiry','','CUSTOMER DETAILS',`Name: ${data.name}`,`Email: ${data.email}`,`Phone: ${data.phone}`,data.city && `City: ${data.city}`,data.interest && `Interested in: ${data.interest}`,hasProduct && '\nPRODUCT DETAILS',data.productName && `Product: ${data.productName}`,data.productCode && `Product Code: ${data.productCode}`,data.productUrl && `Product URL: ${data.productUrl}`,data.message && `\nMESSAGE\n${data.message}`,'\nEnquiry received from Aaradhya Jewellers Website'].filter(Boolean).join('\n');
  return {html, text};
}

async function deliver(content: EmailContent): Promise<boolean> {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send(content);
  if (error || !data?.id) {
    // Log the provider error classification only, never credentials or customer data.
    console.error('Enquiry email rejected', { category: error?.name || 'missing_email_id' });
    return false;
  }
  console.info('Enquiry email accepted', { emailId: data.id });
  return true;
}

// Delivery injection keeps API tests deterministic and avoids sending real test emails.
export function createEnquiryHandler(send: (content: EmailContent) => Promise<boolean> = deliver) {
  return async (req: EnquiryRequest, res: EnquiryResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({ success: false, message: 'Only POST requests are allowed.' });
    }
    try {
      const type = req.headers['content-type'];
      if (typeof type !== 'string' || type.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return res.status(400).json({ success: false, message: 'Please submit a valid enquiry.' });
      }
      let body: unknown;
      try { body = req.body; } catch { return res.status(400).json({success:false,message:'Please submit a valid enquiry.'}); }
      if (typeof body === 'string') {
        if (Buffer.byteLength(body) > 16384) return res.status(400).json({success:false,message:'Please submit a valid enquiry.'});
        try { body = JSON.parse(body); } catch { return res.status(400).json({success:false,message:'Please submit a valid enquiry.'}); }
      }
      if (Buffer.byteLength(JSON.stringify(body) || '') > 16384) return res.status(400).json({success:false,message:'Please submit a valid enquiry.'});
      // Silently discard honeypot submissions before invoking the email provider.
      if (body && typeof body === 'object' && !Array.isArray(body) && typeof (body as Record<string, unknown>).website === 'string' && (body as EnquiryPayload).website?.trim()) return res.status(200).json(success);
      const payload = validatePayload(body);
      if (!payload) return res.status(400).json({ success: false, message: 'Please check your name, email, phone and message, then try again.' });
      const to = process.env.ENQUIRY_TO_EMAIL?.trim();
      if (!process.env.RESEND_API_KEY || !to || !emailPattern.test(to) || /[\r\n]/.test(to)) {
        console.error('Enquiry email configuration is missing or invalid.');
        return res.status(500).json({ success: false, message: failure });
      }
      const sent = await send({
        from: process.env.ENQUIRY_FROM_EMAIL?.trim() || 'Aaradhya Jewellers <onboarding@resend.dev>',
        to, replyTo: payload.email,
        subject: `New Jewellery Enquiry - ${payload.productCode || 'Aaradhya Jewellers'}`,
        ...renderEmail(payload),
      });
      return res.status(sent ? 200 : 500).json(sent ? success : { success: false, message: failure });
    } catch {
      console.error('Enquiry delivery failed unexpectedly.');
      return res.status(500).json({ success: false, message: failure });
    }
  };
}
export default createEnquiryHandler();
