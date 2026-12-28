// Portal KC: login com Google, cadastro de pessoas e permissões por área.
// As permissões reais ficam nas regras do Firestore (servidor). A tela só reflete o que a pessoa pode ver.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, setPersistence, browserSessionPersistence } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, getDocs, collection, addDoc, query, orderBy, limit, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DONO = "katelline.curvelo@consultoriakc.com";

// Equipe inicial, cadastrada automaticamente no primeiro acesso da administradora.
const EQUIPE_INICIAL = [
  { email: "katelline.curvelo@consultoriakc.com", nome: "Katelline", papel: "admin", areas: { fin: true, jur: true, com: true, bsc: true } },
  { email: "pedro.silva@consultoriakc.com", nome: "Pedro", papel: "equipe", areas: { fin: true, jur: true, com: true, bsc: true } },
  { email: "adm@consultoriakc.com", nome: "Stefany", papel: "equipe", areas: { fin: false, jur: true, com: false, bsc: false } },
  { email: "juliana.andrade@consultoriakc.com", nome: "Juliana", papel: "equipe", areas: { fin: false, jur: false, com: false, bsc: false } }
];

const AREAS = [
  { id: "crm", nome: "CRM", txt: "Contatos, clientes, disparos e o histórico de relacionamento.", ic: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.3.2 3.9 1.8 4.5 4.8"/>' },
  { id: "fin", nome: "Financeiro", txt: "Fechamentos mensais, DRE, painel de indicadores e notas fiscais.", restrita: true, ic: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14.5h4"/>' },
  { id: "com", nome: "Comercial", txt: "Propostas, negociações e status, ligados ao CRM.", restrita: true, ic: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>' },
  { id: "jur", nome: "Jurídico", txt: "Contratos, minutas, assinaturas e calendário de renovações.", restrita: true, ic: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>' },
  { id: "bsc", nome: "Planejamento Estratégico", txt: "Plano por ano (2026 a 2030) e Balanced Scorecard ao vivo.", restrita: true, ic: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>' },
  { id: "pap", nome: "Minhas responsabilidades", txt: "O seu papel na KC, as suas ações e os rituais de que você participa.", ic: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10l1.5 1.5L13 8.5M8.5 15.5l1.5 1.5 3-3"/>' },
  { id: "bib", nome: "Biblioteca KC", txt: "Modelos no Canva: vagas, posts, mensagens, blog e outros materiais.", ic: '<rect x="4" y="3.5" width="4" height="17" rx="1"/><rect x="9.5" y="3.5" width="4" height="17" rx="1"/><path d="M15.5 5.2l3.6-1 2.6 15.6-3.6 1z"/>' },
  { id: "man", nome: "Manuais e Treinamentos", txt: "POPs, manuais de processo e trilhas de treinamento da equipe.", ic: '<path d="M4 5.5C6.5 4.3 9.3 4.3 12 6c2.7-1.7 5.5-1.7 8-.5V19c-2.5-1.2-5.3-1.2-8 .5-2.7-1.7-5.5-1.7-8-.5z"/><path d="M12 6v13.5"/>' }
];

function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.remove("hide"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.add("hide"), 3500); }
function show(v) { ["vLoad", "vLogin", "vHome", "vAdm"].forEach(id => $("#" + id).classList.toggle("hide", id !== v)); window.scrollTo(0, 0); }

const cfg = window.KC_FIREBASE_CONFIG || {};
if (!cfg.apiKey) {
  $("#vLoad").textContent = "Portal em configuração. Volte em instantes.";
  throw new Error("Configuração do Firebase ausente.");
}
const app = initializeApp(cfg);
const auth = getAuth(app);
const db = getFirestore(app);
let ME = null; // { email, nome, papel, areas, ativo }

const isAdmin = () => !!ME && (ME.papel === "admin" || ME.email === DONO);
const temArea = a => isAdmin() || !!(ME && ME.areas && ME.areas[a]);

async function registrar(acao, detalhe) {
  try { await addDoc(collection(db, "log"), { por: auth.currentUser.email.toLowerCase(), nome: ME ? ME.nome : "", acao, detalhe: detalhe || "", em: serverTimestamp() }); } catch (e) { /* registro é complementar */ }
}

async function semearEquipe() {
  const b = writeBatch(db);
  EQUIPE_INICIAL.forEach(u => b.set(doc(db, "usuarios", u.email), { nome: u.nome, papel: u.papel, areas: u.areas, ativo: true, criadoEm: serverTimestamp(), criadoPor: DONO }));
  await b.commit();
}

$("#btGoogle").addEventListener("click", async () => {
  $("#lgErr").textContent = "";
  try {
    await setPersistence(auth, browserSessionPersistence);
    const p = new GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, p);
  } catch (e) {
    if (e && e.code === "auth/popup-closed-by-user") return;
    $("#lgErr").textContent = "Não foi possível entrar. Tente de novo.";
  }
});

document.addEventListener("click", async e => {
  if (e.target.closest("[data-sair]")) { await registrar("Saiu do portal"); await signOut(auth); return; }
  if (e.target.closest("[data-home]")) { show("vHome"); return; }
  const c = e.target.closest("[data-area]");
  if (c) {
    const a = c.dataset.area;
    if (a === "adm") { if (isAdmin()) { show("vAdm"); renderAdm(); } return; }
    registrar("Abriu a área", a);
    toast("Esta área está sendo migrada para o portal novo.");
  }
});

onAuthStateChanged(auth, async user => {
  if (!user) { ME = null; show("vLogin"); return; }
  const email = (user.email || "").toLowerCase();
  try {
    let snap = await getDoc(doc(db, "usuarios", email));
    if (!snap.exists() && email === DONO) { await semearEquipe(); snap = await getDoc(doc(db, "usuarios", email)); }
    if (!snap.exists() || snap.data().ativo !== true) {
      await signOut(auth);
      show("vLogin");
      $("#lgErr").textContent = "Este e-mail não tem acesso ao portal. Fale com a Katelline.";
      return;
    }
    ME = Object.assign({ email }, snap.data());
    renderHome();
    show("vHome");
    registrar("Entrou no portal");
  } catch (err) {
    await signOut(auth);
    show("vLogin");
    $("#lgErr").textContent = "Este e-mail não tem acesso ao portal. Fale com a Katelline.";
  }
});

function renderHome() {
  $("#hello").textContent = "Olá, " + ME.nome + ". Entre na área que você vai acompanhar agora.";
  $("#whoName").textContent = ME.nome + (isAdmin() ? " · administradora" : "");
  const arr = AREAS.filter(a => !a.restrita || temArea(a.id));
  let h = arr.map(a => `<button class="card" type="button" data-area="${a.id}"><span class="badge">Em migração</span><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${a.ic}</svg></span><h3>${esc(a.nome)}</h3><p>${esc(a.txt)}</p></button>`).join("");
  if (isAdmin()) h += `<button class="card" type="button" data-area="adm"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9.5 12l1.8 1.8L15 10"/></svg></span><h3>Administração</h3><p>Pessoas com acesso, perfis, áreas e registro de acessos.</p></button>`;
  $("#cards").innerHTML = h;
}

// ---------- Administração
let USERS = [];
const NOMES_AREAS = { fin: "Financeiro", jur: "Jurídico", com: "Comercial", bsc: "Planejamento" };
async function renderAdm() {
  const us = await getDocs(collection(db, "usuarios"));
  USERS = us.docs.map(d => Object.assign({ email: d.id }, d.data())).sort((a, b) => a.nome.localeCompare(b.nome));
  $("#tbUsers").innerHTML = "<tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Áreas restritas</th><th>Situação</th><th></th></tr>" +
    USERS.map(u => {
      const ar = u.papel === "admin" ? "Todas" : (Object.keys(NOMES_AREAS).filter(k => u.areas && u.areas[k]).map(k => NOMES_AREAS[k]).join(", ") || "Só áreas comuns");
      return `<tr><td>${esc(u.nome)}</td><td><small>${esc(u.email)}</small></td><td>${u.papel === "admin" ? "Administradora" : "Equipe"}</td><td><small>${esc(ar)}</small></td><td><span class="tg ${u.ativo ? "on" : "off"}">${u.ativo ? "Ativo" : "Inativo"}</span></td><td><button class="ab" type="button" data-edit="${esc(u.email)}">Editar</button></td></tr>`;
    }).join("");
  try {
    const lg = await getDocs(query(collection(db, "log"), orderBy("em", "desc"), limit(30)));
    $("#tbLog").innerHTML = "<tr><th>Quando</th><th>Quem</th><th>O quê</th></tr>" + (lg.docs.map(d => {
      const x = d.data(); const t = x.em && x.em.toDate ? x.em.toDate().toLocaleString("pt-BR") : "";
      return `<tr><td><small>${esc(t)}</small></td><td>${esc(x.nome || x.por)}</td><td>${esc(x.acao)}${x.detalhe ? " <small>(" + esc(x.detalhe) + ")</small>" : ""}</td></tr>`;
    }).join("") || '<tr><td colspan="3"><small>Nenhum registro ainda.</small></td></tr>');
  } catch (e) { $("#tbLog").innerHTML = '<tr><td><small>Não foi possível carregar o registro.</small></td></tr>'; }
}

let editando = null;
function abrirUser(u) {
  editando = u ? u.email : null;
  $("#mTitle").textContent = u ? "Editar pessoa" : "Incluir pessoa";
  $("#uNome").value = u ? u.nome : "";
  $("#uEmail").value = u ? u.email : "";
  $("#uEmail").disabled = !!u;
  $("#uPapel").value = u ? u.papel : "equipe";
  const ar = (u && u.areas) || {};
  $("#aFin").checked = !!ar.fin; $("#aJur").checked = !!ar.jur; $("#aCom").checked = !!ar.com; $("#aBsc").checked = !!ar.bsc;
  $("#uAtivo").checked = u ? u.ativo !== false : true;
  $("#mUser").classList.remove("hide");
  $("#uNome").focus();
}
$("#btNovo").addEventListener("click", () => abrirUser(null));
$("#mCancel").addEventListener("click", () => $("#mUser").classList.add("hide"));
document.addEventListener("click", e => { const b = e.target.closest("[data-edit]"); if (b) abrirUser(USERS.find(u => u.email === b.dataset.edit)); });
$("#fUser").addEventListener("submit", async e => {
  e.preventDefault();
  const email = (editando || $("#uEmail").value).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("Confira o e-mail."); return; }
  if (email === DONO && (!$("#uAtivo").checked || $("#uPapel").value !== "admin")) { toast("A conta da Katelline continua sempre ativa e administradora."); return; }
  const dados = { nome: $("#uNome").value.trim(), papel: $("#uPapel").value, ativo: $("#uAtivo").checked,
    areas: { fin: $("#aFin").checked, jur: $("#aJur").checked, com: $("#aCom").checked, bsc: $("#aBsc").checked },
    alteradoEm: serverTimestamp(), alteradoPor: auth.currentUser.email.toLowerCase() };
  try {
    await setDoc(doc(db, "usuarios", email), dados, { merge: true });
    await registrar(editando ? "Editou acesso" : "Incluiu pessoa", email);
    $("#mUser").classList.add("hide");
    toast("Acesso salvo.");
    renderAdm();
  } catch (err) { toast("Não foi possível salvar."); }
});
