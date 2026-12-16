import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { GoogleUserProfile } from '../types/directory';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Strictly in-memory token cache (never stored in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;
let isSigningIn = false;

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

function buildFirebaseProvider(promptSelectAccount: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  if (promptSelectAccount) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  return provider;
}

export function getInMemoryAccessToken(): string | null {
  if (!cachedAccessToken) return null;
  if (tokenExpiresAt > 0 && Date.now() > tokenExpiresAt - 30_000) {
    return null;
  }
  return cachedAccessToken;
}

export function clearInMemoryToken(): void {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
}

export function initFirebaseAuthObserver(
  onSignedIn: (profile: GoogleUserProfile, token: string) => void,
  onSignedOut: () => void,
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onSignedIn(
          {
            name: user.displayName || user.email || 'Pengguna Google',
            email: user.email || '',
            picture: user.photoURL || '',
            authMode: 'firebase',
          },
          cachedAccessToken,
        );
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        tokenExpiresAt = 0;
        onSignedOut();
      }
    } else {
      cachedAccessToken = null;
      tokenExpiresAt = 0;
      onSignedOut();
    }
  });
}

async function fetchGoogleUserInfo(accessToken: string): Promise<{
  name: string;
  email: string;
  picture: string;
}> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Gagal mengambil profil akun Google.');
  }
  const data = (await res.json()) as {
    name?: string;
    email?: string;
    picture?: string;
  };
  return {
    name: data.name || data.email || 'Pengguna Google',
    email: data.email || '',
    picture: data.picture || '',
  };
}

export function requestGisAccessToken(
  clientId: string,
  options: { prompt?: '' | 'consent' | 'select_account'; hint?: string } = {},
): Promise<{ accessToken: string; expiresIn: number }> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Identity Services belum termuat. Periksa koneksi internet Anda.'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Izin Google dibatalkan.'));
          return;
        }
        resolve({
          accessToken: resp.access_token,
          expiresIn: resp.expires_in ?? 3600,
        });
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Pop-up login Google diblokir atau dibatalkan.'));
      },
    });

    client.requestAccessToken({
      prompt: options.prompt ?? 'select_account',
      hint: options.hint,
    });
  });
}

export async function signInWithGoogleAccount(options: {
  customClientId?: string;
  selectAccount?: boolean;
} = {}): Promise<{ profile: GoogleUserProfile; accessToken: string }> {
  const trimmedCustomClientId = options.customClientId?.trim() || '';

  if (trimmedCustomClientId) {
    const { accessToken, expiresIn } = await requestGisAccessToken(trimmedCustomClientId, {
      prompt: options.selectAccount ? 'select_account' : 'consent',
    });
    cachedAccessToken = accessToken;
    tokenExpiresAt = Date.now() + expiresIn * 1000;
    const info = await fetchGoogleUserInfo(accessToken);
    return {
      profile: {
        name: info.name,
        email: info.email,
        picture: info.picture,
        authMode: 'gis',
      },
      accessToken,
    };
  }

  // Default: AI Studio Firebase Google Sign-In
  try {
    isSigningIn = true;
    const provider = buildFirebaseProvider(Boolean(options.selectAccount));
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google tidak diterima. Silakan coba lagi.');
    }
    cachedAccessToken = credential.accessToken;
    tokenExpiresAt = Date.now() + 3500 * 1000;

    return {
      profile: {
        name: result.user.displayName || result.user.email || 'Pengguna Google',
        email: result.user.email || '',
        picture: result.user.photoURL || '',
        authMode: 'firebase',
      },
      accessToken: cachedAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function trySilentRefreshAccessToken(
  profile: GoogleUserProfile,
  customClientId?: string,
): Promise<string | null> {
  const clientId = customClientId?.trim() || firebaseConfig.oAuthClientId || '';
  if (!clientId || !window.google?.accounts?.oauth2) {
    return null;
  }

  try {
    const { accessToken, expiresIn } = await requestGisAccessToken(clientId, {
      prompt: '',
      hint: profile.email || undefined,
    });
    cachedAccessToken = accessToken;
    tokenExpiresAt = Date.now() + expiresIn * 1000;
    return accessToken;
  } catch {
    return null;
  }
}

export async function signOutGoogleAccount(): Promise<void> {
  clearInMemoryToken();
  try {
    await signOut(auth);
  } catch {
    // ignore if GIS-only session
  }
}
