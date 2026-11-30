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

function extractTags(raw, fallbackTitle, label) {
  const filename = raw.title || fallbackTitle || 'Stream';
  const quality = raw.quality && raw.quality !== 'Unknown' ? raw.quality : 'HD';
  const size = raw.size && raw.size !== 'Unknown' ? raw.size : null;
  const upper = filename.toUpperCase();

  let rip = '';
  if (upper.includes('REMUX')) rip = 'REMUX';
  else if (upper.includes('WEB-DL') || upper.includes('WEBDL')) rip = 'WEB-DL';
  else if (upper.includes('WEBRIP')) rip = 'WEBRip';
  else if (upper.includes('BLURAY') || upper.includes('BDRIP')) rip = 'BluRay';
  else if (upper.includes('HDRIP')) rip = 'HDRip';

  let codec = '';
  if (upper.includes('H265') || upper.includes('X265') || upper.includes('HEVC')) codec = 'HEVC';
  else if (upper.includes('H264') || upper.includes('X264') || upper.includes('AVC')) codec = 'H.264';
  else if (upper.includes('AV1')) codec = 'AV1';

  const hdr = [];
  if (upper.includes('.DV.') || upper.includes('DOVI') || upper.includes('DOLBY.VISION')) hdr.push('DV');
  if (upper.includes('HDR10+')) hdr.push('HDR10+');
  else if (upper.includes('HDR10') || upper.includes('.HDR.')) hdr.push('HDR10');

  const audio = [];
  if (upper.includes('ATMOS')) audio.push('ATMOS');
  if (upper.includes('TRUEHD')) audio.push('TRUEHD');
  else if (upper.includes('DTS-HD') || upper.includes('DTSHD')) audio.push('DTS-HD');
  else if (upper.includes('DTS')) audio.push('DTS');
  else if (upper.includes('EAC3') || upper.includes('DDP')) audio.push('EAC3');
  else if (upper.includes('DD5.1') || upper.includes('AC3')) audio.push('DD5.1');
  else if (upper.includes('AAC')) audio.push('AAC');
  if (upper.includes('7.1')) audio.push('7.1');
  else if (upper.includes('5.1')) audio.push('5.1');

  const extMatch = filename.match(/\.(mkv|mp4|avi|m3u8)$/i);
  const ext = extMatch ? extMatch[1].toUpperCase() : '';

  const langs = [];
  if (upper.includes('HINDI')) langs.push('Hindi');
  if (upper.includes('TELUGU')) langs.push('Telugu');
  if (upper.includes('TAMIL')) langs.push('Tamil');
  if (upper.includes('ENGLISH') || upper.includes('.ENG.')) langs.push('English');
  if (upper.includes('DUAL')) langs.push('Dual Audio');
  if (upper.includes('MULTI')) langs.push('Multi Audio');

  const groupMatch = filename.match(/-([A-Za-z0-9]+)(?:\.[a-z0-9]{2,4})?$/);
  const group = groupMatch ? groupMatch[1].toUpperCase() : '';

  const sourceTag = label ? `ShowBox (${label})` : 'ShowBox';

  return { filename, quality, size, rip, codec, hdr, audio, ext, langs, group, sourceTag };
}

function formatStream(raw, fallbackTitle, label, style = 'pawplay') {
  const m = extractTags(raw, fallbackTitle, label);

  if (style === 'nexus') {
    const specLine = [m.rip, m.codec, ...m.hdr].filter(Boolean).join(' • ');
    const audioLine = [...m.audio, ...m.langs].filter(Boolean).join(' ');
    const lines = [
      `🚀 INSTANT ✅ FEBBOX${m.group ? ` 🏷️ ${m.group}` : ''}`,
      specLine ? `🎬 🍿 ${specLine}` : `🎬 🍿 ${m.ext || 'STREAM'}`,
      audioLine ? `🎛️ 🎶 ${audioLine}` : null,
      `📁 ${m.filename}`,
      `${m.size ? `💾 ${m.size} ` : ''}🔍 ${m.sourceTag}`
    ].filter(Boolean);

    return {
      name: `🖥️ ${m.quality.toUpperCase()} ⚡ ${label ? label.toUpperCase() : 'SHOWBOX'}`,
      title: lines.join('\n')
    };
  }

  if (style === 'rb3') {
    const videoLine = [...m.hdr, m.codec, m.ext].filter(Boolean).join(' • ');
    const audioLine = [...m.audio, ...m.langs].filter(Boolean).join(' ');
    const lines = [
      `📁 ${m.filename}`,
      videoLine ? `🎬 ${videoLine}` : null,
      audioLine ? `🔮 ${audioLine}` : null,
      `${m.size ? `💾 ${m.size}` : '💾 Direct'}${m.group ? ` 🏷️ ${m.group}` : ''}`,
      `🔍 ${m.sourceTag}`
    ].filter(Boolean);

    return {
      name: `SB ⚡ ${m.quality}${m.rip ? ` ${m.rip}` : ''}`,
      title: lines.join('\n')
    };
  }

  if (style === 'cinema') {
    const visualLine = [m.quality, m.rip, m.codec, ...m.hdr].filter(Boolean).join(' · ');
    const soundLine = [...m.audio, ...m.langs].filter(Boolean).join(' · ');
    const footParts = [
      m.size ? `📦 ${m.size}` : null,
      m.ext ? `💿 ${m.ext}` : null,
      m.group ? `🏷️ ${m.group}` : null
    ].filter(Boolean);

    const lines = [
      `🎞️ ${visualLine}`,
      soundLine ? `🔊 ${soundLine}` : null,
      footParts.length ? footParts.join('  ') : null,
      `📄 ${m.filename}`
    ].filter(Boolean);

    return {
      name: `🎬 ${m.sourceTag}`,
      title: lines.join('\n')
    };
  }

  // Default: pawplay
  const tags = [m.quality, m.rip, m.codec, m.ext].filter(Boolean);
  const lines = [
    `🍿 ${m.filename}`,
    `🎞️ ${tags.join(' • ')}`,
    `🚀 Source: ${sourceTag}`
  ];
  if (m.size) lines.push(`💾 ${m.size}`);
  if (m.langs.length > 0) lines.push(`🎧 Audio: ${m.langs.join(', ')}`);

  return {
    name: `🎬 ShowBox • ${m.quality}`,
    title: lines.join('\n')
  };
}

// 1. Web UI Page with Formatter Selector & Live Preview
app.get(['/', '/configure'], (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ShowBox Addon Generator</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f0f12; color: #f4f4f6; display: flex; justify-content: center; padding: 36px 16px; margin: 0; }
    .card { background: #18181d; border: 1px solid #2a2a33; border-radius: 12px; padding: 24px; max-width: 480px; width: 100%; }
    h2 { margin: 0 0 8px; font-size: 1.3rem; }
    p { color: #a1a1aa; font-size: 0.9rem; margin: 0 0 20px; }
    label { display: block; font-size: 0.85rem; margin-bottom: 6px; color: #d4d4d8; }
    input, select { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; border: 1px solid #32323e; background: #101014; color: #fff; margin-bottom: 16px; font-size: 0.95rem; }
    .token-wrap { position: relative; margin-bottom: 16px; }
    .token-wrap input { margin-bottom: 0; padding-right: 64px; }
    .toggle-vis { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: #27272a; color: #d4d4d8; border: none; border-radius: 6px; padding: 5px 9px; font-size: 0.75rem; cursor: pointer; }
    .toggle-vis:hover { background: #3f3f46; }
    .preview-box { background: #101014; border: 1px solid #2a2a33; border-radius: 10px; padding: 14px; margin-bottom: 18px; }
    .preview-tag { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: #38bdf8; margin-bottom: 8px; font-weight: 600; }
    .preview-name { font-weight: 700; font-size: 0.95rem; color: #fff; margin-bottom: 6px; }
    .preview-title { font-size: 0.82rem; color: #d4d4d8; white-space: pre-line; line-height: 1.45; }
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
    <p>Paste a FebBox <b>ui</b> cookie and pick a stream formatter to generate a standalone manifest URL.</p>
    
    <label for="label">Addon Name / Label (optional)</label>
    <input id="label" type="text" placeholder="e.g. MATT or RUVI" autocomplete="off" oninput="updatePreview()" />

    <label for="formatter">Stream Card Formatter</label>
    <select id="formatter" onchange="updatePreview()">
      <option value="pawplay">PawPlay OTT Style (Clean Badges & Size)</option>
      <option value="nexus">Core Nexus Uniform (Bold Header & Icons)</option>
      <option value="rb3">RB3 Clean V4 (Minimalist Spec Lines)</option>
      <option value="cinema">Cinema Card (Visual, Audio & File Meta)</option>
    </select>

    <div class="preview-box">
      <div class="preview-tag">Live Stream Preview</div>
      <div class="preview-name" id="prevName"></div>
      <div class="preview-title" id="prevTitle"></div>
    </div>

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
    function updatePreview() {
      const style = document.getElementById('formatter').value;
      const rawLabel = document.getElementById('label').value.trim();
      const sourceTag = rawLabel ? 'ShowBox (' + rawLabel + ')' : 'ShowBox';
      const upperLabel = rawLabel ? rawLabel.toUpperCase() : 'SHOWBOX';
      const file = 'New.Girl.S02E11.1080p.WEB-DL.DD5.1.H.264-ASZA.mkv';

      let name = '', title = '';
      if (style === 'nexus') {
        name = '🖥️ 1080P ⚡ ' + upperLabel;
        title = '🚀 INSTANT ✅ FEBBOX 🏷️ ASZA\\n🎬 🍿 WEB-DL • H.264\\n🎛️ 🎶 DD5.1\\n📁 ' + file + '\\n💾 1.02 GB 🔍 ' + sourceTag;
      } else if (style === 'rb3') {
        name = 'SB ⚡ 1080p WEB-DL';
        title = '📁 ' + file + '\\n🎬 H.264 • MKV\\n🔮 DD5.1\\n💾 1.02 GB 🏷️ ASZA\\n🔍 ' + sourceTag;
      } else if (style === 'cinema') {
        name = '🎬 ' + sourceTag;
        title = '🎞️ 1080p · WEB-DL · H.264\\n🔊 DD5.1\\n📦 1.02 GB  💿 MKV  🏷️ ASZA\\n📄 ' + file;
      } else {
        name = '🎬 ShowBox • 1080p';
        title = '🍿 ' + file + '\\n🎞️ 1080p • WEB-DL • H.264 • MKV\\n🚀 Source: ' + sourceTag + '\\n💾 1.02 GB';
      }
      document.getElementById('prevName').textContent = name;
      document.getElementById('prevTitle').textContent = title;
    }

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
      const fmt = document.getElementById('formatter').value;
      if (!token) return alert('Paste a FebBox UI cookie first.');
      const cfg = toBase64Url(JSON.stringify({ t: token, n: label, f: fmt }));
      const url = window.location.origin + '/' + cfg + '/manifest.json';
      document.getElementById('manifestUrl').textContent = url;
      document.getElementById('output').style.display = 'block';
    }

    function copyUrl() {
      const text = document.getElementById('manifestUrl').textContent;
      navigator.clipboard.writeText(text);
      alert('Copied manifest URL!');
    }

    updatePreview();
  </script>
</body>
</html>`);
});

// 2. Dynamic Manifest per Cookie & Formatter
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

// 3. Stream Endpoint using the Cookie & Formatter from that specific URL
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
      const formatted = formatStream(s, 'Stream', cfg.n, cfg.f || 'pawplay');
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
