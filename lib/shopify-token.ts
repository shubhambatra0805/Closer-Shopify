import { randomUUID } from 'crypto';
import type { Session } from '@shopify/shopify-api';
import { db, collections, Timestamp } from './firestore';
import shopify from './shopify';
import { loadSession, storeSession } from './session-storage';

const ACCESS_TOKEN_REFRESH_WINDOW_MS = 5 * 60 * 1000;
const TOKEN_LOCK_TTL_MS = 60 * 1000;
const TOKEN_LOCK_WAIT_MS = 30 * 1000;
const TOKEN_LOCK_POLL_MS = 250;
const SHOP_DOMAIN_PATTERN = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

function isAccessTokenUsable(session: Session | undefined): boolean {
  return Boolean(
    session?.accessToken &&
    session.expires instanceof Date &&
    session.expires.getTime() > Date.now() + ACCESS_TOKEN_REFRESH_WINDOW_MS
  );
}

async function loadOfflineSession(shop: string): Promise<Session | undefined> {
  return (
    (await loadSession(shopify.session.getOfflineId(shop))) ??
    (await loadSession(shop))
  );
}

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function getValidOfflineSession(shop: string): Promise<Session | undefined> {
  const normalizedShop = shop.trim().toLowerCase();
  if (!SHOP_DOMAIN_PATTERN.test(normalizedShop)) {
    throw new Error('Invalid Shopify shop domain');
  }

  let session = await loadOfflineSession(normalizedShop);
  if (!session?.accessToken || session.isOnline) {
    return undefined;
  }

  if (isAccessTokenUsable(session)) {
    return session;
  }

  const lockRef = db
    .collection(collections.shopifyTokenRefreshLocks)
    .doc(normalizedShop);
  const lockId = randomUUID();
  const waitUntil = Date.now() + TOKEN_LOCK_WAIT_MS;

  while (Date.now() < waitUntil) {
    const acquired = await db.runTransaction(async (transaction) => {
      const lockSnapshot = await transaction.get(lockRef);
      const currentExpiry = lockSnapshot.data()?.expiresAt;
      const currentExpiryMs =
        currentExpiry && typeof currentExpiry.toMillis === 'function'
          ? currentExpiry.toMillis()
          : 0;

      if (currentExpiryMs > Date.now()) {
        return false;
      }

      transaction.set(lockRef, {
        lockId,
        expiresAt: Timestamp.fromMillis(Date.now() + TOKEN_LOCK_TTL_MS),
      });
      return true;
    });

    if (acquired) {
      try {
        session = await loadOfflineSession(normalizedShop);
        if (!session?.accessToken || session.isOnline) {
          return undefined;
        }

        if (isAccessTokenUsable(session)) {
          return session;
        }

        const result = session.refreshToken
          ? await shopify.auth.refreshToken({
              shop: normalizedShop,
              refreshToken: session.refreshToken,
            })
          : await shopify.auth.migrateToExpiringToken({
              shop: normalizedShop,
              nonExpiringOfflineAccessToken: session.accessToken,
            });

        if (!result.session.accessToken) {
          throw new Error('Shopify returned a session without an access token');
        }

        if (!(await storeSession(result.session))) {
          throw new Error('Could not persist the rotated Shopify token');
        }

        return result.session;
      } catch (error) {
        console.error('Shopify token refresh or migration failed', {
          shop: normalizedShop,
          message: error instanceof Error ? error.message : 'Unknown error',
        });
        throw error;
      } finally {
        await db.runTransaction(async (transaction) => {
          const lockSnapshot = await transaction.get(lockRef);
          if (lockSnapshot.data()?.lockId === lockId) {
            transaction.delete(lockRef);
          }
        });
      }
    }

    await wait(TOKEN_LOCK_POLL_MS);
    session = await loadOfflineSession(normalizedShop);
    if (isAccessTokenUsable(session)) {
      return session;
    }
  }

  throw new Error(`Timed out waiting for Shopify token refresh for ${normalizedShop}`);
}
