import fs from 'fs';
import { RequestHandler } from 'express';

export const cleanupFailedUploads: RequestHandler = (req, res, next) => {
  res.on('finish', () => {
    if (res.statusCode < 400) return;
    const files = req.files
      ? Array.isArray(req.files)
        ? req.files
        : Object.values(req.files).flat()
      : [];
    if (req.file) files.push(req.file);
    for (const file of files)
      fs.promises.unlink(file.path).catch(() => undefined);
  });
  next();
};
