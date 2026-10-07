import type { Enquiry } from '../types/enquiry';
const failure = "We couldn't send your enquiry right now. Please try again.";
export async function sendEnquiry(enquiry: Enquiry): Promise<void> {
  try {
    const response = await fetch('/api/enquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enquiry),
    });
    const result: unknown = await response.json();
    if (!response.ok || !result || typeof result !== 'object' || !('success' in result) || result.success !== true) throw new Error(failure);
  } catch {
    throw new Error(failure);
  }
}
