// Runs Home's real project hooks without a browser: React's hooks and the
// Supabase client are globalThis.__home's (home-projects.test.mjs).
const stubs = {
  react: ['useState', 'useRef', 'useEffect', 'useCallback', 'useMemo', 'useSyncExternalStore'].map((name) => `export const ${name} = (...a) => globalThis.__home.hooks.${name}(...a);`).join('\n'),
  '@/lib/supabase/client': `export const createClient = () => globalThis.__home.client;`,
  '@/lib/error-tracking': `export const logError = (name) => globalThis.__home.errors.push(name);`,
};

export async function resolve(specifier, context, nextResolve) {
  if (specifier in stubs) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
  return nextResolve(specifier, context);
}
