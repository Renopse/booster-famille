/* Connexion familiale + base de données Firebase pour Booster Famille.
   Connexion : prénom + code à 4 chiffres (et code famille la première fois). L'appareil s'en souvient. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, onSnapshot, runTransaction }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const CFG = window.FB_CONFIG || {}, FAM = window.FAMILLE || {};
const KEY = 'booster-famille-joueur';
const gate = document.getElementById('gate');
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = t => String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
const fold = t => String(t || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '');
async function hash(id, pin) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('booster-famille|' + id + '|' + pin));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) { return null } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch (e) { } }, del() { try { localStorage.removeItem(KEY) } catch (e) { } } };

function show(html) { gate.innerHTML = `<div class="gbox"><div class="gbrand"><span class="logo"></span>Booster Famille</div>${html}<p id="gmsg" class="small" aria-live="polite"></p></div>`; gate.hidden = false; const i = gate.querySelector('input'); if (i) setTimeout(() => i.focus(), 50) }
const msg = t => { const m = document.getElementById('gmsg'); if (m) m.textContent = t };
const busy = on => gate.querySelectorAll('button,input').forEach(e => e.disabled = on);

if (!CFG.apiKey || !CFG.projectId) {
  show('<p>Le jeu n’est pas encore relié à sa base de données.</p><p class="small">Il faut remplir le fichier <b>config.js</b> avec les réglages Firebase (voir le README).</p>');
} else {
  const app = initializeApp(CFG), fs = getFirestore(app);
  const clean = d => JSON.parse(JSON.stringify(d ?? {}));
  const wrap = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
  const mkDoc = path => {
    const r = doc(fs, path);
    return {
      id: r.id, path,
      get: async () => wrap(await getDoc(r)),
      set: d => setDoc(r, clean(d)),
      update: d => updateDoc(r, clean(d)),
      delete: () => deleteDoc(r),
      acquire: async ({ holder, ttlMs } = {}) => {
        const lk = doc(fs, 'verrous', path.replace(/\//g, '__'));
        try {
          return await runTransaction(fs, async t => {
            const s = await t.get(lk), d = s.exists() ? s.data() : null, now = Date.now();
            if (d && d.holder !== holder && d.until > now) return { acquired: false };
            t.set(lk, { holder: holder || '', until: now + (ttlMs || 8000) });
            return { acquired: true };
          });
        } catch (e) { return { acquired: false } }
      }
    };
  };
  const mkCol = c => ({
    path: c,
    doc: id => mkDoc(id ? c + '/' + id : doc(collection(fs, c)).path),
    add: async d => { const r = await addDoc(collection(fs, c), clean(d)); return mkDoc(r.path) },
    onSnapshot: (fn, err) => onSnapshot(collection(fs, c), s => fn({
      docs: s.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })),
      size: s.size, empty: s.empty, metadata: s.metadata, docChanges: () => s.docChanges()
    }), err)
  });
  const db = { doc: mkDoc, collection: mkCol };

  const noms = {};
  const isAdmin = id => (FAM.admins || []).map(slug).includes(id);
  function start(me) {
    gate.hidden = true; gate.innerHTML = '';
    onSnapshot(collection(fs, 'comptes'), s => s.docs.forEach(d => { noms[d.id] = d.data().nom || d.id }), () => { });
    window.FB = {
      db, uid: me.id, editor: isAdmin(me.id), catalogBase: 'famileo',
      user: {
        id: async () => me.id, canEdit: async () => isAdmin(me.id),
        profiles: async ids => { if (ids.some(i => !(i in noms))) { try { (await getDocs(collection(fs, 'comptes'))).docs.forEach(d => { noms[d.id] = d.data().nom || d.id }) } catch (e) { } }
          return Object.fromEntries(ids.map(i => [i, { name: noms[i] || '' }])) }
      },
      logout: () => { store.del(); location.reload() }
    };
    noms[me.id] = me.nom;
    document.dispatchEvent(new Event('fb-ready'));
  }

  function askName(t) {
    show(`<form id="gform" novalidate><label>Ton prénom<input id="gnick" maxlength="20" autocomplete="given-name" autocapitalize="words"></label><button class="btn big">Continuer</button></form>`);
    if (t) msg(t);
    gate.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const nom = gate.querySelector('#gnick').value.trim(), id = slug(nom);
      if (!id) return msg('Écris ton prénom.');
      busy(true); msg('');
      try { const s = await getDoc(doc(fs, 'comptes', id)); s.exists() ? askPin(id, s.data()) : askNew(id, nom) }
      catch (e) { busy(false); msg('Connexion impossible. Vérifie Internet et réessaie.') }
    };
  }
  function askPin(id, acc) {
    show(`<p>Bonjour <b>${esc(acc.nom)}</b> !</p><form id="gform" novalidate><label>Ton code à 4 chiffres<input id="gpin" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password"></label><button class="btn big">Jouer</button></form><button type="button" class="link" data-back>Ce n’est pas moi</button>`);
    gate.querySelector('[data-back]').onclick = () => askName();
    gate.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const pin = gate.querySelector('#gpin').value.trim();
      if (!/^\d{4}$/.test(pin)) return msg('Le code fait 4 chiffres.');
      busy(true);
      if (await hash(id, pin) !== acc.pin) { busy(false); gate.querySelector('#gpin').value = ''; return msg('Ce n’est pas le bon code. Si tu l’as oublié, demande à l’organisateur du jeu de le remettre à zéro.') }
      const me = { id, nom: acc.nom }; store.set(me); start(me);
    };
  }
  function askNew(id, nom) {
    show(`<p>Bienvenue <b>${esc(nom)}</b> ! C’est ta première visite.</p><form id="gform" novalidate><label>Code famille<input id="gcode" autocomplete="off" autocapitalize="characters"></label><label>Choisis ton code à 4 chiffres<input id="gpin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label><button class="btn big">Créer mon joueur</button></form><p class="small">Ton code te servira à te reconnecter sur un autre téléphone ou ordinateur.</p><button type="button" class="link" data-back>Changer de prénom</button>`);
    gate.querySelector('[data-back]').onclick = () => askName();
    gate.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const code = gate.querySelector('#gcode').value, pin = gate.querySelector('#gpin').value.trim();
      if (fold(code) !== fold(FAM.code)) return msg('Ce n’est pas le code famille.');
      if (!/^\d{4}$/.test(pin)) return msg('Choisis un code de 4 chiffres.');
      busy(true);
      try {
        const ref = doc(fs, 'comptes', id), h = await hash(id, pin);
        await runTransaction(fs, async t => { if ((await t.get(ref)).exists()) throw new Error('pris'); t.set(ref, { nom, pin: h, at: Date.now() }) });
        const me = { id, nom }; store.set(me); start(me);
      } catch (e) { busy(false); msg(e && e.message === 'pris' ? 'Ce prénom vient d’être pris : ajoute une initiale.' : 'Création impossible. Vérifie Internet et réessaie.') }
    };
  }

  const saved = store.get();
  if (saved && saved.id) {
    getDoc(doc(fs, 'comptes', saved.id)).then(s => s.exists() ? start({ id: saved.id, nom: s.data().nom }) : (store.del(), askName()))
      .catch(() => start(saved));
  } else askName();
}
