/* ==========================================================================
   ACCESSO ATLETA
   Il link personale (?id=...) apre l'app come sempre. Se il preparatore ha
   messo l'email dell'atleta nella sua scheda, il database risponde solo a chi
   ha fatto l'accesso con quella email: la prima volta l'atleta scrive la sua
   email, riceve un link, lo apre ed e' dentro. Il telefono se lo ricorda.
   Senza email nella scheda tutto resta come prima (basta il link).

   Chi apre l'app dall'icona sulla schermata Home (iPhone) puo' copiare il link
   dell'email e incollarlo qui: l'icona ha una memoria separata da Safari.
   ========================================================================== */
import { getAuth, onAuthStateChanged, sendSignInLinkToEmail, isSignInWithEmailLink,
         signInWithEmailLink, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const CHIAVE_EMAIL = 'rs_email_accesso';
const leggi = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const scrivi = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function schermo(html) {
  let v = document.getElementById('rs-accesso');
  if (!v) {
    v = document.createElement('div');
    v.id = 'rs-accesso';
    v.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
      'background:#140b08;color:#f4ece8;font:16px/1.5 Inter,-apple-system,system-ui,sans-serif;padding:24px 16px;overflow:auto';
    document.documentElement.appendChild(v);
  }
  v.innerHTML = '<div style="max-width:380px;width:100%">' + html + '</div>';
  return v;
}
const INP = 'width:100%;box-sizing:border-box;margin-top:8px;padding:14px;border-radius:12px;border:1px solid #4a302a;background:#21130f;color:#f4ece8;font:16px Inter,system-ui,sans-serif';
const BTN = 'width:100%;margin-top:12px;min-height:48px;border:0;border-radius:12px;background:#ff6a2e;color:#1a0d08;font:700 16px Inter,system-ui,sans-serif;cursor:pointer';
const LNK = 'background:none;border:0;color:#c9a99c;font:14px Inter,system-ui,sans-serif;text-decoration:underline;cursor:pointer;margin-top:14px;padding:8px 0';
const TIT = 'font:800 26px Inter,system-ui,sans-serif;letter-spacing:.01em';
const SUB = 'margin-top:8px;color:#c9a99c';
const ERR = 'margin-top:10px;color:#ff8a7a;min-height:1em';

// Messaggio chiaro per ogni tipo di errore di Firebase.
function spiega(e) {
  const c = (e && e.code) || '';
  if (c === 'auth/network-request-failed') return 'Rete non raggiungibile: controlla la connessione e riprova.';
  if (c === 'auth/invalid-email') return 'L\'email non corrisponde a quella del link.';
  if (c === 'auth/invalid-action-code' || c === 'auth/expired-action-code') return 'Link scaduto o gia\' usato: chiedine uno nuovo.';
  if (c === 'auth/too-many-requests' || c === 'auth/quota-exceeded') return 'Troppi tentativi: riprova tra qualche minuto.';
  return 'Non riuscito (' + (c || 'errore') + '): riprova.';
}

function chiudi() { const v = document.getElementById('rs-accesso'); if (v) v.remove(); }

function chiediEmail(auth, aid, msg) {
  const v = schermo(
    '<div style="' + TIT + '">Accedi</div>' +
    '<div style="' + SUB + '">Per vedere i tuoi allenamenti scrivi la tua email: ti mandiamo un link, lo apri e sei dentro. Serve solo la prima volta.</div>' +
    '<input id="rsa-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" placeholder="nome@email.it" style="' + INP + '" value="' + esc(leggi(CHIAVE_EMAIL)) + '">' +
    '<button id="rsa-invia" style="' + BTN + '">Mandami il link</button>' +
    '<div id="rsa-err" style="' + ERR + '">' + esc(msg || '') + '</div>' +
    '<button id="rsa-incolla" style="' + LNK + '">Ho gia\' il link nell\'email</button>');
  const invia = async () => {
    const email = v.querySelector('#rsa-email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { v.querySelector('#rsa-err').textContent = 'Controlla l\'email.'; return; }
    v.querySelector('#rsa-invia').disabled = true;
    v.querySelector('#rsa-invia').textContent = 'Invio...';
    try {
      await sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname.replace(/[^/]*$/, '') + '?id=' + encodeURIComponent(aid), handleCodeInApp: true });
      scrivi(CHIAVE_EMAIL, email);
      linkInviato(auth, aid, email);
    } catch (e) {
      v.querySelector('#rsa-invia').disabled = false;
      v.querySelector('#rsa-invia').textContent = 'Mandami il link';
      v.querySelector('#rsa-err').textContent = spiega(e);
    }
  };
  v.querySelector('#rsa-invia').onclick = invia;
  v.querySelector('#rsa-email').onkeydown = e => { if (e.key === 'Enter') invia(); };
  v.querySelector('#rsa-incolla').onclick = () => linkInviato(auth, aid, leggi(CHIAVE_EMAIL));
}

function linkInviato(auth, aid, email) {
  const v = schermo(
    '<div style="' + TIT + '">Controlla l\'email</div>' +
    (email ? '<div style="' + SUB + '">Ti abbiamo mandato un link a <b>' + esc(email) + '</b>. Aprilo da questo telefono. Se non arriva guarda nello spam.</div>'
           : '<div style="' + SUB + '">Apri il link che hai ricevuto via email da questo telefono.</div>') +
    '<div style="margin-top:22px;color:#c9a99c;font-size:14px">Usi l\'app dall\'icona sulla schermata Home? Tieni premuto sul link nell\'email, copialo e incollalo qui:</div>' +
    '<input id="rsa-link" type="url" autocapitalize="off" placeholder="Incolla il link" style="' + INP + '">' +
    (email ? '' : '<input id="rsa-email2" type="email" inputmode="email" autocapitalize="off" placeholder="La tua email" style="' + INP + '">') +
    '<button id="rsa-entra" style="' + BTN + '">Entra</button>' +
    '<div id="rsa-err" style="' + ERR + '"></div>' +
    '<button id="rsa-indietro" style="' + LNK + '">Usa un\'altra email</button>');
  v.querySelector('#rsa-indietro').onclick = () => chiediEmail(auth, aid);
  v.querySelector('#rsa-entra').onclick = async () => {
    const link = v.querySelector('#rsa-link').value.trim();
    const em = (email || (v.querySelector('#rsa-email2') || {}).value || '').trim().toLowerCase();
    if (!link || !isSignInWithEmailLink(auth, link)) { v.querySelector('#rsa-err').textContent = 'Questo non sembra il link dell\'email.'; return; }
    if (!em) { v.querySelector('#rsa-err').textContent = 'Scrivi la tua email.'; return; }
    try { await signInWithEmailLink(auth, em, link); scrivi(CHIAVE_EMAIL, em); location.reload(); }
    catch (e) { v.querySelector('#rsa-err').textContent = spiega(e); }
  };
}

function chiediEmailPerLink(auth, aid, href) {
  const v = schermo(
    '<div style="' + TIT + '">Quasi fatto</div>' +
    '<div style="' + SUB + '">Conferma la tua email per entrare.</div>' +
    '<input id="rsa-email" type="email" inputmode="email" autocapitalize="off" placeholder="nome@email.it" style="' + INP + '">' +
    '<button id="rsa-ok" style="' + BTN + '">Entra</button><div id="rsa-err" style="' + ERR + '"></div>');
  return new Promise(ok => {
    v.querySelector('#rsa-ok').onclick = async () => {
      const em = v.querySelector('#rsa-email').value.trim().toLowerCase();
      try { await signInWithEmailLink(auth, em, href); scrivi(CHIAVE_EMAIL, em); ok(true); }
      catch (e) { v.querySelector('#rsa-err').textContent = spiega(e); }
    };
  });
}

// Da chiamare prima di leggere il database. Torna solo quando l'atleta puo' entrare.
export async function accessoAtleta(app, aid, opz) {
  opz = opz || {};
  const auth = getAuth(app);
  const DB = app.options.databaseURL;
  window.rsEsciAtleta = () => signOut(auth).then(dimentica).then(() => { scrivi(CHIAVE_EMAIL, ''); location.reload(); });

  // arrivo dal link dell'email
  if (isSignInWithEmailLink(auth, location.href)) {
    const em = leggi(CHIAVE_EMAIL);
    try {
      if (em) await signInWithEmailLink(auth, em, location.href);
      else await chiediEmailPerLink(auth, aid, location.href);
    } catch (e) {
      chiediEmail(auth, aid, spiega(e));
    }
    history.replaceState(null, '', location.pathname + '?id=' + encodeURIComponent(aid || ''));
  }
  if (!aid) return;
  // 4 secondi e mezzo al massimo: con una tacca di segnale non si resta fermi, si apre con i dati del telefono
  const prova = tok => { const c = new AbortController(), t = setTimeout(() => c.abort(), 4500);
    return fetch(DB + '/athletes/' + encodeURIComponent(aid) + '/name.json' + (tok ? '?auth=' + encodeURIComponent(tok) : ''), { cache: 'no-store', signal: c.signal }).finally(() => clearTimeout(t)); };
  if (navigator.onLine === false) return;
  // via veloce: atleta senza email per l'accesso (basta il link). Una richiesta, senza aspettare il login.
  try { const r0 = await prova(''); if (r0.ok) { chiudi(); return; } }
  catch (e) { lenta = true; return; } // senza rete: l'app mostra quello che ha in memoria, come prima

  const utente = await new Promise(ok => { const stop = onAuthStateChanged(auth, u => { stop(); ok(u); }); });
  let tok = '';
  try { tok = utente ? await utente.getIdToken() : ''; } catch (e) {}
  let r;
  try { r = await prova(tok); } catch (e) { return; }
  if (r.ok) { chiudi(); return; }
  if (opz.altrove) { location.replace(opz.altrove); return new Promise(() => {}); }
  chiediEmail(auth, aid, utente && utente.email ? 'Questo link non e\' collegato a ' + utente.email + '.' : '');
  return new Promise(() => {}); // si resta sulla schermata di accesso
}

/* ==========================================================================
   SENZA RETE
   memoria() avvolge le funzioni del database usate dall'app atleta:
   - ogni lettura riuscita resta sul telefono (Cache API, rs-dati-v1); se la rete
     manca o non risponde si usa quella copia, con un avviso in alto;
   - i dati che l'atleta scrive (check-in, RPE, messaggi, massimali...) passano da
     una coda sul telefono (rs_coda_<atleta>) e partono da soli appena c'e' rete,
     anche se nel frattempo l'app e' stata chiusa. Stesso percorso = un invio solo.
   Le sedute finite hanno gia' la loro coda (rs_coda_logs_<atleta>).
   ========================================================================== */
const DATI_CACHE = 'rs-dati-v1';
let lenta = false;   // gia' visto che la rete non risponde: le letture dopo non aspettano di nuovo
// si scrive sempre dal vivo o non serve tenerlo: niente copia
const NO_COPIA = /^(live_sessioni|sync_stato|sync_richiesta|video_dati|garmin_tracce|garmin_allenamenti)(\/|$)/;
// solo dati dell'atleta che si possono rimandare senza cancellare il lavoro del preparatore
const IN_CODA = /^(questionnaires|checkins|sessions|chat|rm_records|habits|prehab_fatti|body_comp|race_times|goals)\/|^session_logs\/[^/]+\/[^/]+\/duration$/;
const copia = v => v === undefined ? null : JSON.parse(JSON.stringify(v));

export function memoria(aid, fb, db) {
  const CODA = 'rs_coda_' + aid;
  const perc = r => typeof r.path === 'string' ? r.path : decodeURIComponent(new URL(r.toString()).pathname.replace(/^\//, ''));
  const url = p => location.origin + '/__rs/' + encodeURIComponent(aid) + '/' + p.split('/').map(encodeURIComponent).join('/');
  const fuori = () => navigator.onLine === false;
  const negato = e => /permission/i.test(String(e && (e.code || e.message) || ''));

  // ---------- copia sul telefono ----------
  async function tieni(p, v) {
    if (NO_COPIA.test(p) || !('caches' in window)) return;
    try {
      const t = JSON.stringify({ ts: Date.now(), v: v === undefined ? null : v });
      if (t.length > 6e6) return;
      await (await caches.open(DATI_CACHE)).put(url(p), new Response(t, { headers: { 'content-type': 'application/json' } }));
    } catch (e) {}
  }
  async function presa(p) {
    if (NO_COPIA.test(p) || !('caches' in window)) return null;
    try { const r = await (await caches.open(DATI_CACHE)).match(url(p)); return r ? await r.json() : null; } catch (e) { return null; }
  }
  // cio' che e' ancora in coda si vede gia' nei dati letti dal telefono
  function conCoda(p, v) {
    const K = p.split('/');
    Object.entries(coda()).forEach(([q, o]) => {
      const Q = q.split('/');
      if (Q.length >= K.length) {
        if (Q.slice(0, K.length).join('/') !== p) return;
        const resto = Q.slice(K.length);
        if (!resto.length) { v = o.op === 'set' ? copia(o.v) : Object.assign({}, v || {}, copia(o.v)); return; }
        if (v == null || typeof v !== 'object') v = {};
        let n = v;
        resto.slice(0, -1).forEach(k => { if (n[k] == null || typeof n[k] !== 'object') n[k] = {}; n = n[k]; });
        const u = resto[resto.length - 1];
        if (o.op === 'set') { if (o.v === null) delete n[u]; else n[u] = copia(o.v); } else n[u] = Object.assign({}, n[u] || {}, copia(o.v));
      } else if (K.slice(0, Q.length).join('/') === q) {
        const x = K.slice(Q.length).reduce((n, k) => n == null ? undefined : n[k], o.v);
        if (o.op === 'set') v = copia(x); else if (x !== undefined) v = copia(x);
      }
    });
    return v;
  }
  const foto = (p, v) => ({ val: () => v, exists: () => v !== null && v !== undefined, key: p.split('/').pop(), dalTelefono: true });

  // ---------- avviso ----------
  let tsCopia = 0;
  function avviso() {
    const n = Object.keys(coda()).length;
    let el = document.getElementById('rs-rete');
    if (!tsCopia && !(fuori() && n)) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'rs-rete'; el.setAttribute('role', 'status');
      el.style.cssText = 'position:relative;z-index:5;padding:calc(8px + env(safe-area-inset-top)) 16px 8px;background:#2a1c10;color:#ffd9a8;font:500 13px/1.4 Geist,Inter,system-ui,sans-serif;text-align:center';
      document.body.prepend(el);
    }
    const d = new Date(tsCopia || Date.now()), oggi = d.toDateString() === new Date().toDateString();
    const quando = oggi ? 'alle ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : 'il ' + d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
    el.textContent = 'Senza rete. ' + (tsCopia ? 'Vedi i dati salvati ' + quando + '. ' : '') + 'Quello che segni resta sul telefono e parte da solo.';
  }
  function viva() { lenta = false; if (tsCopia) { tsCopia = 0; avviso(); } }

  // ---------- letture ----------
  function get(r) {
    const p = perc(r);
    return new Promise((ok, ko) => {
      let fatto = false;
      const fine = (f, x) => { if (!fatto) { fatto = true; f(x); } };
      const ripiego = async err => {
        const c = await presa(p);
        if (fatto) return true;
        if (!c) { if (err) fine(ko, err); return false; }
        tsCopia = c.ts; lenta = true; avviso(); fine(ok, foto(p, conCoda(p, c.v))); return true;
      };
      fb.get(r).then(s => { if (!fatto) viva(); tieni(p, s.val()); fine(ok, s); },
        e => negato(e) ? fine(ko, e) : ripiego(e));
      if (fuori()) ripiego(new Error('Senza rete'));
      else { setTimeout(() => { if (!fatto) ripiego(); }, lenta ? 600 : 5000); setTimeout(() => { if (!fatto) ripiego(new Error('rete lenta')); }, 20000); }
    });
  }
  // chi sta guardando i dati del telefono vede subito anche cio' che e' appena finito in coda
  const ascolti = new Set();
  function rinfresca(q) { ascolti.forEach(a => { if (a.c && (q.startsWith(a.p + '/') || a.p.startsWith(q + '/') || q === a.p)) setTimeout(() => { if (a.c) a.cb(foto(a.p, conCoda(a.p, copia(a.c.v)))); }, 0); }); }
  function onValue(r, cb, ko) {
    const p = perc(r), a = { p, cb, c: null };
    let vista = false, tmr = null, ult;
    ascolti.add(a);
    const stop = fb.onValue(r, s => {
      vista = true; a.c = null; viva(); ult = s.val();
      clearTimeout(tmr); tmr = setTimeout(() => tieni(p, ult), 400);
      cb(s);
    }, ko || (() => {}));
    setTimeout(async () => {
      if (vista) return;
      const c = await presa(p);
      if (vista || !c) return;
      a.c = c; tsCopia = c.ts; lenta = true; avviso(); cb(foto(p, conCoda(p, copia(c.v))));
    }, fuori() ? 0 : lenta ? 600 : 4000);
    return () => { ascolti.delete(a); stop(); };
  }

  // ---------- scritture ----------
  function coda() { try { return JSON.parse(localStorage.getItem(CODA) || '{}') || {}; } catch (e) { return {}; } }
  function codaScrivi(c) { try { if (Object.keys(c).length) localStorage.setItem(CODA, JSON.stringify(c)); else localStorage.removeItem(CODA); return true; } catch (e) { return false; } }
  function togli(p, id) { const c = coda(); if (c[p] && c[p].id === id) { delete c[p]; codaScrivi(c); } }
  function metti(p, op, v) {
    const c = coda(), prima = c[p], id = Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    v = copia(v);
    if (op === 'update' && prima && prima.v !== null) c[p] = { op: prima.op, v: Object.assign({}, prima.v, v), id };
    else c[p] = { op, v, id };
    return codaScrivi(c) ? id : null;
  }
  function scriviDb(r, op, v, sempre) {
    const p = perc(r), manda = () => op === 'set' ? fb.set(r, v) : fb.update(r, v);
    if (!sempre && !IN_CODA.test(p)) return manda();
    const id = metti(p, op, v);
    if (!id) return manda();
    rinfresca(p);
    return new Promise((ok, ko) => {
      let detto = false;   // se chi scrive ha gia' avuto il via, un rifiuto arrivato dopo non cancella il dato: si riprova
      manda().then(() => { togli(p, id); ok(); }, e => { if (negato(e) && !detto) { togli(p, id); ko(e); } else { avviso(); ok(); } });
      setTimeout(() => { detto = true; avviso(); ok(); }, fuori() ? 0 : lenta ? 1200 : 7000);   // e' in coda: chi scrive non resta fermo
    });
  }
  const set = (r, v) => scriviDb(r, 'set', v);
  const update = (r, v) => scriviDb(r, 'update', v);
  const remove = r => IN_CODA.test(perc(r)) ? scriviDb(r, 'set', null) : fb.remove(r);
  function push(r, v) {
    const reg = /^session_logs\/[^/]+$/.test(perc(r));
    if (v === undefined || !(reg || IN_CODA.test(perc(r) + '/x'))) return v === undefined ? fb.push(r) : fb.push(r, v);
    const n = fb.push(r);
    return scriviDb(fb.ref(db, perc(r) + '/' + n.key), 'set', v, reg).then(() => n);
  }
  let inCorso = false;
  async function svuota() {
    if (inCorso || fuori()) return;
    inCorso = true;
    let n = 0;
    try {
      for (const [p, o] of Object.entries(coda())) {
        try {
          const r = fb.ref(db, p);
          await Promise.race([o.op === 'set' ? fb.set(r, o.v) : fb.update(r, o.v), new Promise((_, ko) => setTimeout(() => ko(new Error('rete lenta')), 15000))]);
          togli(p, o.id); n++;
        } catch (e) { if (!negato(e)) break; if (Date.now() - parseInt(o.id) > 7 * 864e5) togli(p, o.id); }   // rifiutato: si riprova per una settimana (login da rifare)
      }
    } finally { inCorso = false; }
    if (n) { viva(); avviso(); }
  }
  window.addEventListener('online', svuota);
  window.addEventListener('offline', avviso);
  setInterval(() => { if (Object.keys(coda()).length) svuota(); }, 30000);
  setTimeout(svuota, 1500);
  return { get, set, update, push, remove, onValue };
}

// Uscita: sul telefono non resta niente di quell'atleta.
export async function dimentica() {
  try { if ('caches' in window) await caches.delete(DATI_CACHE); } catch (e) {}
  try { Object.keys(localStorage).filter(k => /^(rs_progs_|rs_coda_|rsc_prog_)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
}
