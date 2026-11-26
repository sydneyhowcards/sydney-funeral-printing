import { createHash } from 'crypto';
import { model, Schema } from 'mongoose';
import { RequestHandler } from 'express';
import ApiError from '../../errors/ApiError';

const counterSchema = new Schema({
  _id: String,
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
const AuthCounter = model('AuthCounter', counterSchema);

// Database-backed counters are shared across processes and survive API restarts.
export const authRateLimit: RequestHandler = async (req, _res, next) => {
  try {
    const windowMs = 15 * 60 * 1000;
    const window = Math.floor(Date.now() / windowMs);
    const rawEmail = req.body?.email ?? req.body?.newEmail;
    const email =
      typeof rawEmail === 'string'
        ? rawEmail.trim().toLowerCase()
        : '';
    const keys = [`ip:${req.ip}`];
    if (email) keys.push(`ip:${req.ip}:email:${email}`);
    for (const key of keys) {
      const id = createHash('sha256')
        .update(`${window}:${req.path}:${key}`)
        .digest('hex');
      let counter;
      try {
        counter = await AuthCounter.findOneAndUpdate(
          { _id: id },
          {
            $inc: { count: 1 },
            $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) },
          },
          { upsert: true, new: true },
        );
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        counter = await AuthCounter.findOneAndUpdate(
          { _id: id },
          {
            $inc: { count: 1 },
            $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) },
          },
          { upsert: true, new: true },
        );
      }
      if (!counter) continue;
      if (counter.count > (key.includes(':email:') ? 10 : 50)) {
        throw new ApiError(429, 'Too many attempts. Please try again later.');
      }
    }
    next();
  } catch (error) {
    next(error);
  }
};
