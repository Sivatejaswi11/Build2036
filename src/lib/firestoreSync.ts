import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { BusinessRecord, SupportedLanguage } from '../types/aabe.ts';

export interface FirestoreMapPin {
  pinId: string;
  businessId: string;
  ownerUid: string;
  title: string;
  pinType: 'hub' | 'supplier' | 'customer' | 'opportunity';
  cityLabel: string;
  lat: number;
  lng: number;
  note: string;
}

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function sanitizeId(raw: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return ID_REGEX.test(cleaned) ? cleaned : `id_${Date.now()}`;
}

export async function syncOwnerProfileToFirestore(
  firebaseUser: User,
  preferredLanguage: SupportedLanguage
): Promise<void> {
  if (!firebaseUser.uid || !firebaseUser.emailVerified) return;

  const uid = sanitizeId(firebaseUser.uid, 128);
  const lang: SupportedLanguage = ['en', 'te', 'hi'].includes(preferredLanguage) ? preferredLanguage : 'en';
  const displayName = clampString(firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Owner', 100, 'Owner');

  const publicPath = `users/${uid}/public/profile`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'public', 'profile'),
      {
        uid,
        displayName,
        preferredLanguage: lang,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  if (firebaseUser.email) {
    const privatePath = `users/${uid}/private/info`;
    try {
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          uid,
          email: clampString(firebaseUser.email, 200),
          emailVerified: true,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export async function syncBusinessWorkspaceToFirestore(
  firebaseUser: User,
  business: BusinessRecord
): Promise<string | null> {
  if (!firebaseUser.uid || !firebaseUser.emailVerified || business.isDemo) return null;

  const uid = sanitizeId(firebaseUser.uid, 128);
  const businessDocId = sanitizeId(`biz_${business.id}`, 64);
  const docPath = `businesses/${businessDocId}`;
  const docRef = doc(db, 'businesses', businessDocId);

  const safeName = clampString(business.name, 120, 'My Business');
  const safeCategory = sanitizeId(business.category || 'hybrid', 48);
  const safeLocation = clampString(business.location, 120, '');
  const safeLang: SupportedLanguage = ['en', 'te', 'hi'].includes(business.language) ? business.language : 'en';

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        businessId: businessDocId,
        sqlBusinessId: business.id,
        ownerUid: uid,
        name: safeName,
        category: safeCategory,
        location: safeLocation,
        language: safeLang,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (existingSnap.data()?.status !== 'archived') {
      await updateDoc(docRef, {
        name: safeName,
        category: safeCategory,
        location: safeLocation,
        language: safeLang,
        updatedAt: serverTimestamp(),
      });
    }
    return businessDocId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export function subscribeBusinessMapPins(
  firebaseUser: User | null,
  sqlBusinessId: number,
  onPins: (pins: FirestoreMapPin[]) => void,
  onPermissionError?: (err: Error) => void
): Unsubscribe {
  if (!firebaseUser || !firebaseUser.emailVerified) {
    onPins([]);
    return () => {};
  }

  const uid = sanitizeId(firebaseUser.uid, 128);
  const businessDocId = sanitizeId(`biz_${sqlBusinessId}`, 64);
  const collectionPath = `businesses/${businessDocId}/mapPins`;

  const pinsQuery = query(
    collection(db, 'businesses', businessDocId, 'mapPins'),
    where('ownerUid', '==', uid)
  );

  return onSnapshot(
    pinsQuery,
    (snapshot) => {
      const items: FirestoreMapPin[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          pinId: String(data.pinId || d.id),
          businessId: String(data.businessId || businessDocId),
          ownerUid: String(data.ownerUid || uid),
          title: String(data.title || 'Saved Location'),
          pinType: (['hub', 'supplier', 'customer', 'opportunity'].includes(data.pinType)
            ? data.pinType
            : 'supplier') as FirestoreMapPin['pinType'],
          cityLabel: String(data.cityLabel || ''),
          lat: Number(data.lat),
          lng: Number(data.lng),
          note: String(data.note || ''),
        };
      });
      onPins(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrapped) {
        if (onPermissionError && wrapped instanceof Error) {
          onPermissionError(wrapped);
        }
      }
    }
  );
}

export async function saveBusinessMapPin(
  firebaseUser: User,
  business: BusinessRecord,
  input: {
    title: string;
    pinType: 'hub' | 'supplier' | 'customer' | 'opportunity';
    cityLabel: string;
    lat: number;
    lng: number;
    note: string;
  }
): Promise<void> {
  if (!firebaseUser.uid || !firebaseUser.emailVerified) {
    throw new Error('Please sign in with a verified Google account to save custom map pins.');
  }

  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error('Coordinates must be valid latitude/longitude values.');
  }

  // Ensure parent BusinessWorkspace exists in Firestore (Master Gate prerequisite)
  const businessDocId = await syncBusinessWorkspaceToFirestore(firebaseUser, business);
  if (!businessDocId) {
    throw new Error('Custom map pins can be saved once you set up your own business workspace.');
  }

  const uid = sanitizeId(firebaseUser.uid, 128);
  const pinId = sanitizeId(`pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, 64);
  const docPath = `businesses/${businessDocId}/mapPins/${pinId}`;

  try {
    await setDoc(doc(db, 'businesses', businessDocId, 'mapPins', pinId), {
      pinId,
      businessId: businessDocId,
      ownerUid: uid,
      title: clampString(input.title, 100, 'Saved Partner Pin'),
      pinType: input.pinType,
      cityLabel: clampString(input.cityLabel, 120, business.location || 'Custom Pin'),
      lat,
      lng,
      note: clampString(input.note, 240, ''),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function deleteBusinessMapPin(
  firebaseUser: User,
  sqlBusinessId: number,
  pinId: string
): Promise<void> {
  if (!firebaseUser.uid || !firebaseUser.emailVerified) return;
  const businessDocId = sanitizeId(`biz_${sqlBusinessId}`, 64);
  const safePinId = sanitizeId(pinId, 64);
  const docPath = `businesses/${businessDocId}/mapPins/${safePinId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessDocId, 'mapPins', safePinId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
