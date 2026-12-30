// Settings from .env in the project folder. A variable already set in the shell wins.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnv() {
  try {
    process.loadEnvFile(path.join(ROOT, '.env'));
  } catch {
    // There is no .env yet.
  }
  return process.env;
}

// What the page needs to find co-op on this computer. The live site has its own.
export function localConfig(env) {
  const guests = !env.SUPABASE_URL;
  return {
    servers: [
      {
        id: '1',
        name: 'This computer',
        url: env.COOP_URL || `http://localhost:${env.COOP_PORT || 8101}`,
      },
    ],
    guests,
    ...(!guests && { supabaseUrl: env.SUPABASE_URL, supabaseKey: env.SUPABASE_KEY }),
  };
}
