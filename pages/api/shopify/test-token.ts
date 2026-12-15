import type { NextApiRequest, NextApiResponse } from 'next';
import { getValidOfflineSession } from '../../../lib/shopify-token';
import { validateShopDomain } from '../../../lib/auth-helpers';

/**
 * Check whether a shop has a valid Shopify session.
 * Requires: Authorization: Bearer EXTERNAL_API_TOKEN
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization || '';
  const externalToken = process.env.EXTERNAL_API_TOKEN;
  if (!externalToken || authHeader !== `Bearer ${externalToken}`) {
    return res.status(401).json({ error: 'Unauthorized: invalid or missing external token' });
  }

  const { shop } = req.body || {};
  if (!shop || typeof shop !== 'string' || !validateShopDomain(shop)) {
    return res.status(400).json({ error: 'Valid shop parameter is required' });
  }

  try {
    const session = await getValidOfflineSession(shop);
    return res.status(200).json({
      shop,
      found: !!session,
      hasAccessToken: !!session?.accessToken,
      expiresAt: session?.expires?.toISOString() ?? null,
      refreshTokenExpiresAt: session?.refreshTokenExpires?.toISOString() ?? null,
    });
  } catch (error) {
    console.error('Error testing Shopify session:', error);
    return res.status(500).json({ error: 'Failed to check Shopify session' });
  }
}
