// Tauri's beforeDevCommand. Reuse npm start when it is already serving, otherwise
// open the same static server the browser game uses.
import net from 'node:net';
import { startServer } from './serve.js';

const port = 8000;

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
} else {
  await startServer(port);
  console.log(`I Want A Promotion desktop is using http://localhost:${port}`);
}

// Keep this process alive for Tauri. An empty promise exits Node 24 when the
// game server is already running and nothing else holds the event loop.
setInterval(() => {}, 1 << 30);
