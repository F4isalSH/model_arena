// Loads .env (if present) into process.env, then exposes typed config.
try {
  process.loadEnvFile()
} catch {
  // No .env file — fall back to the real environment.
}

export const env = {
  port: Number(process.env.PORT ?? 8787),
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? '',
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
}
