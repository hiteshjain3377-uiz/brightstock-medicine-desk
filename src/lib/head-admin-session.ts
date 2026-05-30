export interface HeadAdminCreds {
  accessCode: string;
  password: string;
}

const HEAD_ADMIN_CREDS_KEY = "headAdminCreds";

const normalizeCreds = (value: unknown): HeadAdminCreds | null => {
  if (!value || typeof value !== "object") return null;
  const maybeCreds = value as Partial<HeadAdminCreds>;
  const accessCode = String(maybeCreds.accessCode || "").trim();
  const password = String(maybeCreds.password || "").trim();
  if (!accessCode || !password) return null;
  return { accessCode, password };
};

export const getHeadAdminCreds = (): HeadAdminCreds | null => {
  const stores = [sessionStorage, localStorage];
  for (const store of stores) {
    try {
      const raw = store.getItem(HEAD_ADMIN_CREDS_KEY);
      if (!raw) continue;
      const creds = normalizeCreds(JSON.parse(raw));
      if (creds) return creds;
    } catch {
      store.removeItem(HEAD_ADMIN_CREDS_KEY);
    }
  }
  return null;
};

export const saveHeadAdminCreds = (creds: HeadAdminCreds) => {
  const normalized = normalizeCreds(creds);
  if (!normalized) return;
  const credsJson = JSON.stringify(normalized);
  sessionStorage.setItem(HEAD_ADMIN_CREDS_KEY, credsJson);
  localStorage.setItem(HEAD_ADMIN_CREDS_KEY, credsJson);
};

export const clearHeadAdminCreds = () => {
  sessionStorage.removeItem(HEAD_ADMIN_CREDS_KEY);
  localStorage.removeItem(HEAD_ADMIN_CREDS_KEY);
};