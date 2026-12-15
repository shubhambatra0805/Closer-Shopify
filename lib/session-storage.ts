import { Session } from '@shopify/shopify-api';
import Cryptr from 'cryptr';
import { db, collections } from './firestore';

const cryptr = new Cryptr(process.env.ENCRYPTION_SECRET || 'default-secret-key');

export interface SessionData {
  id: string;
  shop: string;
  state: string;
  isOnline: boolean;
  accessToken?: string;
  scope?: string;
  expires?: string;
  refreshToken?: string;
  refreshTokenExpires?: string;
}

export const storeSession = async (session: Session): Promise<boolean> => {
  try {
    const sessionData: SessionData = {
      id: session.id,
      shop: session.shop,
      state: session.state,
      isOnline: session.isOnline,
      accessToken: session.accessToken,
      scope: session.scope,
      expires: session.expires?.toISOString(),
      refreshToken: session.refreshToken,
      refreshTokenExpires: session.refreshTokenExpires?.toISOString(),
    };

    const encrypted = cryptr.encrypt(JSON.stringify(sessionData));

    const batch = db.batch();
    const document = {
      data: encrypted,
      shop: session.shop,
      updatedAt: new Date().toISOString(),
    };
    batch.set(db.collection(collections.sessions).doc(session.id), document);
    batch.set(db.collection(collections.sessions).doc(session.shop), document);
    await batch.commit();

    return true;
  } catch (error) {
    console.error('Error storing session:', error);
    return false;
  }
};

export const loadSession = async (id: string): Promise<Session | undefined> => {
  try {
    const doc = await db.collection(collections.sessions).doc(id).get();
    const encrypted = doc.exists ? doc.data()?.data : undefined;

    if (!encrypted) {
      return undefined;
    }

    const decrypted = cryptr.decrypt(encrypted);
    const sessionData: SessionData = JSON.parse(decrypted);

    return new Session({
      ...sessionData,
      expires: sessionData.expires ? new Date(sessionData.expires) : undefined,
      refreshTokenExpires: sessionData.refreshTokenExpires
        ? new Date(sessionData.refreshTokenExpires)
        : undefined,
    });
  } catch (error) {
    console.error('Error loading session:', error);
    throw error;
  }
};

export const deleteSession = async (id: string): Promise<boolean> => {
  try {
    const session = await loadSession(id);
    const batch = db.batch();
    batch.delete(db.collection(collections.sessions).doc(id));
    if (session && session.shop !== id) {
      batch.delete(db.collection(collections.sessions).doc(session.shop));
    }
    await batch.commit();
    return true;
  } catch (error) {
    console.error('Error deleting session:', error);
    return false;
  }
};

export const findSessionsByShop = async (shop: string): Promise<Session[]> => {
  try {
    const session = await loadSession(shop);
    return session ? [session] : [];
  } catch (error) {
    console.error('Error finding sessions:', error);
    throw error;
  }
};
