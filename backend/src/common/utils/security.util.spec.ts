import { ConfigService } from '@nestjs/config';
import { assertProductionSecrets, buildCorsOriginMatcher, parseCorsOrigins } from './security.util';

describe('security.util', () => {
  describe('parseCorsOrigins & buildCorsOriginMatcher', () => {
    it('should return wildcard when CORS_ORIGIN is empty or *', () => {
      expect(parseCorsOrigins(undefined)).toBe('*');
      expect(parseCorsOrigins('')).toBe('*');
      expect(parseCorsOrigins('*')).toBe('*');
    });

    it('should parse comma-separated origins and strip trailing slashes', () => {
      expect(parseCorsOrigins('http://localhost:5173/, https://tournow.vercel.app/')).toEqual([
        'http://localhost:5173',
        'https://tournow.vercel.app',
      ]);
    });

    it('should allow listed origins and reject unlisted origins', () => {
      const matcher = buildCorsOriginMatcher('http://localhost:5173,https://tournow.vercel.app');
      const allowCb = jest.fn();
      matcher('https://tournow.vercel.app', allowCb);
      expect(allowCb).toHaveBeenCalledWith(null, true);

      const denyCb = jest.fn();
      matcher('https://evil.example.com', denyCb);
      expect(denyCb.mock.calls[0][0]).toBeInstanceOf(Error);
      expect(denyCb.mock.calls[0][1]).toBe(false);
    });
  });

  describe('assertProductionSecrets', () => {
    it('should allow default secrets outside production', () => {
      const cfg = {
        get: jest.fn((key: string, def?: string) => {
          if (key === 'NODE_ENV') return 'development';
          return def ?? 'change_me_access_secret_key';
        }),
      } as unknown as ConfigService;
      expect(() => assertProductionSecrets(cfg)).not.toThrow();
    });

    it('should throw in production when any secret starts with change_me', () => {
      const cfg = {
        get: jest.fn((key: string) => {
          if (key === 'NODE_ENV') return 'production';
          if (key === 'JWT_ACCESS_SECRET') return 'change_me_access_secret_key';
          if (key === 'JWT_REFRESH_SECRET') return 'strong_refresh_secret_123456';
          if (key === 'PAYMENT_WEBHOOK_SECRET') return 'strong_webhook_secret_123456';
          return undefined;
        }),
      } as unknown as ConfigService;
      expect(() => assertProductionSecrets(cfg)).toThrow(/JWT_ACCESS_SECRET/);
    });

    it('should pass in production when all secrets are strong custom values', () => {
      const cfg = {
        get: jest.fn((key: string) => {
          if (key === 'NODE_ENV') return 'production';
          return 'strong_random_secret_value_2026';
        }),
      } as unknown as ConfigService;
      expect(() => assertProductionSecrets(cfg)).not.toThrow();
    });
  });
});
