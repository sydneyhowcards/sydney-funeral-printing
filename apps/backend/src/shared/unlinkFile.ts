import fs from 'fs';
import path from 'path';

const unlinkFile = (file: string) => {
  let normalized = file;
  if (normalized.startsWith('/uploads/image/')) {
    normalized = normalized.slice('/uploads'.length);
  }
  if (!/^\/image\/[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/.test(normalized)) return;
  const filePath = path.resolve(process.cwd(), 'uploads', `.${normalized}`);
  fs.promises.unlink(filePath).catch(() => undefined);
};
export default unlinkFile;
