// Portal KC: confere as pastas do Drive a cada 15 minutos e avisa o portal dos arquivos novos.
// Roda no Google Apps Script da conta katelline.curvelo@consultoriakc.com (dona do projeto Firebase).
// Não copia arquivos: só grava nome, link e data no banco do portal (coleções drive_com e drive_fin).

const PROJETO = 'portal-kc-36af3';
const PASTAS = {
  com: '1pQ_4Pn7xMJzbZQ2C0wwy7sFGarJniKIa', // 5. MKT e Comercial / 8. Propostas Comerciais
  fin: '1nmrRmEu46oLKWSd1cnyDnyNDarhhbk-j'  // 6. Financeiro (Restrito) / 2. Notas Fiscais
};
const BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJETO + '/databases/(default)/documents/';

function sincronizar() {
  const props = PropertiesService.getScriptProperties();
  const agora = new Date();
  const token = ScriptApp.getOAuthToken();
  for (const area in PASTAS) {
    const chave = 'ultima_' + area;
    const ultima = props.getProperty(chave);
    if (!ultima) { props.setProperty(chave, agora.toISOString()); continue; } // primeira vez: só marca o ponto de partida
    const desde = new Date(ultima);
    const novos = [];
    listar(DriveApp.getFolderById(PASTAS[area]), '', desde, novos, 0);
    novos.forEach(f => gravar(token, 'drive_' + area, f));
    props.setProperty(chave, agora.toISOString());
  }
  gravarDoc(token, 'config/drive_sync', { em: { timestampValue: agora.toISOString() } });
}

function listar(pasta, caminho, desde, saida, nivel) {
  const arqs = pasta.getFiles();
  while (arqs.hasNext()) {
    const f = arqs.next();
    if (f.getLastUpdated() > desde || f.getDateCreated() > desde) {
      saida.push({ id: f.getId(), nome: f.getName(), link: f.getUrl(), mime: f.getMimeType(), pasta: caminho, criado: f.getDateCreated().toISOString() });
    }
  }
  if (nivel >= 4) return;
  const subs = pasta.getFolders();
  while (subs.hasNext()) { const s = subs.next(); listar(s, caminho ? caminho + ' / ' + s.getName() : s.getName(), desde, saida, nivel + 1); }
}

function gravar(token, colecao, f) {
  const doc = { fields: {
    nome: { stringValue: f.nome }, link: { stringValue: f.link }, mime: { stringValue: f.mime },
    pasta: { stringValue: f.pasta }, criadoNoDrive: { stringValue: f.criado }, status: { stringValue: 'novo' },
    sincronizadoEm: { stringValue: new Date().toISOString() } } };
  // Cria só se ainda não existir (código 409 = já avisado antes).
  UrlFetchApp.fetch(BASE + colecao + '?documentId=' + encodeURIComponent(f.id), {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(doc),
    headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
}

function gravarDoc(token, caminho, campos) {
  UrlFetchApp.fetch(BASE + caminho, {
    method: 'patch', contentType: 'application/json', payload: JSON.stringify({ fields: campos }),
    headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
}

// Rode uma vez para ligar a conferência automática a cada 15 minutos.
function ligar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(15).create();
  sincronizar();
}

// Uso da administradora: traz os arquivos dos últimos N dias (para conferir se está funcionando).
function trazerUltimosDias(n) {
  const props = PropertiesService.getScriptProperties();
  const d = new Date(Date.now() - (n || 7) * 86400000).toISOString();
  Object.keys(PASTAS).forEach(a => props.setProperty('ultima_' + a, d));
  sincronizar();
}
function trazerUltimos7Dias() { trazerUltimosDias(7); }
