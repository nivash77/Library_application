/**
 * App configuration from Vite environment variables (.env.local).
 * Values exposed to the browser must be prefixed with VITE_.
 *
 * The frontend reads ALL data from the Java backend API (MongoDB `library_db`
 * via api.ApiServer) — there is no static/demo data anymore.
 */
const viteEnv = import.meta.env;

export const config = {
  useApi: viteEnv.VITE_USE_API !== 'false',
  // Host port 18080 is used by default to avoid conflicts with other Windows services on 8080.
  // Docker compose maps host 18080 -> container 8080. Override with VITE_API_BASE_URL in .env.local.
  apiBaseUrl: viteEnv.VITE_API_BASE_URL ?? 'http://localhost:18080',

  // Library rules mirrored from the Java backend:
  borrowPeriodDays: 14, // BorrowingDAOImpl: due date = issued date + 14 days
  lateFeePerDay: 1, // BorrowingDAOImpl: ₹1 per late day
};
