import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

function getServiceAccount() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

  if (!serviceAccountJson) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY must be configured.');
  }

  let parsedServiceAccount: unknown;
  try {
    parsedServiceAccount = JSON.parse(serviceAccountJson);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY must contain valid JSON.');
  }

  if (
    typeof parsedServiceAccount !== 'object' ||
    parsedServiceAccount === null ||
    Array.isArray(parsedServiceAccount)
  ) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY must contain a service-account object.');
  }

  const account = parsedServiceAccount as Record<string, unknown>;
  const { project_id: projectId, client_email: clientEmail, private_key: privateKey } = account;

  if (
    typeof projectId !== 'string' ||
    typeof clientEmail !== 'string' ||
    typeof privateKey !== 'string'
  ) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_KEY must include project_id, client_email, and private_key.'
    );
  }

  return { projectId, clientEmail, privateKey };
}

if (!admin.apps.length) {
  const serviceAccount = getServiceAccount();

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: `${serviceAccount.projectId}.firebasestorage.app`,
  });

  console.log('Firebase Admin initialized successfully');
}

export const db = getFirestore(process.env.FIRESTORE_DATABASE_ID || 'default2');
export const auth = admin.auth();
export const storage = admin.storage();
export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;

// Firestore collections
export const collections = {
  sessions: 'sessions',
  shopifyTokenRefreshLocks: 'shopifyTokenRefreshLocks',
  merchants: 'merchants',
  settings: 'settings',
  submissions: 'submissions',
  analytics: 'analytics',
  users: 'users', // Store merchant user details
  impressions: 'impressions', // Store impression tracking
};

export default admin;
