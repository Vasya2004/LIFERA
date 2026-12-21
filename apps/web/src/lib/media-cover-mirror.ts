import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import https from 'node:https';

export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const MAX_REDIRECTS = 3;
export const COVER_TIMEOUT_MS = 10_000;

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export class CoverDownloadError extends Error {}

type ResolvedAddress = { address: string; family: 4 | 6 };

export type DownloadedCover = {
  bytes: Buffer;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
  extension: 'jpg' | 'png' | 'webp' | 'avif';
};

export function parseExternalCoverUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new CoverDownloadError('Адрес обложки некорректен.');
  }

  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new CoverDownloadError('Разрешены только безопасные HTTPS-ссылки на изображение.');
  }
  if (url.port && url.port !== '443') {
    throw new CoverDownloadError('Нестандартный порт в адресе обложки запрещён.');
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname) && isBlockedAddress(hostname)) {
    throw new CoverDownloadError('Локальные и приватные адреса запрещены.');
  }
  return url;
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    const [a, b] = address.split('.').map(Number);
    return a === 0
      || a === 10
      || a === 127
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && (b === 0 || b === 168))
      || (a === 198 && (b === 18 || b === 19))
      || a >= 224;
  }

  if (family === 6) {
    const normalized = address.toLowerCase();
    return normalized === '::'
      || normalized === '::1'
      || normalized.startsWith('fc')
      || normalized.startsWith('fd')
      || normalized.startsWith('fe8')
      || normalized.startsWith('fe9')
      || normalized.startsWith('fea')
      || normalized.startsWith('feb')
      || normalized.startsWith('ff')
      || normalized.startsWith('::ffff:127.')
      || normalized.startsWith('::ffff:10.')
      || normalized.startsWith('::ffff:192.168.')
      || normalized.startsWith('::ffff:169.254.');
  }

  return true;
}

export function imageExtension(contentType: string): DownloadedCover['extension'] | null {
  switch (contentType) {
    case 'image/jpeg': return 'jpg';
    case 'image/png': return 'png';
    case 'image/webp': return 'webp';
    case 'image/avif': return 'avif';
    default: return null;
  }
}

export function hasExpectedImageSignature(bytes: Buffer, contentType: string): boolean {
  if (contentType === 'image/jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (contentType === 'image/webp') {
    return bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (contentType === 'image/avif') {
    return bytes.length >= 16
      && bytes.subarray(4, 8).toString('ascii') === 'ftyp'
      && ['avif', 'avis'].includes(bytes.subarray(8, 12).toString('ascii'));
  }
  return false;
}

async function resolvePublicAddresses(hostname: string): Promise<ResolvedAddress[]> {
  const addresses = await lookup(hostname.replace(/^\[|\]$/g, ''), { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isBlockedAddress(address))) {
    throw new CoverDownloadError('Адрес обложки ведёт в закрытую сеть.');
  }
  return addresses.map(({ address, family }) => ({ address, family: family as 4 | 6 }));
}

async function request(url: URL, address: ResolvedAddress) {
  return new Promise<import('node:http').IncomingMessage>((resolve, reject) => {
    const request = https.request(url, {
      method: 'GET',
      headers: {
        Accept: 'image/avif,image/webp,image/png,image/jpeg',
        'User-Agent': 'LIFERA-Cover-Mirror/1.0',
      },
      lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
    }, resolve);
    request.setTimeout(COVER_TIMEOUT_MS, () => request.destroy(new CoverDownloadError('Истекло время загрузки обложки.')));
    request.on('error', (error) => reject(error instanceof CoverDownloadError ? error : new CoverDownloadError('Не удалось загрузить обложку.')));
    request.end();
  });
}

async function readResponse(response: import('node:http').IncomingMessage, contentType: string): Promise<Buffer> {
  const length = Number(response.headers['content-length']);
  if (Number.isFinite(length) && length > MAX_COVER_BYTES) {
    response.destroy();
    throw new CoverDownloadError('Размер обложки превышает 5 МБ.');
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of response) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_COVER_BYTES) {
      response.destroy();
      throw new CoverDownloadError('Размер обложки превышает 5 МБ.');
    }
    chunks.push(buffer);
  }
  const bytes = Buffer.concat(chunks);
  if (!hasExpectedImageSignature(bytes, contentType)) {
    throw new CoverDownloadError('Файл не соответствует заявленному формату изображения.');
  }
  return bytes;
}

export async function downloadExternalCover(sourceUrl: string): Promise<DownloadedCover> {
  let url = parseExternalCoverUrl(sourceUrl);

  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    const addresses = await resolvePublicAddresses(url.hostname);
    const response = await request(url, addresses[0]);

    if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400) {
      response.resume();
      const location = response.headers.location;
      if (!location || redirect === MAX_REDIRECTS) {
        throw new CoverDownloadError('Слишком много перенаправлений при загрузке обложки.');
      }
      url = parseExternalCoverUrl(new URL(location, url).toString());
      continue;
    }

    if (response.statusCode !== 200) {
      response.resume();
      throw new CoverDownloadError(`Источник обложки вернул ошибку ${response.statusCode ?? 'сети'}.`);
    }

    const contentType = response.headers['content-type']?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
    if (!IMAGE_MIME_TYPES.has(contentType)) {
      response.resume();
      throw new CoverDownloadError('Поддерживаются только JPEG, PNG, WebP и AVIF.');
    }

    const extension = imageExtension(contentType);
    if (!extension) throw new CoverDownloadError('Не удалось определить формат обложки.');
    const bytes = await readResponse(response, contentType);
    return { bytes, contentType: contentType as DownloadedCover['contentType'], extension };
  }

  throw new CoverDownloadError('Не удалось загрузить обложку.');
}
