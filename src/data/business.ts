export const business = {
  name: 'Aaradhya Jewellers – Bhawaniganj Wale',
  proprietor: 'Vijay Kumar Jaiswal',
  phone: import.meta.env.VITE_BUSINESS_PHONE || '+91 91705 25454',
  email: import.meta.env.VITE_BUSINESS_EMAIL as string | undefined,
  hours: import.meta.env.VITE_BUSINESS_HOURS as string | undefined,
  shops: [
    { name: 'Shop 1', address: 'Bhawaniganj Bazar, Jaunpur, Uttar Pradesh – 222128' },
    { name: 'Shop 2', address: 'Shekhupur, Jaunpur, Uttar Pradesh – 222128' },
  ],
};
export const telephoneHref = `tel:${business.phone.replace(/[^+\d]/g, '')}`;
export const directionsHref = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
