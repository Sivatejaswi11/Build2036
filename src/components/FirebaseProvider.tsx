import React, { createContext, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, User } from 'firebase/auth';
import { getAuthToken, setAuthToken } from '../lib/api.ts';
import { auth } from '../lib/firebase.ts';

interface FirebaseContextValue {
  firebaseUser: User | null;
  authReady: boolean;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  firebaseUser: null,
  authReady: false,
});

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          setAuthToken(token);
        } catch {
          // Offline or token refresh skipped
        }
      } else {
        const existing = getAuthToken();
        if (existing && !existing.startsWith('aabe.')) {
          setAuthToken(null);
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  return (
    <FirebaseContext.Provider value={{ firebaseUser, authReady }}>
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebaseAuth() {
  return useContext(FirebaseContext);
}
