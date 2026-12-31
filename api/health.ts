import type { IncomingMessage, ServerResponse } from 'node:http';

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  const providers = {
    gemini: Boolean(process.env.GEMINI_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
    fal: Boolean(process.env.FAL_KEY),
    replicate: Boolean(process.env.REPLICATE_API_TOKEN),
  };

  const payments = {
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    jazzcash: Boolean(process.env.JAZZCASH_MERCHANT_ID && process.env.JAZZCASH_INTEGRITY_SALT),
    easypaisa: Boolean(process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY),
    payfast: Boolean(process.env.PAYFAST_MERCHANT_ID && process.env.PAYFAST_SECURED_KEY),
  };

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      brand: 'MIRÉVA AI',
      tagline: 'Your Personal Fashion Universe',
      creator: 'Sardar Mobeen — Mobeen Digital Solutions',
      status: 'operational',
      timestamp: new Date().toISOString(),
      aiConfigured: Object.values(providers).some(Boolean),
      providers,
      paymentsConfigured: Object.values(payments).some(Boolean),
      payments,
    })
  );
}
