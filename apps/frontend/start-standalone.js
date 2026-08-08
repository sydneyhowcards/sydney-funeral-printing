// Script to run Next.js standalone server with custom port
process.env.PORT = '5000';
process.env.HOSTNAME = '0.0.0.0';

// Next.js standalone server is generated inside the monorepo output directory structure
require('./.next/standalone/apps/frontend/server.js');
