import type { WhatsAppChat } from './whatsapp-parser';

export const VAULT_PBKDF2_ITERATIONS = 210_000;

/** Where one attachment lives in the vault file: its own encrypted block, opened only when it is viewed. */
export type VaultAttachmentAsset = {
  elementId: string;
  mimeType: string;
  size: number;
  iv: string;
};

export type VaultPayload = {
  version: 2;
  locale: 'ar' | 'en';
  exportedAt: string;
  selfName: string | null;
  chat: WhatsAppChat;
  assets: Record<string, VaultAttachmentAsset>;
};

export type EncryptedVaultEnvelope = {
  version: 2;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
};

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  const parts: string[] = [];
  const chunk = 0x8000 - (0x8000 % 3); // whole base64 groups, so the pieces join cleanly
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + chunk))));
  }
  return parts.join('');
}

function fromBase64(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number, usage: KeyUsage[]): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: Uint8Array.from(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  );
}

export type VaultSealer = {
  /** Encrypts one attachment and returns the script block that carries it. */
  sealAsset: (bytes: Uint8Array, mimeType: string) => Promise<{ asset: VaultAttachmentAsset; html: string }>;
  sealPayload: (payload: VaultPayload) => Promise<EncryptedVaultEnvelope>;
};

export async function createVaultSealer(password: string): Promise<VaultSealer> {
  if (!password || password.length < 4) {
    throw new Error('Password must be at least 4 characters long.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(password, salt, VAULT_PBKDF2_ITERATIONS, ['encrypt']);
  let assetCount = 0;

  // One key for the file, a fresh random IV for every block
  const encrypt = async (bytes: Uint8Array) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes as Uint8Array<ArrayBuffer>);
    return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(cipher)) };
  };

  return {
    async sealAsset(bytes, mimeType) {
      const { iv, ciphertext } = await encrypt(bytes);
      const elementId = `fed3-asset-${assetCount}`;
      assetCount += 1;
      return {
        asset: { elementId, mimeType, size: bytes.byteLength, iv },
        html: `<script id="${elementId}" type="application/octet-stream">${ciphertext}</script>\n`,
      };
    },
    async sealPayload(payload) {
      const { iv, ciphertext } = await encrypt(new TextEncoder().encode(JSON.stringify(payload)));
      return {
        version: 2,
        algorithm: 'AES-GCM-256',
        kdf: 'PBKDF2-SHA256',
        iterations: VAULT_PBKDF2_ITERATIONS,
        salt: toBase64(salt),
        iv,
        ciphertext,
      };
    },
  };
}

export async function encryptVaultPayload(payload: VaultPayload, password: string): Promise<EncryptedVaultEnvelope> {
  return (await createVaultSealer(password)).sealPayload(payload);
}

export async function decryptVaultEnvelope(envelope: EncryptedVaultEnvelope, password: string): Promise<VaultPayload> {
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const key = await deriveAesKey(password, salt, envelope.iterations, ['decrypt']);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: Uint8Array.from(iv) },
    key,
    Uint8Array.from(ciphertext),
  );
  const text = new TextDecoder('utf-8').decode(plainBuffer);
  return JSON.parse(text) as VaultPayload;
}

export function extractEnvelopeFromVaultHtml(html: string): EncryptedVaultEnvelope {
  const match = html.match(/<script id="fed3-vault-envelope" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match?.[1]) {
    throw new Error('Encrypted vault payload script tag was not found.');
  }
  return JSON.parse(match[1].replace(/<\\\//g, '</')) as EncryptedVaultEnvelope;
}

/** The page up to the point where attachment blocks go; close it with VAULT_HTML_END. */
export function renderVaultHtmlStart(envelope: EncryptedVaultEnvelope, locale: 'ar' | 'en', chatTitle: string): string {
  const ar = locale === 'ar';
  const safeJson = JSON.stringify(envelope).replace(/</g, '\\u003c');
  const escapedTitle = chatTitle
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${ar ? 'خزنة محادثة مشفّرة' : 'Encrypted Chat Vault'} — ${escapedTitle}</title>
<style>
:root{--stone:#F2EFE9;--navy:#062759;--orange:#F16E00;--purple:#562474;--ink:#11141A}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,'IBM Plex Sans Arabic',sans-serif;background:var(--stone);color:var(--ink);line-height:1.6}
.wrap{max-width:860px;margin:0 auto;padding:24px 16px 64px}
.head{background:var(--navy);color:#fff;border-radius:16px;padding:22px 24px;margin-bottom:20px;border-bottom:4px solid var(--orange)}
.badge{display:inline-block;background:rgba(241,110,0,.22);color:#ffd2aa;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;margin-bottom:8px}
h1{margin:0 0 6px;font-size:22px}
.sub{margin:0;font-size:14px;opacity:.88}
.card{background:#fff;border:1px solid rgba(6,39,89,.14);border-radius:16px;padding:20px}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
input[type=password],input[type=search]{flex:1;min-width:200px;padding:12px 14px;border:1px solid rgba(6,39,89,.24);border-radius:10px;font-size:15px}
button{background:var(--navy);color:#fff;border:0;border-radius:10px;padding:12px 18px;font-size:15px;font-weight:700;cursor:pointer}
button:hover{background:#0b377c}
.err{color:#b42318;font-size:14px;margin-top:10px;font-weight:600}
.toolbar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
.stats{font-size:13px;color:#475467;font-weight:600}
.feed{display:flex;flex-direction:column;gap:10px}
.msg{max-width:82%;padding:10px 14px;border-radius:14px;background:#fff;border:1px solid rgba(6,39,89,.12)}
.msg.me{align-self:flex-start;background:#edf3fc;border-color:rgba(6,39,89,.26)}
.msg.other{align-self:flex-end}
.msg.sys{align-self:center;max-width:94%;background:rgba(86,36,116,.08);border-color:rgba(86,36,116,.2);font-size:13px;text-align:center}
.meta{display:flex;justify-content:space-between;gap:14px;font-size:12px;color:var(--navy);font-weight:700;margin-bottom:4px}
.time{color:#667085;font-weight:500}
.body{white-space:pre-wrap;word-break:break-word;margin:0;font-size:14.5px}
.media{margin-top:8px;max-width:100%}
.media img,.media video{height:240px;max-width:100%;object-fit:contain;border-radius:10px;display:block}
.media audio{width:260px;max-width:100%}
.media .ph{display:grid;place-items:center;width:200px;max-width:100%;height:240px;border-radius:10px;background:rgba(6,39,89,.06);font-size:12px;color:#475467}
.media .ph.short{height:54px}
.media button{font-size:13px;padding:8px 14px}
.note{font-size:12.5px;color:#667085;font-style:italic}
.hidden{display:none}
</style>
</head>
<body>
<div class="wrap">
  <header class="head">
    <span class="badge">Fed3 — AES-256-GCM Offline Vault</span>
    <h1 id="vault-title"></h1>
    <p class="sub">${ar ? 'ملف محلي مشفّر بالكامل. يفتح بدون إنترنت ولا يرسل أي بيانات لأي جهة.' : 'Fully encrypted offline HTML vault. Works without internet and sends zero data anywhere.'}</p>
  </header>

  <section id="unlock-card" class="card">
    <label for="pw" style="font-weight:700;display:block">${ar ? 'أدخل كلمة السر لفتح المحادثة:' : 'Enter passphrase to unlock chat:'}</label>
    <div class="row">
      <input id="pw" type="password" autocomplete="current-password" placeholder="${ar ? 'كلمة السر' : 'Passphrase'}" />
      <button id="unlock-btn" type="button">${ar ? 'فك التشفير' : 'Unlock Vault'}</button>
    </div>
    <div id="err" class="err hidden"></div>
  </section>

  <section id="viewer" class="card hidden">
    <div class="toolbar">
      <input id="search" type="search" placeholder="${ar ? 'ابحث في الرسائل...' : 'Search messages...'}" />
      <span id="stats" class="stats"></span>
    </div>
    <div id="feed" class="feed"></div>
    <div id="more" style="height:1px"></div>
  </section>
</div>

<script id="fed3-vault-envelope" type="application/json">${safeJson}</script>
<script>
(function(){
  const AR = ${ar ? 'true' : 'false'};
  const titleEl = document.getElementById('vault-title');
  titleEl.textContent = ${JSON.stringify(chatTitle).replace(/</g, '\\u003c')};

  const envelope = JSON.parse(document.getElementById('fed3-vault-envelope').textContent);
  const unlockBtn = document.getElementById('unlock-btn');
  const pwInput = document.getElementById('pw');
  const errEl = document.getElementById('err');
  const unlockCard = document.getElementById('unlock-card');
  const viewer = document.getElementById('viewer');
  const feed = document.getElementById('feed');
  const searchInput = document.getElementById('search');
  const statsEl = document.getElementById('stats');

  let unlockedPayload = null;

  function b64ToBytes(b64){
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  const PAGE = 200;
  let list = [];
  let shown = 0;
  let aesKey = null;
  const urls = {};

  // Attachment blocks sit after this script, so a big vault may still be loading when it is unlocked
  const fileReady = new Promise(function(resolve){
    if(document.readyState !== 'loading') resolve();
    else document.addEventListener('DOMContentLoaded', resolve);
  });

  function openAsset(name){
    if(!urls[name]){
      urls[name] = (async function(){
        const asset = unlockedPayload.assets[name];
        if(!document.getElementById(asset.elementId)) await fileReady;
        const plain = await crypto.subtle.decrypt(
          { name:'AES-GCM', iv: b64ToBytes(asset.iv) },
          aesKey,
          b64ToBytes(document.getElementById(asset.elementId).textContent)
        );
        return URL.createObjectURL(new Blob([plain], { type: asset.mimeType }));
      })();
    }
    return urls[name];
  }

  function save(name, url){
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
  }

  function fileButton(name){
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = (AR ? 'تنزيل: ' : 'Download: ') + name;
    btn.addEventListener('click', function(){ openAsset(name).then(function(url){ save(name, url); }); });
    return btn;
  }

  function mediaElement(name, kind, url){
    const el = document.createElement(kind === 'image' ? 'img' : kind);
    if(kind === 'image') el.alt = name;
    else { el.controls = true; el.preload = 'metadata'; }
    el.addEventListener('error', function(){ el.replaceWith(fileButton(name)); });
    if(kind === 'video') el.addEventListener('loadedmetadata', function(){ if(!el.videoWidth) el.replaceWith(fileButton(name)); });
    el.src = url;
    return el;
  }

  const mediaObserver = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(!entry.isIntersecting) return;
      mediaObserver.unobserve(entry.target);
      const name = entry.target.dataset.name;
      openAsset(name).then(function(url){
        entry.target.replaceWith(mediaElement(name, entry.target.dataset.kind, url));
      }, function(){ entry.target.textContent = AR ? 'تعذّر فتح هذا المرفق' : 'Could not open this attachment'; });
    });
  }, { rootMargin: '600px' });

  function buildMessage(m){
    const box = document.createElement('article');
    if(m.isSystem) box.className = 'msg sys';
    else if(unlockedPayload.selfName && m.sender === unlockedPayload.selfName) box.className = 'msg me';
    else box.className = 'msg other';

    if(!m.isSystem){
      const meta = document.createElement('div');
      meta.className = 'meta';
      const sender = document.createElement('span');
      sender.textContent = m.sender || '';
      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = m.displayTime || m.timestampIso;
      meta.appendChild(sender);
      meta.appendChild(time);
      box.appendChild(meta);
    }

    if(m.attachmentName){
      const name = m.attachmentName;
      const asset = unlockedPayload.assets[name];
      const wrap = document.createElement('div');
      wrap.className = 'media';
      if(!asset){
        wrap.className = 'media note';
        wrap.textContent = name + (AR ? ' (غير محفوظ في الخزنة)' : ' (not stored in this vault)');
      } else if(m.attachmentKind === 'document'){
        wrap.appendChild(fileButton(name));
      } else {
        const ph = document.createElement('div');
        ph.className = m.attachmentKind === 'audio' ? 'ph short' : 'ph';
        ph.dataset.name = name;
        ph.dataset.kind = m.attachmentKind;
        ph.textContent = AR ? 'جاري الفتح...' : 'Opening...';
        wrap.appendChild(ph);
        mediaObserver.observe(ph);
      }
      box.appendChild(wrap);
    } else if(m.mediaOmitted){
      const note = document.createElement('div');
      note.className = 'note';
      note.textContent = AR ? 'ميديا لم يضمّنها واتساب في التصدير' : 'Media WhatsApp left out of the export';
      box.appendChild(note);
    }

    if(m.text){
      const body = document.createElement('p');
      body.className = 'body';
      body.dir = 'auto';
      body.textContent = m.text;
      box.appendChild(body);
    }
    return box;
  }

  function showMore(){
    const frag = document.createDocumentFragment();
    list.slice(shown, shown + PAGE).forEach(function(m){ frag.appendChild(buildMessage(m)); });
    shown = Math.min(list.length, shown + PAGE);
    feed.appendChild(frag);
  }

  new IntersectionObserver(function(entries){
    if(entries[0].isIntersecting && shown < list.length) showMore();
  }, { rootMargin: '1500px' }).observe(document.getElementById('more'));

  function renderMessages(query){
    if(!unlockedPayload) return;
    mediaObserver.disconnect();
    feed.replaceChildren();
    const q = (query || '').trim().toLowerCase();
    list = unlockedPayload.chat.messages.filter(function(m){
      if(!q) return true;
      return (m.text || '').toLowerCase().includes(q) || (m.sender || '').toLowerCase().includes(q) || (m.attachmentName || '').toLowerCase().includes(q);
    });
    shown = 0;
    statsEl.textContent = (AR ? 'الرسائل: ' : 'Messages: ') + list.length + ' / ' + unlockedPayload.chat.messages.length;
    showMore();
  }

  async function unlock(){
    errEl.classList.add('hidden');
    const password = pwInput.value;
    if(!password){
      errEl.textContent = AR ? 'اكتب كلمة السر أولًا.' : 'Please enter your passphrase.';
      errEl.classList.remove('hidden');
      return;
    }
    try{
      const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), {name:'PBKDF2'}, false, ['deriveKey']);
      aesKey = await crypto.subtle.deriveKey(
        { name:'PBKDF2', salt: b64ToBytes(envelope.salt), iterations: envelope.iterations, hash:'SHA-256' },
        keyMaterial,
        { name:'AES-GCM', length:256 },
        false,
        ['decrypt']
      );
      const plain = await crypto.subtle.decrypt(
        { name:'AES-GCM', iv: b64ToBytes(envelope.iv) },
        aesKey,
        b64ToBytes(envelope.ciphertext)
      );
      unlockedPayload = JSON.parse(new TextDecoder('utf-8').decode(plain));
      unlockCard.classList.add('hidden');
      viewer.classList.remove('hidden');
      renderMessages('');
    } catch {
      errEl.textContent = AR ? 'كلمة السر غير صحيحة أو الملف تالف.' : 'Incorrect passphrase or corrupted vault file.';
      errEl.classList.remove('hidden');
    }
  }

  unlockBtn.addEventListener('click', unlock);
  pwInput.addEventListener('keydown', function(e){ if(e.key === 'Enter') unlock(); });
  searchInput.addEventListener('input', function(e){ renderMessages(e.target.value); });
})();
</script>
`;
}

export const VAULT_HTML_END = '</body>\n</html>\n';

export function renderEncryptedVaultHtml(envelope: EncryptedVaultEnvelope, locale: 'ar' | 'en', chatTitle: string): string {
  return renderVaultHtmlStart(envelope, locale, chatTitle) + VAULT_HTML_END;
}
