// Portal KC: ponte entre o portal e o Firebase (login com Google e banco de dados Firestore).
// O portal usa a mesma interface de antes (window.claude.use('db'), 'user', 'downloads');
// aqui ela passa a gravar no Firestore, protegido pelas regras do servidor.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, doc, getDoc, getDocs, setDoc, deleteDoc, collection, onSnapshot, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const DONO = "katelline.curvelo@consultoriakc.com";
const app = initializeApp(window.KC_FIREBASE_CONFIG || {});
const auth = getAuth(app);
let fs;
try { fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache() }); }
catch (e) { fs = initializeFirestore(app, { ignoreUndefinedProperties: true }); }
let EMAIL = null, NOMES = {};

// O Firestore não aceita lista dentro de lista: guardamos a lista interna como {_kcArr:[...]}.
function enc(v) {
  if (Array.isArray(v)) return v.map(x => Array.isArray(x) ? { _kcArr: enc(x) } : enc(x));
  if (v && typeof v === "object" && !(v instanceof Date) && !(v instanceof Timestamp) && v.constructor === Object) {
    const o = {}; for (const k in v) { if (v[k] !== undefined) o[k] = enc(v[k]); } return o;
  }
  return v;
}
function dec(v) {
  if (Array.isArray(v)) return v.map(dec);
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if (Object.keys(v).length === 1 && Array.isArray(v._kcArr)) return dec(v._kcArr);
    const o = {}; for (const k in v) { if (k === "_kcPor" || k === "_kcEm") continue; o[k] = dec(v[k]); } return o;
  }
  return v;
}

// Cache do que cada coleção já mostrou, para saber se um documento é novo ou existente.
const CACHE = {};
const NADA = { docs: [], metadata: { fromCache: false } };

function colRef(col) { return collection(fs, col); }
function docRef(path) { const [c, ...r] = path.split("/"); return doc(fs, c, r.join("/")); }

const dbShim = {
  collection(col) {
    return {
      onSnapshot(cb, err) {
        if (col === "acesso") { setTimeout(() => cb(NADA), 0); return () => {}; }
        return onSnapshot(colRef(col), { includeMetadataChanges: true }, snap => {
          const m = CACHE[col] || (CACHE[col] = {});
          snap.docs.forEach(d => { m[d.id] = d.data(); });
          cb({ docs: snap.docs.map(d => ({ id: d.id, data: () => dec(d.data()) })), metadata: { fromCache: snap.metadata.fromCache } });
        }, e => { if (err) err(e); });
      }
    };
  },
  doc(path) {
    const [col, id] = path.split("/");
    return {
      async set(data) {
        if (col === "acesso") return;
        const d = enc(Object.assign({}, data));
        if (col === "log") d.por = EMAIL;
        let atual = CACHE[col] && CACHE[col][id];
        if (atual === undefined) { try { const s = await getDoc(docRef(path)); atual = s.exists() ? s.data() : null; } catch (e) { atual = null; } }
        if (atual && atual._kcPor) { d._kcPor = atual._kcPor; d._kcEm = atual._kcEm; }
        else if (!atual) { d._kcPor = EMAIL; d._kcEm = serverTimestamp(); }
        await setDoc(docRef(path), d);
      },
      async delete() { await deleteDoc(docRef(path)); },
      onSnapshot(cb, err) {
        return onSnapshot(docRef(path), s => cb({ exists: s.exists(), data: () => (s.exists() ? dec(s.data()) : undefined) }), e => { if (err) err(e); });
      }
    };
  }
};

const userShim = {
  async id() { return EMAIL; },
  async me() { return { name: NOMES[EMAIL] || EMAIL }; },
  async profiles(ids) { const o = {}; ids.forEach(i => { o[i] = { name: NOMES[i] || "equipe" }; }); return o; },
  async can() { return true; }
};

const dlShim = {
  async save({ filename, data }) {
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    const a = document.createElement("a"); a.href = url; a.download = filename || "arquivo";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
};

window.claude = {
  async use(nome) {
    if (nome === "db") return dbShim;
    if (nome === "user") return userShim;
    if (nome === "downloads") return dlShim;
    return null; // assistente de IA e ditado: ainda não disponíveis no portal novo
  }
};

// Base de contatos, guardada em partes (cada documento do Firestore tem limite de tamanho).
window.__kcContatos = async () => {
  const s = await getDocs(colRef("contatos_base"));
  return s.docs.sort((a, b) => a.id.localeCompare(b.id)).flatMap(d => dec(d.data()).itens || []);
};

window.__kcSair = async () => { try { await signOut(auth); } finally { location.reload(); } };

const idDe = nome => String(nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().split(/\s+/)[0];

function telaLogin(msg) {
  $("#kcLoad").hidden = true;
  $("#kcGoogle").disabled = false;
  $("#kcErr").textContent = msg || "";
  ["ptLogin"].forEach(id => $("#" + id).classList.remove("hide"));
}

$("#kcGoogle").addEventListener("click", async () => {
  $("#kcErr").textContent = "";
  try {
    await setPersistence(auth, browserLocalPersistence);
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, p);
  } catch (e) { if (!e || e.code !== "auth/popup-closed-by-user") $("#kcErr").textContent = "Não foi possível entrar. Tente de novo."; }
});

let iniciado = false;
onAuthStateChanged(auth, async user => {
  if (!user) { telaLogin(); return; }
  if (iniciado) return;
  EMAIL = (user.email || "").toLowerCase();
  $("#kcLoad").hidden = false; $("#kcGoogle").disabled = true;
  try {
    const me = await getDoc(doc(fs, "usuarios", EMAIL));
    if (!me.exists() || me.data().ativo !== true) { await signOut(auth); telaLogin("Este e-mail não tem acesso ao portal. Fale com a Katelline."); return; }
    const souAdmin = me.data().papel === "admin" || EMAIL === DONO;
    const USERS = {};
    const addU = (email, u) => {
      const id = idDe(u.nome) || email; NOMES[email] = u.nome;
      USERS[id] = { nome: u.nome, papel: u.papel === "admin" ? "admin" : "equipe", ativo: u.ativo !== false, email,
        fin: !!(u.areas && u.areas.fin), jur: !!(u.areas && u.areas.jur), com: !!(u.areas && u.areas.com), bsc: !!(u.areas && u.areas.bsc) };
      return id;
    };
    const all = await getDocs(collection(fs, "usuarios")); all.docs.forEach(d => { if (d.data().ativo !== false) addU(d.id, d.data()); });
    const meuId = addU(EMAIL, me.data());
    window.__KC_USERS = USERS; window.__KC_ID = meuId; iniciado = true;
    const s = document.createElement("script"); s.src = "portal.js?v=5"; document.body.appendChild(s);
  } catch (e) { await signOut(auth); telaLogin("Não foi possível abrir o portal. Tente de novo."); }
});
