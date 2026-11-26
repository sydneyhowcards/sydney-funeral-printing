import { randomUUID } from 'crypto';
import { Request } from 'express';
import type { Express } from 'express';
import fs from 'fs';
import { StatusCodes } from 'http-status-codes';
import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import ApiError from '../../errors/ApiError';

const fileUploadHandler = () => {
  //create upload folder
  const baseUploadDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(baseUploadDir)) {
    fs.mkdirSync(baseUploadDir, { recursive: true });
  }

  //folder create for different file
  const createDir = (dirPath: string) => {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  };

  //create filename
  const storage = multer.diskStorage({
    destination: (_req, file, cb) => {
      if (file.fieldname !== 'image') {
        cb(new ApiError(StatusCodes.BAD_REQUEST, 'File is not supported'), '');
        return;
      }
      const uploadDir = path.join(baseUploadDir, 'image');
      createDir(uploadDir);
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      const ownerId =
        req.user?.id && /^[a-f0-9]{24}$/i.test(String(req.user.id))
          ? String(req.user.id)
          : 'user';
      const fileExt =
        file.mimetype === 'image/png'
          ? '.png'
          : file.mimetype === 'image/webp'
            ? '.webp'
            : '.jpg';
      const fileName = `${ownerId}-${Date.now()}-${randomUUID().replace(/-/g, '')}`;
      cb(null, fileName + fileExt);
    },
  });

  //file filter
  const filterFilter = (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback,
  ) => {
    if (file.fieldname === 'image') {
      if (
        file.mimetype === 'image/jpeg' ||
        file.mimetype === 'image/png' ||
        file.mimetype === 'image/jpg' ||
        file.mimetype === 'image/webp'
      ) {
        cb(null, true);
      } else {
        cb(
          new ApiError(
            StatusCodes.BAD_REQUEST,
            'Only .jpeg, .png, .jpg, .webp files supported',
          ),
        );
      }
    } else {
      cb(new ApiError(StatusCodes.BAD_REQUEST, 'This file is not supported'));
    }
  };

  const upload = multer({
    storage: storage,
    fileFilter: filterFilter,
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 1,
      fields: 10,
      fieldSize: 64 * 1024,
    },
  }).fields([{ name: 'image', maxCount: 1 }]);
  return upload;
};

export default fileUploadHandler;
