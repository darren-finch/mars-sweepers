// Tauri's beforeDevCommand. Reuse npm start when it is already serving, otherwise
// open the same static server the browser game uses.
import net from 'node:net';
import { devConfig, loadEnv } from './env.js';
import { startServer } from './serve.js';

const port = 8000;
let site;
try {
  ({ site } = devConfig(loadEnv()));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

function portOpen() {
  return new Promise(resolve => {
    const socket = net.connect({ port, host: '127.0.0.1' }, () => {
      socket.end();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
  });
}

if (await portOpen()) {
  console.log(`I Want A Promotion desktop is using the game already on http://localhost:${port}`);
  if (site)
    console.log('That one uses the co-op server on this computer. Stop it first to use the live one.');
} else {
  await startServer(port, () => devConfig(loadEnv()));
  console.log(`I Want A Promotion desktop is using http://localhost:${port}`);
  console.log(
    site
      ? `Accounts and co-op come from ${site}`
      : 'Accounts and co-op come from the server on this computer. Start it with npm run server.',
  );
}

// Keep this process alive for Tauri. An empty promise exits Node 24 when the
// game server is already running and nothing else holds the event loop.
setInterval(() => {}, 1 << 30);
