import cors from 'cors';
import express, { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import config from './config';
import ApiError from './errors/ApiError';
import globalErrorHandler from './app/middlewares/globalErrorHandler';
import router from './routes';

const app = express();

/**
 * Behind Nginx, req.protocol is 'http' and req.ip is the proxy's address unless
 * Express is told to trust the X-Forwarded-* headers.
 *
 * This is not cosmetic. media.controller.ts builds
 * `${req.protocol}://${req.get('host')}` and media.service.ts PERSISTS that
 * absolute URL into MongoDB. Without this, every uploaded image is stored
 * forever as http://<domain>/uploads/... and gets blocked as mixed content on
 * the HTTPS site. Nginx must send X-Forwarded-Proto for this to work.
 */
app.set('trust proxy', 1);

/**
 * CORS allowlist.
 *
 * Previously both branches of this callback returned `callback(null, true)`,
 * so the carefully-built allowlist was dead code and — with credentials: true —
 * every origin on the internet was reflected back and allowed. Origins now come
 * from CORS_ORIGINS and rejection actually rejects.
 */
const configuredOrigins = new Set(config.cors_origins);

const isLocalDevOrigin = (origin: string): boolean =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

const isOriginAllowed = (origin: string | undefined, host?: string): boolean => {
  // No Origin header: curl, server-to-server, health probes and the Stripe
  // webhook. These are not browser cross-origin requests, so CORS does not
  // apply and blocking them would break the webhook.
  if (!origin) return true;

  if (configuredOrigins.has(origin)) return true;

  // Same-origin requests can never be a cross-origin risk. With single-domain
  // routing (site and /api on one host) this is the normal path, so it keeps
  // working even if CORS_ORIGINS is left empty.
  if (host) {
    try {
      if (new URL(origin).host === host) return true;
    } catch {
      return false;
    }
  }

  // Local dev serves the frontend on :5000 and the API on :5001.
  if (!config.is_production && isLocalDevOrigin(origin)) return true;

  return false;
};

const corsOptionsDelegate: Parameters<typeof cors>[0] = (
  req: any,
  callback: (err: Error | null, options?: cors.CorsOptions) => void
) => {
  const origin = req.headers.origin as string | undefined;

  if (!isOriginAllowed(origin, req.headers.host)) {
    callback(
      new ApiError(StatusCodes.FORBIDDEN, `Origin not allowed: ${origin}`)
    );
    return;
  }

  callback(null, {
    origin: origin ?? true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
      'x-refresh-token',
    ],
    optionsSuccessStatus: 200,
  });
};

app.use(cors(corsOptionsDelegate));
app.options('*', cors(corsOptionsDelegate));

//body parser
app.use(
  express.json({
    limit: '50mb',
    verify: (req: any, _res, buf) => {
      // Stripe signature verification in order.controller.ts needs the raw,
      // unparsed body. Keep Nginx's client_max_body_size >= this limit.
      if (req.originalUrl && req.originalUrl.includes('/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

//file retrieve
app.use('/uploads', express.static('uploads'));

//router
app.use('/api/v1', router);

//live response
app.get('/', (req: Request, res: Response) => {
  const date = new Date(Date.now());
  res.send(
    `<h1 style="text-align:center; color:#173616; font-family:Verdana;">Beep-beep! The server is alive and kicking.</h1>
    <p style="text-align:center; color:#173616; font-family:Verdana;">${date}</p>
    `
  );
});

//global error handle
app.use(globalErrorHandler);

//handle not found route;
app.use((req: Request, res: Response, _next: NextFunction) => {
  res.status(StatusCodes.NOT_FOUND).json({
    success: false,
    message: 'Not found',
    errorMessages: [
      {
        path: req.originalUrl,
        message: "API DOESN'T EXIST",
      },
    ],
  });
});

export default app;
