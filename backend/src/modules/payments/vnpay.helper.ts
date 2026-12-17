import * as crypto from 'crypto';

export function formatVnpayDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  // VNPay requires GMT+7 (Asia/Ho_Chi_Minh) in yyyyMMddHHmmss format
  const utcMs = date.getTime() + 7 * 60 * 60 * 1000;
  const vnDate = new Date(utcMs);
  return (
    `${vnDate.getUTCFullYear()}` +
    `${pad(vnDate.getUTCMonth() + 1)}` +
    `${pad(vnDate.getUTCDate())}` +
    `${pad(vnDate.getUTCHours())}` +
    `${pad(vnDate.getUTCMinutes())}` +
    `${pad(vnDate.getUTCSeconds())}`
  );
}

export function sortAndEncodeVnpayParams(
  params: Record<string, string | number>,
): Record<string, string> {
  const sorted: Record<string, string> = {};
  const keys = Object.keys(params).sort();
  for (const key of keys) {
    const val = params[key];
    if (val === undefined || val === null || val === '') continue;
    sorted[encodeURIComponent(key)] = encodeURIComponent(String(val)).replace(/%20/g, '+');
  }
  return sorted;
}

export function buildVnpaySignData(sortedEncodedParams: Record<string, string>): string {
  return Object.keys(sortedEncodedParams)
    .map((key) => `${key}=${sortedEncodedParams[key]}`)
    .join('&');
}

export function signVnpayHmacSha512(signData: string, hashSecret: string): string {
  return crypto
    .createHmac('sha512', hashSecret)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');
}

export function buildVnpayPaymentUrl(
  vnpUrl: string,
  params: Record<string, string | number>,
  hashSecret: string,
): string {
  const sorted = sortAndEncodeVnpayParams(params);
  const signData = buildVnpaySignData(sorted);
  const secureHash = signVnpayHmacSha512(signData, hashSecret);
  return `${vnpUrl}?${signData}&vnp_SecureHash=${secureHash}`;
}

export function verifyVnpaySignature(
  query: Record<string, string | undefined>,
  hashSecret: string,
): boolean {
  const receivedHash = query.vnp_SecureHash;
  if (!receivedHash) return false;

  const filtered: Record<string, string> = {};
  for (const [key, val] of Object.entries(query)) {
    if (key === 'vnp_SecureHash' || key === 'vnp_SecureHashType') continue;
    if (val !== undefined && val !== '') {
      filtered[key] = val;
    }
  }

  const sorted = sortAndEncodeVnpayParams(filtered);
  const signData = buildVnpaySignData(sorted);
  const expectedHash = signVnpayHmacSha512(signData, hashSecret);
  return receivedHash.toLowerCase() === expectedHash.toLowerCase();
}
