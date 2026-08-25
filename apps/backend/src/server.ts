import mongoose from 'mongoose';
import os from 'os';
import { Server as IOServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import app from './app';
import config from './config';
import { seedSuperAdmin } from './DB/seedAdmin';
import { socketHelper } from './helpers/socketHelper';

//uncaught exception
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

let server: HttpServer | null = null;
async function main() {
  try {
    await mongoose.connect(config.database_url as string);
    console.log('Database connected successfully');

    //Seed Super Admin after database connection is successful
    await seedSuperAdmin();

    const port =
      typeof config.port === 'number' ? config.port : Number(config.port);
    const host = (config.ip_address as string) || '0.0.0.0';

    server = app.listen(port, host, () => {
      const interfaces = os.networkInterfaces();
      let networkIp = 'localhost';
      for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
          if (iface.family === 'IPv4' && !iface.internal) {
            networkIp = iface.address;
          }
        }
      }

      console.log(`
+---------------------------------------------------------------+
|                  SYDNEY FUNERAL PRINTING                      |
+---------------------------------------------------------------+
|  Frontend (:5000):                                            |
|   - Local:    http://localhost:5000                           |
|   - Network:  http://${networkIp}:5000                         |
|   - Online:   https://adnan5000.binarybards.online/           |
|                                                               |
|  Backend  (:${port}):                                         |
|   - Local:    http://localhost:${port}                         |
|   - Network:  http://${networkIp}:${port}                       |
|   - Online:   https://adnan5001.binarybards.online/           |
+---------------------------------------------------------------+
`);
    });

    //socket
    const io = new IOServer(server as HttpServer, {
      pingTimeout: 60000,
      cors: {
        origin: '*',
      },
    });
    socketHelper.socket(io);
    // @ts-expect-error: attach io to global
    global.io = io;
  } catch (_error) {
    console.error('Server startup error:', _error);
  }

  //handle unhandleRejection
  process.on('unhandledRejection', (error) => {
    console.error('Unhandled Rejection:', error);
    if (server) {
      server.close(() => {
        process.exit(1);
      });
    } else {
      process.exit(1);
    }
  });
}

main();
