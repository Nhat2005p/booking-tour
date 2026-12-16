import { ConfigService } from '@nestjs/config';

export function parseCorsOrigins(raw?: string): string[] | '*' {
  if (!raw || !raw.trim() || raw.trim() === '*') {
    return '*';
  }
  const list = raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length > 0 ? list : '*';
}

export function buildCorsOriginMatcher(raw?: string) {
  const allowed = parseCorsOrigins(raw);
  return (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin || allowed === '*') {
      callback(null, true);
      return;
    }
    const normalized = origin.trim().replace(/\/+$/, '');
    if (allowed.includes(normalized)) {
      callback(null, true);
      return;
    }
    callback(new Error(`Origin ${origin} is not allowed by CORS_ORIGIN`), false);
  };
}

const REQUIRED_PROD_SECRETS = [
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'PAYMENT_WEBHOOK_SECRET',
] as const;

export function assertProductionSecrets(configService: ConfigService): void {
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  if (nodeEnv !== 'production') {
    return;
  }

  const invalidKeys: string[] = [];
  for (const key of REQUIRED_PROD_SECRETS) {
    const val = (configService.get<string>(key) || '').trim();
    if (!val || val.toLowerCase().startsWith('change_me')) {
      invalidKeys.push(key);
    }
  }

  if (invalidKeys.length > 0) {
    throw new Error(
      `[SECURITY] Refusing to start in production with missing or default secrets: ${invalidKeys.join(', ')}`,
    );
  }
}
