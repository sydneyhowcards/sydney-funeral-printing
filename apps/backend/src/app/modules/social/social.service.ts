import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'crypto';
import { model, Schema } from 'mongoose';
import fs from 'fs';
import path from 'path';
import type { Express } from 'express';
import ApiError from '../../../errors/ApiError';
import { MediaService } from '../media/media.service';

export type SocialProvider = 'facebook' | 'instagram' | 'google';
type Photo = { id: string; url: string; thumbnail: string; caption: string };
type GraphMedia = {
  id: string;
  name?: string;
  caption?: string;
  picture?: string;
  images?: { source: string; width: number }[];
  media_type?: string;
  media_url?: string;
  children?: { data: GraphMedia[] };
};
const sessionSchema = new Schema({
  userId: { type: String, required: true, index: true },
  provider: { type: String, required: true },
  stateHash: { type: String, required: true, unique: true, select: false },
  status: {
    type: String,
    enum: ['authorizing', 'exchanging', 'connected'],
    required: true,
  },
  token: { type: String, select: false },
  refreshToken: { type: String, select: false },
  tokenExpiresAt: Date,
  accountId: String,
  photos: { type: Schema.Types.Mixed, default: [] },
  expiresAt: { type: Date, required: true, expires: 0 },
});
export const SocialSession = model('SocialSession', sessionSchema);
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const MAX_SOCIAL_PHOTO_BYTES = 10 * 1024 * 1024;
const GOOGLE_SESSION_TTL_MS = 24 * 60 * 60000;
const META_SESSION_TTL_MS = 30 * 60000;
const TOKEN_REFRESH_BUFFER_MS = 60000;

function googleTokenExpiry(expiresIn?: number) {
  const seconds =
    typeof expiresIn === 'number' && Number.isFinite(expiresIn)
      ? expiresIn
      : 3600;
  return new Date(Date.now() + Math.max(60, seconds - 60) * 1000);
}
const APPROVED_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const socialConfiguration = (provider: SocialProvider) => {
  const prefix = provider === 'google' ? 'GOOGLE' : provider.toUpperCase();
  const frontend = (
    process.env.SOCIAL_FRONTEND_ORIGIN ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV !== 'production' ? 'http://localhost:5000' : '')
  )
    .trim()
    .replace(/\/+$/, '');
  const callbackBase = (process.env.SOCIAL_CALLBACK_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const version = process.env.META_GRAPH_API_VERSION || '';
  const clientId =
    process.env[`${prefix}_CLIENT_ID`] || process.env[`${prefix}_APP_ID`] || '';
  const clientSecret =
    process.env[`${prefix}_CLIENT_SECRET`] ||
    process.env[`${prefix}_APP_SECRET`] ||
    '';
  const pickerApiKey =
    provider === 'google'
      ? (process.env.GOOGLE_PICKER_API_KEY || '').trim()
      : '';
  const googleAppId =
    provider === 'google'
      ? (process.env.GOOGLE_APP_ID || clientId.match(/^([0-9]+)-/)?.[1] || '').trim()
      : '';
  const key = Buffer.from(
    process.env.SOCIAL_TOKEN_ENCRYPTION_KEY || '',
    'base64',
  );
  let validUrls = false;
  try {
    const origin = new URL(frontend);
    const callback = new URL(callbackBase);
    validUrls =
      origin.origin === frontend &&
      !origin.username &&
      !origin.password &&
      !callback.username &&
      !callback.password &&
      !callback.search &&
      !callback.hash &&
      [origin, callback].every(
        url =>
          url.protocol === 'https:' ||
          (process.env.NODE_ENV !== 'production' &&
            url.protocol === 'http:' &&
            ['localhost', '127.0.0.1'].includes(url.hostname)),
      );
  } catch {
    /* Missing configuration disables the provider. */
  }
  const isMeta = provider === 'facebook' || provider === 'instagram';
  return {
    frontend,
    redirectUri: `${callbackBase.replace(/\/$/, '')}/social/${provider}/callback`,
    version,
    clientId,
    clientSecret,
    pickerApiKey,
    googleAppId,
    key,
    enabled: Boolean(
      validUrls &&
      (!isMeta || /^v[0-9]+\.[0-9]+$/.test(version)) &&
      clientId &&
      clientSecret &&
      key.length === 32 &&
      (provider !== 'google' || (pickerApiKey && googleAppId)),
    ),
  };
};
export function encryptSocialToken(token: string, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    'base64',
  );
}
export function decryptSocialToken(value: string, key: Buffer) {
  try {
    const data = Buffer.from(value, 'base64');
    const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
    cipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([
      cipher.update(data.subarray(28)),
      cipher.final(),
    ]).toString('utf8');
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      401,
      'Social connection expired. Reconnect your account.',
    );
  }
}
function configured(provider: SocialProvider) {
  const configuration = socialConfiguration(provider);
  if (!configuration.enabled)
    throw new ApiError(
      503,
      `${
        provider === 'google'
          ? 'Google Drive'
          : provider === 'facebook'
            ? 'Facebook'
            : 'Instagram'
      } photo import is not configured yet`,
    );
  return configuration;
}
async function graphJson<T>(
  url: URL,
  init?: Parameters<typeof fetch>[1],
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new ApiError(
      502,
      'Social account access was declined or expired. Reconnect and allow photo access.',
    );
  return response.json() as Promise<T>;
}
const graphRoot = (provider: SocialProvider) =>
  provider === 'facebook'
    ? 'https://graph.facebook.com'
    : 'https://graph.instagram.com';
const ownedSession = async (
  provider: SocialProvider,
  userId: string,
  connectionId: string,
) => {
  const session = await SocialSession.findOne({
    _id: connectionId,
    provider,
    userId,
    status: 'connected',
    expiresAt: { $gt: new Date() },
  }).select('+token +refreshToken');
  if (!session?.token)
    throw new ApiError(
      401,
      'Social connection expired. Reconnect your account.',
    );
  return session;
};
async function googleAccessToken(
  session: {
    _id: unknown;
    token?: string | null;
    refreshToken?: string | null;
    tokenExpiresAt?: Date | null;
    save: () => Promise<unknown>;
  },
  configuration: ReturnType<typeof socialConfiguration>,
) {
  if (
    !session.refreshToken ||
    !session.tokenExpiresAt ||
    session.tokenExpiresAt.getTime() > Date.now() + TOKEN_REFRESH_BUFFER_MS
  ) {
    return decryptSocialToken(session.token!, configuration.key);
  }
  const refreshToken = decryptSocialToken(
    session.refreshToken,
    configuration.key,
  );
  const params = new URLSearchParams({
    client_id: configuration.clientId,
    client_secret: configuration.clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  const response = await fetch(new URL('https://oauth2.googleapis.com/token'), {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    await SocialSession.deleteOne({ _id: session._id });
    throw new ApiError(
      401,
      'Social connection expired. Reconnect your account.',
    );
  }
  const refreshed = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
  };
  if (!refreshed.access_token) {
    await SocialSession.deleteOne({ _id: session._id });
    throw new ApiError(
      401,
      'Social connection expired. Reconnect your account.',
    );
  }
  session.token = encryptSocialToken(refreshed.access_token, configuration.key);
  session.tokenExpiresAt = googleTokenExpiry(refreshed.expires_in);
  if (refreshed.refresh_token) {
    session.refreshToken = encryptSocialToken(
      refreshed.refresh_token,
      configuration.key,
    );
  }
  await session.save();
  return refreshed.access_token;
}
export const SocialService = {
  connect: async (provider: SocialProvider, userId: string) => {
    const configuration = configured(provider);
    const state = randomBytes(32).toString('hex');
    const connection = await SocialSession.create({
      provider,
      userId,
      stateHash: hash(state),
      status: 'authorizing',
      expiresAt: new Date(Date.now() + 10 * 60000),
    });
    if (provider === 'google') {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({
        client_id: configuration.clientId,
        redirect_uri: configuration.redirectUri,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/drive.file openid profile',
        access_type: 'offline',
        prompt: 'select_account consent',
        state,
      }).toString();
      return { url: url.toString(), connectionId: String(connection._id) };
    }
    const url = new URL(
      provider === 'facebook'
        ? `https://www.facebook.com/${configuration.version}/dialog/oauth`
        : 'https://www.instagram.com/oauth/authorize',
    );
    url.search = new URLSearchParams({
      client_id: configuration.clientId,
      redirect_uri: configuration.redirectUri,
      response_type: 'code',
      state,
      scope:
        provider === 'facebook' ? 'user_photos' : 'instagram_business_basic',
      ...(provider === 'facebook'
        ? { auth_type: 'rerequest' }
        : { enable_fb_login: '0' }),
    }).toString();
    return { url: url.toString(), connectionId: String(connection._id) };
  },
  callback: async (provider: SocialProvider, state: string, code: string) => {
    const configuration = configured(provider);
    const session = await SocialSession.findOneAndUpdate(
      {
        provider,
        stateHash: hash(state),
        status: 'authorizing',
        expiresAt: { $gt: new Date() },
      },
      { $set: { status: 'exchanging' } },
      { new: true },
    );
    if (!session)
      throw new ApiError(400, 'Connection request expired or already used');
    try {
      let accessToken: string, accountId: string;
      let googleRefreshToken: string | undefined;
      let googleTokenExpiresAt: Date | undefined;
      if (provider === 'google') {
        const params = new URLSearchParams({
          client_id: configuration.clientId,
          client_secret: configuration.clientSecret,
          redirect_uri: configuration.redirectUri,
          code,
          grant_type: 'authorization_code',
        });
        const tokenResponse = await graphJson<{
          access_token: string;
          expires_in?: number;
          refresh_token?: string;
        }>(new URL('https://oauth2.googleapis.com/token'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        accessToken = tokenResponse.access_token;
        googleRefreshToken = tokenResponse.refresh_token;
        googleTokenExpiresAt = googleTokenExpiry(tokenResponse.expires_in);
        const identity = await graphJson<{
          sub?: string;
          id?: string;
        }>(new URL('https://www.googleapis.com/oauth2/v3/userinfo'), {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        accountId = String(
          identity.sub || identity.id || randomBytes(8).toString('hex'),
        );
      } else {
        const params = new URLSearchParams({
          client_id: configuration.clientId,
          client_secret: configuration.clientSecret,
          redirect_uri: configuration.redirectUri,
          code,
        });
        if (provider === 'instagram') {
          params.set('grant_type', 'authorization_code');
          const result = await graphJson<{
            access_token?: string;
            user_id?: string | number;
            data?: { access_token: string; user_id: string | number }[];
          }>(new URL('https://api.instagram.com/oauth/access_token'), {
            method: 'POST',
            body: params,
          });
          const token = result.data?.[0] || result;
          accessToken = token.access_token || '';
          accountId = String(token.user_id || '');
        } else {
          const url = new URL(
            `${graphRoot(provider)}/${configuration.version}/oauth/access_token`,
          );
          url.search = params.toString();
          const result = await graphJson<{ access_token: string }>(url);
          accessToken = result.access_token;
          const identity = await graphJson<{ id: string }>(
            new URL(
              `${graphRoot(provider)}/${configuration.version}/me?fields=id`,
            ),
            { headers: { Authorization: `Bearer ${accessToken}` } },
          );
          accountId = identity.id;
        }
      }
      if (!accessToken || !accountId)
        throw new ApiError(502, 'Social account could not be connected');
      session.token = encryptSocialToken(accessToken, configuration.key);
      session.refreshToken = googleRefreshToken
        ? encryptSocialToken(googleRefreshToken, configuration.key)
        : undefined;
      session.tokenExpiresAt = googleTokenExpiresAt;
      session.accountId = accountId;
      session.status = 'connected';
      session.expiresAt =
        provider === 'google'
          ? googleRefreshToken
            ? new Date(Date.now() + GOOGLE_SESSION_TTL_MS)
            : googleTokenExpiresAt!
          : new Date(Date.now() + META_SESSION_TTL_MS);
      await session.save();
    } catch (error) {
      await SocialSession.deleteOne({ _id: session._id });
      throw error;
    }
    try {
      await SocialSession.deleteMany({
        _id: { $ne: session._id },
        provider: session.provider,
        userId: session.userId,
        status: 'connected',
      });
    } catch {
      /* Non-fatal cleanup of superseded sessions. */
    }
    return String(session._id);
  },
  activeConnection: async (provider: SocialProvider, userId: string) => {
    if (!socialConfiguration(provider).enabled) {
      return { connected: false as const };
    }
    const session = await SocialSession.findOne({
      provider,
      userId,
      status: 'connected',
      expiresAt: { $gt: new Date() },
    })
      .sort({ expiresAt: -1 })
      .select('expiresAt');
    if (!session) return { connected: false as const };
    return {
      connected: true as const,
      connectionId: String(session._id),
      expiresAt: session.expiresAt,
    };
  },
  disconnect: async (provider: SocialProvider, userId: string) => {
    await SocialSession.deleteMany({ provider, userId });
  },
  pickerSession: async (userId: string, connectionId: string) => {
    const configuration = configured('google');
    const session = await ownedSession('google', userId, connectionId);
    const oauthToken = await googleAccessToken(session, configuration);
    return {
      oauthToken,
      developerKey: configuration.pickerApiKey,
      appId: configuration.googleAppId,
    };
  },
  photos: async (
    provider: SocialProvider,
    userId: string,
    connectionId: string,
    after?: string,
  ) => {
    const configuration = configured(provider);
    const session = await ownedSession(provider, userId, connectionId);
    const token = decryptSocialToken(session.token!, configuration.key);

    if (provider === 'google') {
      throw new ApiError(400, 'Use Google Picker to select Drive photos');
    }

    const url = new URL(
      `${graphRoot(provider)}/${configuration.version}/${session.accountId}/${provider === 'facebook' ? 'photos' : 'media'}`,
    );
    url.searchParams.set(
      'fields',
      provider === 'facebook'
        ? 'id,name,images,picture'
        : 'id,caption,media_type,media_url,children{id,media_type,media_url}',
    );
    url.searchParams.set('limit', '25');
    if (provider === 'facebook') url.searchParams.set('type', 'uploaded');
    if (after) url.searchParams.set('after', after);
    url.searchParams.set(
      'appsecret_proof',
      createHmac('sha256', configuration.clientSecret)
        .update(token)
        .digest('hex'),
    );
    let response: {
      data: GraphMedia[];
      paging?: { next?: string; cursors?: { after?: string } };
    };
    try {
      response = await graphJson<{
        data: GraphMedia[];
        paging?: { next?: string; cursors?: { after?: string } };
      }>(url, { headers: { Authorization: `Bearer ${token}` } });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 502) {
        await SocialSession.deleteOne({ _id: session._id }).catch(() => undefined);
      }
      throw error;
    }
    const photos: Photo[] = [];
    for (const item of response.data || []) {
      if (provider === 'facebook') {
        const source = [...(item.images || [])].sort(
          (a, b) => b.width - a.width,
        )[0]?.source;
        if (source)
          photos.push({
            id: item.id,
            url: source,
            thumbnail: item.picture || source,
            caption: item.name || 'Facebook photo',
          });
      } else {
        for (const image of item.media_type === 'CAROUSEL_ALBUM'
          ? item.children?.data || []
          : [item]) {
          if (image.media_type === 'IMAGE' && image.media_url)
            photos.push({
              id: image.id,
              url: image.media_url,
              thumbnail: image.media_url,
              caption: item.caption || 'Instagram photo',
            });
        }
      }
    }
    const cache = new Map<string, Photo>(
      ((session.photos as Photo[]) || []).map(photo => [photo.id, photo]),
    );
    photos.forEach(photo => cache.set(photo.id, photo));
    session.photos = [...cache.values()].slice(-500);
    await session.save();
    return {
      photos: photos.map(({ id, thumbnail, caption }) => ({
        id,
        thumbnail,
        caption,
      })),
      after: response.paging?.next ? response.paging.cursors?.after : undefined,
    };
  },
  importPhoto: async (
    provider: SocialProvider,
    userId: string,
    role: string,
    connectionId: string,
    photoId: string,
    templateId: string | undefined,
    host: string,
  ) => {
    const configuration = socialConfiguration(provider);
    const session = await ownedSession(provider, userId, connectionId);
    let sourceUrl: string;
    let token: string | undefined;

    if (provider === 'google') {
      if (configuration.key.length !== 32)
        throw new ApiError(503, 'Google Drive photo import is not configured yet');
      token = await googleAccessToken(session, configuration);
      const encodedId = encodeURIComponent(photoId);
      const metadataUrl = new URL(
        `https://www.googleapis.com/drive/v3/files/${encodedId}`,
      );
      metadataUrl.searchParams.set('fields', 'id,name,mimeType,size');
      metadataUrl.searchParams.set('supportsAllDrives', 'true');
      const metadata = await graphJson<{
        id: string;
        name?: string;
        mimeType?: string;
        size?: string;
      }>(metadataUrl, { headers: { Authorization: `Bearer ${token}` } });
      if (
        !metadata.mimeType ||
        !APPROVED_IMAGE_EXTENSIONS[metadata.mimeType]
      ) {
        throw new ApiError(
          400,
          'Select a JPEG, PNG, WebP, or GIF image from Google Drive',
        );
      }
      if (metadata.size && Number(metadata.size) > MAX_SOCIAL_PHOTO_BYTES) {
        throw new ApiError(413, 'Photo exceeds the 10 MB limit');
      }
      sourceUrl = `https://www.googleapis.com/drive/v3/files/${encodedId}?alt=media&supportsAllDrives=true`;
    } else {
      const photo = (session.photos as Photo[]).find(
        item => item.id === photoId,
      );
      if (!photo)
        throw new ApiError(404, 'Select a photo from your connected account');
      sourceUrl = photo.url;
    }

    const buffer = await downloadSocialPhoto(sourceUrl, token);
    const fileName = `${randomBytes(16).toString('hex')}.${buffer.extension}`;
    const directory = path.join(process.cwd(), 'uploads');
    await fs.promises.mkdir(directory, { recursive: true });
    const filePath = path.join(directory, fileName);
    await fs.promises.writeFile(filePath, buffer.data);
    try {
      return await MediaService.uploadMedia(
        {
          filename: fileName,
          originalname: `${provider}-${photoId}.${buffer.extension}`,
          mimetype: buffer.mime,
          size: buffer.data.length,
          path: filePath,
        } as Express.Multer.File,
        host,
        templateId,
        userId,
        role,
      );
    } catch (error) {
      await fs.promises.unlink(filePath).catch(() => undefined);
      throw error;
    }
  },
};

export const isMetaImageUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === '443') &&
      ['fbcdn.net', 'cdninstagram.com', 'fbsbx.com'].some(host =>
        url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
};

export const isGoogleImageUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === '443') &&
      ['googleapis.com', 'googleusercontent.com', 'drive.google.com'].some(
        host => url.hostname === host || url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
};

export const isApprovedImageUrl = (value: string) =>
  isMetaImageUrl(value) || isGoogleImageUrl(value);

async function downloadSocialPhoto(
  source: string,
  authToken?: string,
): Promise<{ data: Buffer; mime: string; extension: string }> {
  let url = source;
  for (let redirects = 0; redirects < 4; redirects++) {
    if (!isApprovedImageUrl(url))
      throw new ApiError(
        400,
        'Photo source is not an approved social image host',
      );
    const headers: Record<string, string> = {};
    if (authToken) {
      try {
        const parsedHost = new URL(url).hostname.toLowerCase();
        if (
          parsedHost === 'googleapis.com' ||
          parsedHost.endsWith('.googleapis.com')
        ) {
          headers['Authorization'] = `Bearer ${authToken}`;
        }
      } catch {
        /* Ignore URL parsing errors; isApprovedImageUrl already validated it. */
      }
    }
    const response = await fetch(url, {
      redirect: 'manual',
      headers,
      signal: AbortSignal.timeout(20000),
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) {
        throw new ApiError(502, 'Social photo could not be downloaded');
      }
      url = new URL(location, url).toString();
      continue;
    }
    const mime =
      response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ||
      '';
    if (!response.ok || !APPROVED_IMAGE_EXTENSIONS[mime] || !response.body)
      throw new ApiError(502, 'Social photo could not be downloaded');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (
      let chunk = await reader.read();
      !chunk.done;
      chunk = await reader.read()
    ) {
      size += chunk.value.byteLength;
      if (size > MAX_SOCIAL_PHOTO_BYTES) {
        await reader.cancel();
        throw new ApiError(413, 'Photo exceeds the 10 MB limit');
      }
      chunks.push(chunk.value);
    }
    return {
      data: Buffer.concat(chunks),
      mime,
      extension: APPROVED_IMAGE_EXTENSIONS[mime],
    };
  }
  throw new ApiError(502, 'Social image redirected too many times');
}
