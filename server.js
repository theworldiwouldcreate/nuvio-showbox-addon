const express = require('express');
const cors = require('cors');
const { getStreams } = require('./Showbox.js');

const app = express();
app.use(cors());

const TMDB_API_KEY = '439c478a771f35c05022f9feabcca01c';

function decodeConfig(str) {
  try {
    return JSON.parse(Buffer.from(str, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function parseStreamMeta(raw, fallbackTitle, label) {
  const filename = raw.title || fallbackTitle || 'Stream';
  const quality = raw.quality && raw.quality !== 'Unknown' ? raw.quality : 'HD';
  const size = raw.size && raw.size !== 'Unknown' ? raw.size : null;

  const upper = filename.toUpperCase();
  const tags = [quality];

  // Source / Rip type
  if (upper.includes('WEB-DL') || upper.includes('WEBDL')) tags.push('WEB-DL');
  else if (upper.includes('WEBRIP')) tags.push('WEBRip');
  else if (upper.includes('BLURAY') || upper.includes('BDRIP')) tags.push('BluRay');
  else if (upper.includes('HDRIP')) tags.push('HDRip');

  // Video codec
  if (upper.includes('H265') || upper.includes('X265') || upper.includes('HEVC')) tags.push('HEVC');
  else if (upper.includes('H264') || upper.includes('X264') || upper.includes('AVC')) tags.push('H.264');
  else if (upper.includes('AV1')) tags.push('AV1');

  // Container format
  const extMatch = filename.match(/\.(mkv|mp4|avi|m3u8)$/i);
  if (extMatch) tags.push(extMatch[1].toUpperCase());

  // Audio / Language hints
  const langs = [];
  if (upper.includes('HINDI')) langs.push('Hindi');
  if (upper.includes('TELUGU')) langs.push('Telugu');
  if (upper.includes('TAMIL')) langs.push('Tamil');
  if (upper.includes('ENGLISH') || upper.includes('.ENG.')) langs.push('English');
  if (upper.includes('DUAL')) langs.push('Dual Audio');
  if (upper.includes('MULTI')) langs.push('Multi Audio');

  const sourceTag = label ? `ShowBox (${label})` : 'ShowBox';
  const headerName = `🎬 ShowBox • ${quality}`;

  const lines = [
    `🍿 ${filename}`,
    `🎞️ ${tags.join(' • ')}`,
    `🚀 Source: ${sourceTag}`
  ];

  if (size) lines.push(`💾 ${size}`);
  if (langs.length > 0) lines.push(`🎧 Audio: ${langs.join(', ')}`);

  return {
    name: headerName,
    title: lines.join('\n')
  };
}

// 1. Web UI Page with password-masked cookie field
app.get(['/', '/configure'], (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ShowBox Addon Generator</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f0f12; color: #f4f4f6; display: flex; justify-content: center; padding: 40px 16px; margin: 0; }
    .card { background: #18181d; border: 1px solid #2a2a33; border-radius: 12px; padding: 24px; max-width: 460px; width: 100%; }
    h2 { margin: 0 0 8px; font-size: 1.3rem; }
    p { color: #a1a1aa; font-size: 0.9rem; margin: 0 0 20px; }
    label { display: block; font-size: 0.85rem; margin-bottom: 6px; color: #d4d4d8; }
    input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #32323e; background: #101014; color: #fff; margin-bottom: 16px; font-size: 0.95rem; }
    .token-wrap { position: relative; margin-bottom: 16px; }
    .token-wrap input { margin-bottom: 0; padding-right: 64px; }
    .toggle-vis { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: #27272a; color: #d4d4d8; border: none; border-radius: 6px; padding: 5px 9px; font-size: 0.75rem; cursor: pointer; width: auto; }
    .toggle-vis:hover { background: #3f3f46; }
    button.primary { width: 100%; padding: 12px; border: none; border-radius: 8px; background: #e11d48; color: #fff; font-weight: 600; font-size: 0.95rem; cursor: pointer; }
    button.primary:hover { background: #be123c; }
    .out { margin-top: 20px; display: none; }
    .url-box { background: #101014; border: 1px solid #32323e; padding: 10px; border-radius: 8px; word-break: break-all; font-family: monospace; font-size: 0.8rem; color: #4ade80; margin-bottom: 10px; }
    .copy-btn { width: 100%; padding: 12px; border: none; border-radius: 8px; background: #27272a; color: #fff; font-weight: 600; font-size: 0.95rem; cursor: pointer; }
    .copy-btn:hover { background: #3f3f46; }
  </style>
</head>
<body>
  <div class="card">
    <h2>ShowBox Addon Generator</h2>
    <p>Paste a FebBox <b>ui</b> cookie to generate a standalone manifest URL. Reload anytime to generate another.</p>
    
    <label for="label">Addon Name / Label (optional)</label>
    <input id="label" type="text" placeholder="e.g. MATT or RUVI" autocomplete="off" />

    <label for="token">FebBox UI Cookie</label>
    <div class="token-wrap">
      <input id="token" type="password" placeholder="••••••••••••••••" autocomplete="off" />
      <button type="button" class="toggle-vis" onclick="toggleVis()" id="visBtn">Show</button>
    </div>

    <button class="primary" onclick="generate()">Generate Addon Link</button>

    <div class="out" id="output">
      <label>Your Manifest URL (paste into Nuvio Addons / Stremio / AIOStreams):</label>
      <div class="url-box" id="manifestUrl"></div>
      <button class="copy-btn" onclick="copyUrl()">Copy Manifest URL</button>
    </div>
  </div>

  <script>
    function toggleVis() {
      const inp = document.getElementById('token');
      const btn = document.getElementById('visBtn');
      if (inp.type === 'password') {
        inp.type = 'text';
        btn.textContent = 'Hide';
      } else {
        inp.type = 'password';
        btn.textContent = 'Show';
      }
    }
    function toBase64Url(str) {
      return btoa(unescape(encodeURIComponent(str)))
        .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
    }
    function generate() {
      const token = document.getElementById('token').value.trim().replace(/^ui=/i, '');
      const label = document.getElementById('label').value.trim();
      if (!token) return alert('Paste a FebBox UI cookie first.');
      const cfg = toBase64Url(JSON.stringify({ t: token, n: label }));
      const url = window.location.origin + '/' + cfg + '/manifest.json';
      document.getElementById('manifestUrl').textContent = url;
      document.getElementById('output').style.display = 'block';
    }
    function copyUrl() {
      const text = document.getElementById('manifestUrl').textContent;
      navigator.clipboard.writeText(text);
      alert('Copied manifest URL!');
    }
  </script>
</body>
</html>`);
});

// 2. Dynamic Manifest per Cookie
app.get('/:config/manifest.json', (req, res) => {
  const cfg = decodeConfig(req.params.config);
  if (!cfg || !cfg.t) return res.status(400).json({ error: 'Invalid config' });

  const suffix = cfg.n ? ` (${cfg.n})` : '';
  const safeId = cfg.n ? cfg.n.toLowerCase().replace(/[^a-z0-9]/g, '') : cfg.t.slice(-8);

  res.json({
    id: `com.theworldiwouldcreate.showbox.${safeId}`,
    version: '1.0.0',
    name: `ShowBox${suffix}`,
    description: `Custom ShowBox addon${suffix}`,
    resources: ['stream'],
    types: ['movie', 'series'],
    idPrefixes: ['tt', 'tmdb'],
    catalogs: [],
    behaviorHints: { configurable: true }
  });
});

async function resolveTmdbId(rawId, stremioType) {
  if (rawId.startsWith('tmdb:')) return rawId.split(':')[1];
  const url = `https://api.themoviedb.org/3/find/${rawId}?api_key=${TMDB_API_KEY}&external_source=imdb_id`;
  const resp = await fetch(url);
  const data = await resp.json();
  if (stremioType === 'movie' && data.movie_results?.length) return String(data.movie_results[0].id);
  if (stremioType === 'series' && data.tv_results?.length) return String(data.tv_results[0].id);
  return null;
}

// 3. Stream Endpoint using the Cookie from that specific URL
app.get('/:config/stream/:type/:id.json', async (req, res) => {
  try {
    const cfg = decodeConfig(req.params.config);
    if (!cfg || !cfg.t) return res.json({ streams: [] });

    const { type, id } = req.params;
    const parts = id.split(':');
    const baseId = id.startsWith('tmdb:') ? `${parts[0]}:${parts[1]}` : parts[0];
    const season = id.startsWith('tmdb:') ? parts[2] : parts[1];
    const episode = id.startsWith('tmdb:') ? parts[3] : parts[2];

    const tmdbId = await resolveTmdbId(baseId, type);
    if (!tmdbId) return res.json({ streams: [] });

    const nuvioType = type === 'series' ? 'tv' : 'movie';

    global.__REQ_UI_TOKEN__ = cfg.t;
    const rawStreams = await getStreams(
      tmdbId,
      nuvioType,
      season ? Number(season) : null,
      episode ? Number(episode) : null
    );
    global.__REQ_UI_TOKEN__ = null;

    const streams = (rawStreams || []).map((s) => {
      const formatted = parseStreamMeta(s, 'Stream', cfg.n);
      return {
        name: formatted.name,
        title: formatted.title,
        url: s.url,
        behaviorHints: s.headers
          ? { notWebReady: true, proxyHeaders: { request: s.headers } }
          : undefined
      };
    });

    res.json({ streams });
  } catch (err) {
    global.__REQ_UI_TOKEN__ = null;
    console.error('[Stream Error]', err.message);
    res.json({ streams: [] });
  }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`ShowBox generator & addon running on port ${PORT}`));
