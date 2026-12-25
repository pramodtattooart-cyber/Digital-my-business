import firebaseConfig from '../../../firebase-applet-config.json';

const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const API_KEY = firebaseConfig.apiKey;

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const AUTH_LOOKUP_URL = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(API_KEY)}`;

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export function encodeFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => encodeFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    return Array.isArray(val.arrayValue?.values)
      ? val.arrayValue.values.map(decodeFirestoreValue)
      : [];
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function decodeFirestoreDocument(doc: any): Record<string, any> | null {
  if (!doc || !doc.name) return null;
  const parts = String(doc.name).split('/');
  const id = parts[parts.length - 1];
  const out: Record<string, any> = { id };
  const fields = doc.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  if (doc.createTime && !out.createdAt) out.createdAt = doc.createTime;
  if (doc.updateTime && !out.updatedAt) out.updatedAt = doc.updateTime;
  return out;
}

function encodeFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && k !== 'id') {
      fields[k] = encodeFirestoreValue(v);
    }
  }
  return fields;
}

function buildAuthHeaders(bearerToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (bearerToken) {
    headers['Authorization'] = `Bearer ${bearerToken}`;
  }
  return headers;
}

export async function getFirestoreDoc(
  collectionName: string,
  docId: string,
  bearerToken?: string
): Promise<Record<string, any> | null> {
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: buildAuthHeaders(bearerToken),
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore GET ${collectionName}/${docId} failed (${res.status}): ${text}`);
  }
  const json = await res.json();
  return decodeFirestoreDocument(json);
}

export async function patchFirestoreDoc(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  merge: boolean = true,
  bearerToken?: string
): Promise<Record<string, any>> {
  const fields = encodeFields(data);
  const params = new URLSearchParams();
  params.set('key', API_KEY);
  if (merge) {
    for (const key of Object.keys(fields)) {
      params.append('updateMask.fieldPaths', key);
    }
  }
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}?${params.toString()}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: buildAuthHeaders(bearerToken),
    body: JSON.stringify({ fields }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore PATCH ${collectionName}/${docId} failed (${res.status}): ${text}`);
  }
  const json = await res.json();
  return decodeFirestoreDocument(json) || { id: docId, ...data };
}

export async function createFirestoreDoc(
  collectionName: string,
  data: Record<string, unknown>,
  docId?: string,
  bearerToken?: string
): Promise<Record<string, any>> {
  const fields = encodeFields(data);
  const params = new URLSearchParams();
  params.set('key', API_KEY);
  if (docId) {
    params.set('documentId', docId);
  }
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}?${params.toString()}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildAuthHeaders(bearerToken),
    body: JSON.stringify({ fields }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore POST ${collectionName} failed (${res.status}): ${text}`);
  }
  const json = await res.json();
  return decodeFirestoreDocument(json) || { id: docId || '', ...data };
}

export async function listFirestoreDocs(
  collectionName: string,
  pageSize: number = 100,
  bearerToken?: string
): Promise<Record<string, any>[]> {
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}?pageSize=${Math.min(Math.max(pageSize, 1), 300)}&key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: buildAuthHeaders(bearerToken),
    cache: 'no-store',
  });
  if (res.status === 404) return [];
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore LIST ${collectionName} failed (${res.status}): ${text}`);
  }
  const json = await res.json();
  if (!Array.isArray(json.documents)) return [];
  return json.documents
    .map(decodeFirestoreDocument)
    .filter((d: any): d is Record<string, any> => Boolean(d));
}

export async function runEqualityQuery(
  collectionName: string,
  fieldPath: string,
  value: string | number | boolean,
  limitCount: number = 50,
  bearerToken?: string
): Promise<Record<string, any>[]> {
  const url = `${FIRESTORE_BASE}:runQuery?key=${encodeURIComponent(API_KEY)}`;
  const structuredQuery = {
    from: [{ collectionId: collectionName }],
    where: {
      fieldFilter: {
        field: { fieldPath },
        op: 'EQUAL',
        value: encodeFirestoreValue(value),
      },
    },
    limit: Math.min(Math.max(limitCount, 1), 300),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: buildAuthHeaders(bearerToken),
    body: JSON.stringify({ structuredQuery }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore QUERY ${collectionName}.${fieldPath} failed (${res.status}): ${text}`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row: any) => row && row.document)
    .map((row: any) => decodeFirestoreDocument(row.document))
    .filter((d: any): d is Record<string, any> => Boolean(d));
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified?: boolean;
  photoURL?: string;
  googleUserId?: string;
  providerIds?: string[];
}

export async function verifyFirebaseIdTokenDetailed(
  idToken: string
): Promise<VerifiedFirebaseUser | null> {
  if (!idToken || typeof idToken !== 'string' || idToken.length < 20) {
    return null;
  }
  try {
    const res = await fetch(AUTH_LOOKUP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    const user = Array.isArray(data.users) ? data.users[0] : null;
    if (!user || !user.localId) return null;

    const providerInfo: Array<Record<string, any>> = Array.isArray(user.providerUserInfo)
      ? user.providerUserInfo
      : [];
    const googleProvider = providerInfo.find(
      (p) => String(p?.providerId || '') === 'google.com'
    );
    const providerIds = providerInfo
      .map((p) => String(p?.providerId || '').trim())
      .filter(Boolean);

    return {
      uid: String(user.localId),
      email: String(user.email || googleProvider?.email || '').trim().toLowerCase(),
      displayName: String(user.displayName || googleProvider?.displayName || '').trim(),
      emailVerified: Boolean(user.emailVerified || googleProvider),
      photoURL: String(user.photoUrl || googleProvider?.photoUrl || '').trim(),
      googleUserId: String(googleProvider?.rawId || googleProvider?.federatedId || '').trim(),
      providerIds,
    };
  } catch (err) {
    console.error('verifyFirebaseIdTokenDetailed error:', err);
    return null;
  }
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  return verifyFirebaseIdTokenDetailed(idToken);
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function verifyAdminRequest(req: Request): Promise<VerifiedFirebaseUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  // 1. Accept signed Admin Passcode session tokens (issued by /api/admin/auth)
  try {
    const { verifyAdminSessionToken } = await import('@/lib/server/admin-auth');
    const sessionCheck = verifyAdminSessionToken(token);
    if (sessionCheck.valid && sessionCheck.email) {
      return {
        uid: 'admin_session',
        email: sessionCheck.email.toLowerCase(),
        displayName: 'Admin',
        emailVerified: true,
      };
    }
  } catch (err) {
    console.error('Admin session token verification error:', err);
  }

  // 2. Verify Firebase ID Token
  const verified = await verifyFirebaseIdToken(token);
  if (!verified) return null;

  // 3. Verified owner email matches firestore.rules isAdmin() gate
  if (
    verified.email.toLowerCase() === 'pramodmehandiarts@gmail.com' &&
    verified.emailVerified !== false
  ) {
    return verified;
  }

  // 4. Check admins/{uid} collection or users/{uid}.role === 'admin'
  try {
    const adminDoc = await getFirestoreDoc('admins', verified.uid, token);
    if (adminDoc) return verified;

    const userDoc = await getFirestoreDoc('users', verified.uid, token);
    const role = String(userDoc?.role || '').toLowerCase();
    if (role === 'admin' || role === 'super_admin' || role === 'superadmin') {
      return verified;
    }
  } catch (err) {
    console.error('Admin verification lookup failed:', err);
  }
  return null;
}
