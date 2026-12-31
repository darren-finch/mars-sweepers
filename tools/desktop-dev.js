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
  console.log(`Mars Sweepers desktop is using the game already on http://localhost:${port}`);
} else {
  await startServer(port);
  console.log(`Mars Sweepers desktop is using http://localhost:${port}`);
}

await new Promise(() => {});
