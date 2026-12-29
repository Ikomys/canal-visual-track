import fs from 'node:fs';
import path from 'node:path';

const storyPath = path.resolve('src/story.json');
const publicDir = path.resolve('public');
const assetsDir = path.join(publicDir, 'assets');

fs.mkdirSync(assetsDir, { recursive: true });

const story = JSON.parse(fs.readFileSync(storyPath, 'utf-8'));

const UA = 'canal-visual-track/1.0 (https://github.com/lkomys/canal-visual-track)';
const ALLOWED = /\.(jpe?g|png|webp)$/i;

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function searchWikimedia(query) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search' +
    `&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}` +
    '&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url&iiurlwidth=1920&format=json&origin=*';

  const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const data = await res.json();
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const info = page?.imageinfo?.[0];
    const candidate = info?.thumburl || info?.url;
    if (candidate && ALLOWED.test(candidate)) return candidate;
  }
  return null;
}

async function searchOpenverse(query) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=5&license_type=commercial,modification`;
  const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const data = await res.json();
  for (const item of data?.results || []) {
    const candidate = item?.url || item?.thumbnail;
    if (candidate && ALLOWED.test(candidate)) return candidate;
  }
  return null;
}

async function download(url, dest) {
  const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 1000) throw new Error('Archivo demasiado pequeño');
  fs.writeFileSync(dest, buffer);
}

function makeFallbackSvg(query, dest) {
  const safe = (query || 'Escena').replace(/[<>&"]/g, '').slice(0, 80);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
    <rect width="100%" height="100%" fill="#111"/>
    <text x="50%" y="50%" fill="#fff" font-size="64" font-family="Arial" text-anchor="middle">${safe}</text>
  </svg>`;
  fs.writeFileSync(dest, svg);
}

for (let i = 0; i < story.scenes.length; i++) {
  const scene = story.scenes[i];
  const query = scene.query || scene.text || `biblia escena ${i + 1}`;

  let imgUrl = null;
  try {
    imgUrl = (await searchWikimedia(query)) || (await searchOpenverse(query));
  } catch (e) {
    console.log(`Escena ${i}: error buscando -> ${e.message}`);
  }

  const filenameBase = `scene-${i}`;

  if (imgUrl) {
    const extMatch = imgUrl.match(/\.(jpe?g|png|webp)(?:\?|$)/i);
    const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
    const filename = `${filenameBase}.${ext}`;
    try {
      await download(imgUrl, path.join(assetsDir, filename));
      scene.media = `assets/${filename}`;
      console.log(`Escena ${i}: descargada ${scene.media}`);
      continue;
    } catch (e) {
      console.log(`Escena ${i}: fallo descarga -> ${e.message}`);
    }
  }

  const fallbackName = `${filenameBase}.svg`;
  makeFallbackSvg(query, path.join(assetsDir, fallbackName));
  scene.media = `assets/${fallbackName}`;
  console.log(`Escena ${i}: usando fallback ${fallbackName}`);
}

fs.writeFileSync(storyPath, JSON.stringify(story, null, 2));
console.log('story.json actualizado con imágenes automáticas.');
