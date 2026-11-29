import { createHash } from 'node:crypto';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SERVICE_WORKER_FILE = 'sw.js';

const EXCLUDED_SUFFIXES = ['.map'];

export const isPrecacheable = (file) =>
  file !== SERVICE_WORKER_FILE && !EXCLUDED_SUFFIXES.some((suffix) => file.endsWith(suffix));

export const buildPrecacheUrls = (files) => {
  const urls = files
    .filter(isPrecacheable)
    .map((file) => `/${file.split('\\').join('/')}`)
    .sort();
  return ['/', ...urls.filter((url) => url !== '/')];
};

export const cacheNameFor = (urls) =>
  `gridfinity-${createHash('sha256').update(urls.join('\n')).digest('hex').slice(0, 12)}`;

export const renderServiceWorker = (files) => {
  const urls = buildPrecacheUrls(files);
  return `const CACHE_NAME = ${JSON.stringify(cacheNameFor(urls))};
const PRECACHE_URLS = ${JSON.stringify(urls, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const cacheResponse = (request, response) => {
  if (response.status === 200 && response.type === "basic") {
    const copy = response.clone();
    void caches
      .open(CACHE_NAME)
      .then((cache) => cache.put(request, copy))
      .catch(() => undefined);
  }
  return response;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => cacheResponse(request, response))
        .catch(() =>
          caches.match(request).then((cached) => cached ?? caches.match("/")),
        ),
    );
    return;
  }
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => cacheResponse(request, response)),
    ),
  );
});
`;
};

const listDistFiles = (dir, prefix = '') =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listDistFiles(join(dir, entry.name), relative) : [relative];
  });

export const serviceWorkerPlugin = () => ({
  name: 'service-worker',
  apply: 'build',
  writeBundle(options) {
    const outDir = options.dir;
    writeFileSync(join(outDir, SERVICE_WORKER_FILE), renderServiceWorker(listDistFiles(outDir)));
  },
});
