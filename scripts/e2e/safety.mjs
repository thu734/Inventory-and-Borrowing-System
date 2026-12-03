import { createServer } from 'node:net';

// Refuse inherited connection and server overrides rather than interpreting them.
const forbidden = /^(DATABASE_URL|DIRECT_URL|SYS01_TEST_DATABASE|F06_TEST_CONTAINER|APP_ORIGIN|PORT|HOST|PG[A-Z_]+|DOCKER_HOST|DOCKER_CONTEXT|DOCKER_TLS_VERIFY|DOCKER_CERT_PATH)$/i;

export function assertCleanEnvironment(env) {
  const names = Object.keys(env).filter(name => forbidden.test(name));
  if (names.length) throw new Error(`Refusing inherited connection or server overrides: ${names.join(', ')}`);
}

export function assertOrigin(origin) {
  if (origin !== 'http://127.0.0.1:5173') throw new Error('Refusing unapproved application origin');
}

export function assertDatabaseTarget(value, database, port, role) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Refusing invalid database target'); }
  if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== String(port) ||
      url.username !== role || url.pathname !== `/${database}` || !/^borrowbase_sys01_e2e_[a-f0-9]{24}$/.test(database) ||
      url.search !== '?schema=public' || url.hash) {
    throw new Error('Refusing unapproved database target');
  }
}

// Binding the wildcard address catches listeners on loopback and other interfaces.
// This is preflight only; ownership must still be verified after starting each server.
export async function assertPortFree(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', error => reject(new Error(`Port ${port} is unavailable: ${error.code}`)));
    server.listen({ port, host: '::', exclusive: true }, () => server.close(error => error ? reject(error) : resolve()));
  });
}
