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
  try {
    const raw =
      sessionStorage.getItem(HEAD_ADMIN_CREDS_KEY) ||
      localStorage.getItem(HEAD_ADMIN_CREDS_KEY);
    if (!raw) return null;
    return normalizeCreds(JSON.parse(raw));
  } catch {
    return null;
  }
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