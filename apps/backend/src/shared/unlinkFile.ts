import fs from 'fs';
import path from 'path';

const unlinkFile = (file: string) => {
  if (!/^\/image\/[A-Za-z0-9_-]+\.(png|jpe?g)$/.test(file)) return;
  const filePath = path.resolve(process.cwd(), 'uploads', `.${file}`);
  fs.promises.unlink(filePath).catch(() => undefined);
};
export default unlinkFile;
