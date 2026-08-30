import express, { Request, Response } from 'express';
import mongoose from 'mongoose';
import { StatusCodes } from 'http-status-codes';

const router = express.Router();

/**
 * Liveness + readiness probe for the Docker HEALTHCHECK and the CI deploy gate
 * in deploy/scripts/deploy.sh.
 *
 * Deliberately unauthenticated (it leaks nothing) and deliberately checks the
 * Mongo connection rather than just returning 200 — a process that is up but
 * cannot reach Atlas must not be treated as a successful release, otherwise a
 * broken deploy would pass the health gate and never roll back.
 *
 * readyState: 0 disconnected · 1 connected · 2 connecting · 3 disconnecting
 */
router.get('/', (_req: Request, res: Response) => {
  const dbConnected = mongoose.connection.readyState === 1;

  res.status(dbConnected ? StatusCodes.OK : StatusCodes.SERVICE_UNAVAILABLE).json({
    status: dbConnected ? 'ok' : 'degraded',
    database: dbConnected ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
  });
});

export const HealthRoutes = router;
