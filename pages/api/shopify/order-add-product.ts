import type { NextApiRequest, NextApiResponse } from 'next';
import type { Session } from '@shopify/shopify-api';
import { getSessionFromRequest, validateShopDomain } from '../../../lib/auth-helpers';
import { getValidOfflineSession } from '../../../lib/shopify-token';
import { SHOPIFY_API_VERSION } from '../../../lib/shopify-api-version';

const PRODUCT_VARIANT_QUERY = `query getFirstVariant($id: ID!) {
  product(id: $id) {
    variants(first:1) { edges { node { id } } }
  }
}`;

const ORDER_EDIT_BEGIN = `
  mutation beginEdit($id: ID!) {
    orderEditBegin(id: $id) {
      calculatedOrder {
        id
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const ORDER_EDIT_ADD_VARIANT = `
  mutation addVariant(
    $id: ID!
    $variantId: ID!
    $quantity: Int!
  ) {
    orderEditAddVariant(
      id: $id
      variantId: $variantId
      quantity: $quantity
    ) {
      calculatedOrder {
        id
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const ORDER_EDIT_COMMIT = `
  mutation commitEdit($id: ID!, $notify: Boolean!) {
    orderEditCommit(
      id: $id
      notifyCustomer: $notify
    ) {
      order {
        id
        name
      }
      userErrors {
        field
        message
      }
    }
  }
`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // CORS
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { shop: bodyShop, orderId, productId, variantId, quantity = 1 } = req.body || {};
  if (!orderId || (!productId && !variantId)) {
    return res.status(400).json({ error: 'Missing orderId and productId/variantId in request body' });
  }

  // Convert orderId to GID format if numeric
  let orderGid = String(orderId);
  if (!orderGid.startsWith('gid://')) {
    orderGid = `gid://shopify/Order/${orderId}`;
    console.log('📦 Converted orderId to GID:', orderGid);
  }

  // Validate session or external token
  const session = await getSessionFromRequest(req);
  const authHeader = req.headers.authorization || '';
  const externalToken = process.env.EXTERNAL_API_TOKEN;
  const isExternal = externalToken && authHeader === `Bearer ${externalToken}`;
  
  // For external calls, suppress session errors (expected behavior)
  if (isExternal && !session) {
    console.log('🔑 External API call detected - will fetch token from Firestore');
  } else if (!session && !isExternal) {
    return res.status(401).json({ error: 'Unauthorized: missing session or invalid external token' });
  }

  let shop = session?.shop || bodyShop;
  if (typeof shop !== 'string') {
    return res.status(400).json({ error: 'Invalid shop domain' });
  }
  if (shop && !shop.endsWith('.myshopify.com') && !shop.includes('.')) shop = `${shop}.myshopify.com`;
  if (!shop || !validateShopDomain(shop)) return res.status(400).json({ error: 'Invalid shop domain', shop });

  let tokenSession: Session | undefined;
  try {
    tokenSession = session?.accessToken ? session : await getValidOfflineSession(shop);
  } catch (error) {
    console.error('Could not refresh Shopify session for order edit:', {
      shop,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
    return res.status(503).json({ error: 'Shopify session could not be refreshed' });
  }
  let accessToken = tokenSession?.accessToken;
  if (!accessToken && process.env.NODE_ENV !== 'production') {
    accessToken = process.env.SHOPIFY_ADMIN_TOKEN;
  }
  
  if (!accessToken) {
    console.log('❌ No access token available after all attempts');
    console.log('💡 Hint: Make sure the shop has installed the app and has an active session in Firestore');
    return res.status(401).json({ 
      error: 'Unauthorized: no access token available', 
      shop,
      hint: 'Shop must install the app and have a valid session'
    });
  }
  
  console.log('✅ Access token is available, proceeding with Shopify API call');

  try {
    // Determine variant to use: prefer variantId if provided, otherwise fetch first variant for product
    let variantGid: string | undefined;

    if (variantId) {
      variantGid = String(variantId).startsWith('gid://') ? variantId : `gid://shopify/ProductVariant/${variantId}`;
      console.log('OrderAddProduct - using provided variantId:', variantGid);
    } else {
      // Convert numeric product id to GID if needed
      const productGid = String(productId).startsWith('gid://') ? productId : `gid://shopify/Product/${productId}`;

      // 1) Fetch first variant for product
      const variantPayload = { query: PRODUCT_VARIANT_QUERY, variables: { id: productGid } };
      console.log('OrderAddProduct - fetching product variant:', { shop, variables: variantPayload.variables });

      const variantResp = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
        body: JSON.stringify(variantPayload),
      });

      console.log('🔍 Shopify API response status:', variantResp.status);
      
      if (!variantResp.ok) {
        const errorText = await variantResp.text();
        console.error('❌ Shopify API error:', variantResp.status, errorText);
        return res.status(variantResp.status).json({ 
          error: 'Shopify API request failed', 
          status: variantResp.status,
          details: errorText 
        });
      }

      const variantData = await variantResp.json();
      if (variantData.errors) {
        console.error('OrderAddProduct - Product variant query errors:', variantData.errors);
        return res.status(500).json({ error: 'Failed to fetch product variant', details: variantData });
      }

      const variantNode = variantData.data?.product?.variants?.edges?.[0]?.node;
      if (!variantNode || !variantNode.id) {
        return res.status(404).json({ error: 'No variant found for product', productId: productGid });
      }

      variantGid = variantNode.id;
    }

    // 2) Begin order edit
    const beginBody = { query: ORDER_EDIT_BEGIN, variables: { id: orderGid } };
    console.log('OrderAddProduct - begin edit payload:', { shop, variables: beginBody.variables });
    const beginResp = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
      body: JSON.stringify(beginBody),
    });
    const beginData = await beginResp.json();
    if (beginData.errors || beginData.data?.orderEditBegin?.userErrors?.length) {
      console.error('OrderAddProduct - orderEditBegin errors:', beginData.errors || beginData.data.orderEditBegin.userErrors);
      return res.status(500).json({ error: 'orderEditBegin failed', details: beginData });
    }

    const calculatedOrderId = beginData.data.orderEditBegin.calculatedOrder.id;

    // 3) Add variant to the calculated order
    const addBody = { query: ORDER_EDIT_ADD_VARIANT, variables: { id: calculatedOrderId, variantId: variantGid, quantity: Number(quantity) } };
    console.log('OrderAddProduct - add variant payload:', { shop, variables: addBody.variables });

    const addResp = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
      body: JSON.stringify(addBody),
    });

    const addData = await addResp.json();
    if (addData.errors || addData.data?.orderEditAddVariant?.userErrors?.length) {
      console.error('OrderAddProduct - orderEditAddVariant errors:', addData.errors || addData.data.orderEditAddVariant.userErrors);
      return res.status(500).json({ error: 'orderEditAddVariant failed', details: addData });
    }

    // 4) Commit edit
    const commitBody = { query: ORDER_EDIT_COMMIT, variables: { id: calculatedOrderId, notify: false } };
    console.log('OrderAddProduct - commit payload:', { shop, variables: commitBody.variables });

    const commitResp = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
      body: JSON.stringify(commitBody),
    });

    const commitData = await commitResp.json();
    if (commitData.errors || commitData.data?.orderEditCommit?.userErrors?.length) {
      console.error('OrderAddProduct - orderEditCommit errors:', commitData.errors || commitData.data.orderEditCommit.userErrors);
      return res.status(500).json({ error: 'orderEditCommit failed', details: commitData });
    }

    return res.status(200).json({ success: true, commit: commitData });
  } catch (err: any) {
    console.error('OrderAddProduct - unexpected error:', err);
    return res.status(500).json({ error: err?.message || 'Unknown error' });
  }
}
