// Hash SHA-256 exato da senha inicial padrão "maves3d"
const DEFAULT_PASSWORD_HASH =
  'db5d2ef3f453bd6575c3c7a20309b1062e564f143d39c42ef66156e00eb4496b';

const KEY_PASSWORD_HASH = 'maves_senha_hash';
const KEY_AUTH_SESSION = 'maves_auth_ativo';
const KEY_AUTH_REMEMBER = 'maves_auth_lembrar';

export async function hashPassword(str: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const msgBuffer = new TextEncoder().encode(str);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback para ambientes sem crypto.subtle
  }
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return 'fb_' + hash;
}

export function isUserAuthenticated(): boolean {
  try {
    const sessionOk = sessionStorage.getItem(KEY_AUTH_SESSION) === 'true';
    const localOk = localStorage.getItem(KEY_AUTH_REMEMBER) === 'true';
    return sessionOk || localOk;
  } catch {
    return false;
  }
}

export async function verifyPassword(password: string): Promise<boolean> {
  if (!password) return false;
  const typedHash = await hashPassword(password);
  const savedHash = localStorage.getItem(KEY_PASSWORD_HASH) || DEFAULT_PASSWORD_HASH;
  return typedHash === savedHash || (savedHash === DEFAULT_PASSWORD_HASH && password === 'maves3d');
}

export async function unlockSystem(password: string, rememberBrowser: boolean): Promise<boolean> {
  const valid = await verifyPassword(password);
  if (!valid) return false;
  try {
    sessionStorage.setItem(KEY_AUTH_SESSION, 'true');
    if (rememberBrowser) {
      localStorage.setItem(KEY_AUTH_REMEMBER, 'true');
    } else {
      localStorage.removeItem(KEY_AUTH_REMEMBER);
    }
  } catch {
    // Ignore storage quota errors
  }
  return true;
}

export function lockSystem(): void {
  try {
    sessionStorage.removeItem(KEY_AUTH_SESSION);
    localStorage.removeItem(KEY_AUTH_REMEMBER);
  } catch {
    // Ignore
  }
}

export async function updateSystemPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const validCurrent = await verifyPassword(currentPassword);
  if (!validCurrent) {
    return { ok: false, error: 'Senha atual incorreta.' };
  }
  const trimmed = newPassword.trim();
  if (trimmed.length < 4) {
    return { ok: false, error: 'A nova senha deve ter pelo menos 4 caracteres.' };
  }
  const newHash = await hashPassword(trimmed);
  localStorage.setItem(KEY_PASSWORD_HASH, newHash);
  return { ok: true };
}
