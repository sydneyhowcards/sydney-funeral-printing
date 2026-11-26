import { Router } from 'express';
import { z } from 'zod';
import { randomBytes } from 'crypto';
import { ROLE_GROUPS } from '@sfp/shared-types';
import auth from '../../middlewares/auth';
import { authRateLimit } from '../../middlewares/authRateLimit';
import catchAsync from '../../../shared/catchAsync';
import {
  SocialProvider,
  SocialService,
  SocialSession,
  socialConfiguration,
} from './social.service';
const providerSchema = z.enum(['facebook', 'instagram', 'google']);
const id = z.string().regex(/^[a-f0-9]{24}$/);
export const SocialRoutes = Router();
SocialRoutes.get('/providers', (_req, res) =>
  res.json({
    success: true,
    data: {
      facebook: socialConfiguration('facebook').enabled,
      instagram: socialConfiguration('instagram').enabled,
      google: socialConfiguration('google').enabled,
      instagramProfessionalOnly: true,
    },
  }),
);
SocialRoutes.get(
  '/:provider/callback',
  catchAsync(async (req, res) => {
    const provider = providerSchema.parse(req.params.provider);
    const nonce = randomBytes(16).toString('hex');
    let connectionId: string | undefined;
    try {
      const query = z
        .object({
          state: z.string().regex(/^[a-f0-9]{64}$/),
          code: z.string().min(1).max(4000),
        })
        .parse(req.query);
      connectionId = await SocialService.callback(
        provider,
        query.state,
        query.code,
      );
    } catch {
      /* Never echo OAuth codes, tokens or provider responses into HTML. */
    }
    const payload = JSON.stringify({
      type: 'sfp-social-connected',
      provider,
      connectionId,
      success: Boolean(connectionId),
    }).replace(/</g, '\\u003c');
    const origin = JSON.stringify(
      socialConfiguration(provider).frontend,
    ).replace(/</g, '\\u003c');
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'none'; frame-ancestors 'none'; base-uri 'none'`,
    });
    res
      .type('html')
      .send(
        `<!doctype html><html><head><title>Photo connection</title></head><body><p>${connectionId ? 'Account connected. You can close this window.' : 'Account could not be connected. Close this window and try again.'}</p><script nonce="${nonce}">if(window.opener){window.opener.postMessage(${payload},${origin});window.close();}</script></body></html>`,
      );
  }),
);
SocialRoutes.use(auth(...ROLE_GROUPS.accounts));
SocialRoutes.post('/:provider/connect', authRateLimit);
SocialRoutes.post('/:provider/import', authRateLimit);
SocialRoutes.get(
  '/google/picker',
  catchAsync(async (req, res) => {
    const query = z.object({ connectionId: id }).parse(req.query);
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: await SocialService.pickerSession(req.user.id, query.connectionId),
    });
  }),
);
SocialRoutes.post(
  '/:provider/connect',
  catchAsync(async (req, res) => {
    const provider = providerSchema.parse(req.params.provider);
    res.json({
      success: true,
      data: await SocialService.connect(provider, req.user.id),
    });
  }),
);
SocialRoutes.get(
  '/:provider/photos',
  catchAsync(async (req, res) => {
    const provider = providerSchema.parse(req.params.provider);
    const query = z
      .object({ connectionId: id, after: z.string().max(2000).optional() })
      .parse(req.query);
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: await SocialService.photos(
        provider,
        req.user.id,
        query.connectionId,
        query.after,
      ),
    });
  }),
);
SocialRoutes.post(
  '/:provider/import',
  catchAsync(async (req, res) => {
    const provider = providerSchema.parse(req.params.provider);
    const input = z
      .object({
        connectionId: id,
        photoId: z.string().regex(/^[a-zA-Z0-9_-]+$/).max(250),
        templateId: z.string().max(150).optional(),
      })
      .parse(req.body);
    const media = await SocialService.importPhoto(
      provider,
      req.user.id,
      req.user.role,
      input.connectionId,
      input.photoId,
      input.templateId,
      `${req.protocol}://${req.get('host')}`,
    );
    res.json({ success: true, data: media });
  }),
);
SocialRoutes.get(
  '/:provider/connection',
  catchAsync(async (req, res) => {
    const provider = providerSchema.parse(req.params.provider);
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: await SocialService.activeConnection(provider, req.user.id),
    });
  }),
);
SocialRoutes.get(
  '/:provider/connections/:id',
  catchAsync(async (req, res) => {
    const provider = providerSchema.parse(req.params.provider);
    const session = await SocialSession.findOne({
      _id: id.parse(req.params.id),
      provider,
      userId: req.user.id,
      expiresAt: { $gt: new Date() },
    }).select('status');
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: { connected: session?.status === 'connected', expired: !session },
    });
  }),
);
SocialRoutes.delete(
  '/:provider/connections/:id',
  catchAsync(async (req, res) => {
    const provider: SocialProvider = providerSchema.parse(req.params.provider);
    id.parse(req.params.id);
    await SocialService.disconnect(provider, req.user.id);
    res.json({ success: true });
  }),
);
