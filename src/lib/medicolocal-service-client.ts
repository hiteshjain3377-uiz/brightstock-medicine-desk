import { supabase as managedClient } from '../integrations/supabase/client';
import { medicolocalNamespaceEnabled, medicolocalService, medicolocalTable } from './medicolocal-namespace';

/** Leave auth on the managed client; route ONLY app-owned service names at cutover. */
export const supabase: typeof managedClient = new Proxy(managedClient, {
  get(target, prop) {
    if (prop === 'functions') {
      return new Proxy(target.functions, {
        get(functions, key) {
          if (key === 'invoke') return (name: string, options?: Record<string, unknown>) => {
            if (!medicolocalNamespaceEnabled()) return functions.invoke(name, options);
            // Managed email/auth preview hooks retain their platform-configured endpoint names.
            if (['preview-transactional-email', 'auth-email-hook'].includes(name)) return functions.invoke(name, options);
            const prefixed = medicolocalService(name);
            if (!prefixed) return Promise.resolve({ data: null, error: new Error('This online action is not available for MEDIco Local.') });
            const body = options?.body;
            const payload = body && typeof body === 'object' && !Array.isArray(body)
              ? { ...body as Record<string, unknown> } : body;
            if (payload && typeof payload === 'object' && 'table' in payload && typeof payload.table === 'string') payload.table = medicolocalTable(payload.table);
            return functions.invoke(prefixed, { ...options, body: payload });
          };
          const value = Reflect.get(functions, key);
          return typeof value === 'function' ? value.bind(functions) : value;
        },
      });
    }
    const value = Reflect.get(target, prop);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
