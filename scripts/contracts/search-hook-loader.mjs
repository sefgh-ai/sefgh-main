// Runs the real search hook without a browser: React's hooks and the page's
// side effects are replaced by globalThis.__search (search-hook.test.mjs).
const stubs = {
  react: ['useState', 'useRef', 'useEffect', 'useCallback'].map((name) => `export const ${name} = (...a) => globalThis.__search.hooks.${name}(...a);`).join('\n'),
  'next/navigation': `export const useSearchParams = () => new URLSearchParams(globalThis.__search.url);`,
  sonner: `export const toast = { success: (t) => globalThis.__search.toasts.push(t), error: (t) => globalThis.__search.toasts.push('! ' + t) };`,
  '@/lib/activity-logger': `export const ActivityLogger = { search() {} };`,
  '@/lib/error-tracking': `export const logError = () => {};`,
  '@/lib/supabase/search-history': `export const saveSearchHistory = (...a) => globalThis.__search.history.push(a);`,
};

export async function resolve(specifier, context, nextResolve) {
  if (specifier in stubs) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
  return nextResolve(specifier, context);
}
