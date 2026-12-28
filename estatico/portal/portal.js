
(function(){'use strict';
const $=s=>document.querySelector(s);
const HI=t=>`<button class="hi" type="button" aria-label="Ajuda" data-h="${esc(t)}">?</button>`;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SIT=['Cliente ativo','Ex-cliente','Prospect','Parceiro','Fornecedor','Colaborador','Cliente a confirmar','Contato','Lead frio','Inativo'];
const SITC={'Cliente ativo':'s-ativo','Ex-cliente':'s-ex','Prospect':'s-prosp','Parceiro':'s-parc','Fornecedor':'s-forn','Cliente a confirmar':'s-conf','Contato':'s-cont','Colaborador':'s-parc','Lead frio':'s-ex','Inativo':'s-ex'};
const SITCOL={'Cliente ativo':'var(--ok)','Ex-cliente':'var(--gray)','Prospect':'var(--brass)','Parceiro':'var(--blue)','Fornecedor':'var(--ink-3)','Cliente a confirmar':'var(--warn)','Contato':'var(--navy-2)','Colaborador':'#8B6BB1','Lead frio':'var(--line, #c9ccd3)','Inativo':'#9AA1AE'};
const TODAY=new Date();const iso=d=>d.toISOString().slice(0,10);
const fmt=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
const nfmt=n=>Number(n).toLocaleString('pt-BR');
const daysAgo=d=>d?Math.floor((TODAY-new Date(d+'T12:00:00'))/864e5):Infinity;
function deFromOrigem(o){o=o||'';if(/Gmail ADM/.test(o))return 'Gmail ADM';if(/Gmail pessoal/.test(o))return 'Gmail pessoal';if(/Gmail KC/.test(o))return 'Gmail KC';if(/WhatsApp/.test(o))return 'WhatsApp';return '';}

let BASE=[],REG={},DISP={},db=null,user=null,sample=null,me=null,names={},dl=null;
let C=[],byId={},byEmail={},byPhone={},quiet=false,CFG={};
let view='painel',page=0,selId=null,selDisp=null;

function toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('hide');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add('hide'),3200);}
function status(t){const e=$('#status');if(!t){e.classList.add('hide');return;}e.textContent=t;e.classList.remove('hide');}

// ---------- Portal: usuários e permissões
// Senhas guardadas só como hash (SHA-256 com sal). Acentos e maiúsculas da senha não fazem diferença.
const USERS=window.__KC_USERS||{};
const ALIAS={kate:'katelline',katelline:'katelline',kateline:'katelline',cateline:'katelline',catelline:'katelline',katellinecurvelo:'katelline',pedro:'pedro',stefany:'stefany',stefani:'stefany',stephanie:'stefany',stephany:'stefany',stefanie:'stefany',juliana:'juliana',ju:'juliana'};
const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
let LOGIN=null;const EXCL_MIN=15;
const isAdmin=()=>!!(LOGIN&&LOGIN.papel==='admin');
const AREAS=[['com','Comercial'],['fin','Financeiro'],['jur','Jurídico'],['bsc','Planejamento Estratégico']];
const temArea=k=>!!(LOGIN&&(LOGIN.id==='katelline'||LOGIN[k]===true));const temFin=()=>temArea('fin');
async function sha256(t){const b=new TextEncoder().encode(t);if(window.crypto&&crypto.subtle){const h=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}throw new Error('Navegador sem suporte a criptografia.');}
function sGet(k){try{return sessionStorage.getItem(k);}catch(e){return null;}}
function sSet(k,v){try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v);}catch(e){}}
function lev(a,b){const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[n];}
const sim=(a,b)=>{const L=Math.max(a.length,b.length);return L?1-lev(a,b)/L:1;};
// Corrigir grafia ou completar o nome é permitido; trocar por outro nome, não (exceto Katelline).
function nomeOk(antigo,novo){if(isAdmin())return true;const a=norm(antigo),b=norm(novo);if(!a||a===b)return true;if(!b)return false;if(sim(a,b)>=0.72)return true;const ta=a.split(/\s+/).filter(x=>x.length>1),tb=b.split(/\s+/);return ta.length>0&&ta.every(x=>tb.some(y=>sim(x,y)>=0.75));}
// Excluir: Katelline sempre; demais só o que cadastraram há menos de 15 minutos.
function podeExcluir(id){if(isAdmin())return true;const r=REG[id];if(!r||!r.novo||!LOGIN||r.criadoLogin!==LOGIN.id||!r.criadoEm)return false;return (Date.now()-new Date(r.criadoEm).getTime())<EXCL_MIN*60000;}
function prazoExcluir(id){const r=REG[id];if(!r||!r.criadoEm)return '';const t=new Date(new Date(r.criadoEm).getTime()+EXCL_MIN*60000);return String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0');}
function permTexto(){return isAdmin()?'Você entra como administradora: pode consultar, incluir, editar, inativar, excluir e reconfigurar o sistema.':'Você pode consultar, incluir, editar e inativar. Nome: só correção de grafia. Excluir: só o que você cadastrou, nos primeiros '+EXCL_MIN+' minutos.';}
function showPortal(which){if(LOGIN&&['crm','com','jur','bsc','bib','adm','fin','man'].includes(which))logAcesso(which);$('#ptMan').classList.toggle('hide',which!=='man');if(which==='man')loadMan();if(which==='com'&&temArea('com'))drvLoad('com');if(which==='fin'&&temArea('fin'))drvLoad('fin');$('#ptFin').classList.toggle('hide',which!=='fin');if(which==='fin'){loadFin();setTimeout(renderFin,0);}$('#ptBib').classList.toggle('hide',which!=='bib');$('#ptPap').classList.toggle('hide',which!=='pap');if(which==='pap')renderPap();if(which==='bib'){loadBib();setTimeout(renderBib,0);}if(which==='com')setTimeout(()=>comTab(cTab),0);$('#ptLogin').classList.toggle('hide',which!=='login');$('#ptHome').classList.toggle('hide',which!=='home');$('#ptAdm').classList.toggle('hide',which!=='adm');$('#ptBsc').classList.toggle('hide',which!=='bsc');$('#ptCom').classList.toggle('hide',which!=='com');$('#ptJur').classList.toggle('hide',which!=='jur');if(which==='com'||which==='jur'){loadNeg();renderNeg();}if(which==='bsc'){peWire();renderBsc();}if(which==='adm')renderAdm();$('#app').classList.toggle('hide',which!=='crm');$('#fab').classList.toggle('hide',which!=='crm');if(which!=='crm')$('#drw').classList.add('hide');}
function enterAs(id){LOGIN=Object.assign({id},getUser(id));$('#ptAdmCard').classList.toggle('hide',!isAdmin());$('#ptFinCard').classList.toggle('hide',!temArea('fin'));$('#ptJurCard').classList.toggle('hide',!temArea('jur'));$('#ptComCard').classList.toggle('hide',!temArea('com'));$('#ptBscCard').classList.toggle('hide',!temArea('bsc'));document.querySelectorAll('[data-log]').forEach(x=>x.classList.toggle('hide',!LOG_VE()));const nC=document.querySelectorAll('.pt-cards>.pt-card:not(.hide)').length;$('.pt-cards').classList.toggle('four',nC===4);sSet('kcLogin',id);$('#ptUser').textContent=LOGIN.nome;$('#ptHello').textContent='Olá, '+LOGIN.nome+'. Entre na área que você vai acompanhar agora.';$('#whoLogin').textContent=LOGIN.nome+(isAdmin()?' · administradora':'');$('#permTxt').textContent=permTexto();$('#permDrw').textContent=permTexto();const lk=document.querySelectorAll('[data-a=logo]');lk.forEach(x=>x.classList.toggle('hide',!isAdmin()));if(typeof sbAreas==='function')sbAreas();}
$('#lgEye').onclick=()=>{const i=$('#lgPass'),on=i.type==='password';i.type=on?'text':'password';const b=$('#lgEye');b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'Ocultar senha':'Mostrar senha');b.title=on?'Ocultar senha':'Mostrar senha';i.focus();};
$('#lgForm').addEventListener('submit',async e=>{e.preventDefault();const err=$('#lgErr');err.textContent='';const bt=$('#lgForm>button');bt.textContent='Entrando…';
 try{await loadAcc();const u=resolveLogin($('#lgUser').value);const U=u&&getUser(u);if(!U||!(await checkPass(u,$('#lgPass').value))){err.textContent='Usuário ou senha não conferem.';$('#lgPass').value='';return;}if(U.ativo===false){err.textContent='Este acesso está desativado. Fale com a Katelline.';$('#lgPass').value='';return;}
  $('#lgPass').value='';$('#lgPass').type='password';$('#lgEye').setAttribute('aria-pressed','false');enterAs(u);logEv('portal','Entrou no portal','','');showPortal('home');if(U.trocar)senhaModal(true);}catch(x){err.textContent=x.message||'Não foi possível entrar.';}finally{bt.textContent='Entrar';}});
document.addEventListener('click',e=>{if(e.target.closest('[data-sair]')){window.__kcSair();return;}
 if(e.target.closest('[data-home]')||e.target.closest('[data-home2]')){showPortal('home');return;}
 if(e.target.closest('[data-senha]')){senhaModal(false);return;}
 if(e.target.closest('#ptAdmCard')){if(isAdmin())location.href='admin.html';return;}
 if(e.target.closest('#ptBscCard')){if(temArea('bsc'))showPortal('bsc');return;}
 if(e.target.closest('#ptComCard')){if(temArea('com'))showPortal('com');return;}
 if(e.target.closest('#ptJurCard')){if(temArea('jur'))showPortal('jur');return;}
 if(e.target.closest('#ptFinCard')){if(temArea('fin'))showPortal('fin');return;}
 const lg=e.target.closest('[data-log]');if(lg){logModal(lg.dataset.log);return;}
 if(e.target.closest('#ptPapCard')){showPortal('pap');return;}if(e.target.closest('#ptBibCard')){showPortal('bib');return;}if(e.target.closest('#ptManCard')){showPortal('man');return;}
 const tb=e.target.closest('[data-tut]');if(tb){tutModal(tb.dataset.tut);return;}
 const so=e.target.closest('[data-soon]');if(so){toast(so.dataset.soon+': área em construção.');return;}
 if(e.target.closest('#ptCRM')){showPortal('crm');render();}});

// ---------- Acessos (senhas na base, troca e administração)
let ACC={},adb=null,accReady=null;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
function getUser(id){const b=USERS[id],a=ACC[id];if(!b&&!a)return null;const u=Object.assign({},b||{},a||{});delete u.h;delete u.h2;delete u.salt;return u;}
function userList(){return [...new Set(Object.keys(USERS).concat(Object.keys(ACC)))].map(id=>Object.assign({id},getUser(id))).filter(u=>u.nome).sort((a,b)=>(a.papel==='admin'?0:1)-(b.papel==='admin'?0:1)||a.nome.localeCompare(b.nome));}
function resolveLogin(t){const k=norm(t).replace(/\s+/g,'');if(!k)return null;if(ALIAS[k])return ALIAS[k];for(const u of userList())if(u.id===k||norm(u.nome).replace(/\s+/g,'')===k)return u.id;return null;}
async function pbkdf2(pw,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:150000},k,256));}
async function checkPass(id,pw){const a=ACC[id];if(a&&a.h2&&a.salt)return (await pbkdf2(norm(pw),a.salt))===a.h2;if(USERS[id])return (await sha256('kc-portal|'+id+'|'+norm(pw)))===USERS[id].h;return false;}
function loadAcc(){if(accReady)return accReady;accReady=new Promise(async res=>{let d=null;try{const cl=window.claude;if(cl&&cl.use)d=await cl.use('db');}catch(e){}adb=d;if(!d){res(false);return;}
 const t=setTimeout(()=>res(false),8000);
 d.collection('acesso').onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());ACC=n;clearTimeout(t);res(true);
  if(LOGIN){const u=getUser(LOGIN.id);if(!u||u.ativo===false){LOGIN=null;sSet('kcLogin',null);showPortal('login');$('#lgErr').textContent='Seu acesso foi desativado. Fale com a Katelline.';}else{enterAs(LOGIN.id);}}
  if(!$('#ptAdm').classList.contains('hide'))renderAdm();},()=>{clearTimeout(t);res(false);});});return accReady;}
async function setPass(id,pw,extra){if(!adb)throw new Error('Sem conexão com a base. Entre na sua conta Claude e tente de novo.');const salt=hex(crypto.getRandomValues(new Uint8Array(16)));const h2=await pbkdf2(norm(pw),salt);
 const cur=ACC[id]||{};const base=USERS[id]?{nome:USERS[id].nome,papel:USERS[id].papel,fin:!!USERS[id].fin,jur:!!USERS[id].jur,bsc:!!USERS[id].bsc,com:!!USERS[id].com}:{};const d=Object.assign({ativo:true},base,cur,{salt,h2,senhaEm:new Date().toISOString(),senhaPor:LOGIN?LOGIN.nome:null},extra||{});ACC[id]=d;await adb.doc('acesso/'+id).set(d);logEv('adm',LOGIN&&LOGIN.id===id?'Trocou a própria senha':'Redefiniu senha',d.nome||id,'');}
async function setAcc(id,fields){if(!adb)throw new Error('Sem conexão com a base.');const cur=ACC[id]||{};const base=USERS[id]?{nome:USERS[id].nome,papel:USERS[id].papel,fin:!!USERS[id].fin,jur:!!USERS[id].jur,bsc:!!USERS[id].bsc,com:!!USERS[id].com,ativo:true}:{};const d=Object.assign({},base,cur,fields,{alteradoEm:new Date().toISOString(),alteradoPor:LOGIN?LOGIN.nome:null});ACC[id]=d;await adb.doc('acesso/'+id).set(d);logEv('adm','Alterou acesso',d.nome||id,Object.keys(fields||{}).join(', '));}
function pwField(id,label,type){return `<label for="${id}">${label}</label><div class="pw"><input id="${id}" type="${type||'password'}" ${type&&type!=='password'?'':'autocomplete="new-password"'} required>${type&&type!=='password'?'':'<button type="button" data-eye="'+id+'" aria-label="Mostrar senha" aria-pressed="false">'+EYEI+'</button>'}</div>`;}
const EYEI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function modal(html,onOk,obrig,opt){opt=opt||{};const m=document.createElement('div');m.className='pwm'+(opt.wide?' wide':'');m.innerHTML='<form novalidate>'+html+'<div class="err" role="alert"></div><div class="row">'+(obrig?'':'<button type="button" class="ab" data-x>'+(opt.noOk?'Fechar':'Cancelar')+'</button>')+(opt.noOk?'':'<button type="submit" class="ab solid">'+(opt.ok||'Salvar')+'</button>')+'</div></form>';
 const f=m.querySelector('form'),er=m.querySelector('.err');
 m.addEventListener('click',e=>{const b=e.target.closest('[data-eye]');if(b){const i=m.querySelector('#'+b.dataset.eye),on=i.type==='password';i.type=on?'text':'password';b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'Ocultar senha':'Mostrar senha');return;}if(e.target.closest('[data-x]')||(!obrig&&e.target===m))m.remove();});
 f.onsubmit=async e=>{e.preventDefault();er.textContent='';const sb=f.querySelector('[type=submit]');sb.disabled=true;sb.textContent='Salvando…';try{const r=await onOk(f);if(r){er.textContent=r;return;}m.remove();}catch(x){er.textContent=x.message||'Não foi possível salvar.';}finally{sb.disabled=false;sb.textContent=opt.ok||'Salvar';}};
 document.body.appendChild(m);if(opt.after)opt.after(m);setTimeout(()=>{const i=f.querySelector('input,select');if(i&&!opt.noOk)i.focus();},30);return m;}
const novaOk=(a,b)=>a.length<8?'A nova senha precisa ter pelo menos 8 caracteres.':(a!==b?'A confirmação não confere com a nova senha.':'');
function senhaModal(obrig){if(!LOGIN)return;
 modal(`<h3>${obrig?'Crie sua senha pessoal':'Trocar senha'}</h3><p>${obrig?'A senha que você recebeu é provisória. Escolha uma senha só sua para continuar.':'A nova senha vale a partir do próximo acesso.'} Use pelo menos 8 caracteres.</p>`+pwField('sAtual',obrig?'Senha provisória':'Senha atual')+pwField('sNova','Nova senha')+pwField('sConf','Confirme a nova senha'),
 async f=>{const a=f.querySelector('#sAtual').value,n=f.querySelector('#sNova').value,c=f.querySelector('#sConf').value;await loadAcc();
  if(!(await checkPass(LOGIN.id,a)))return 'A senha atual não confere.';const v=novaOk(n,c);if(v)return v;if(norm(n)===norm(a))return 'A nova senha precisa ser diferente da atual.';
  await setPass(LOGIN.id,n,{trocar:false});toast('Senha alterada.');},obrig);}
// ---------- Planejamento Estratégico e Balanced Scorecard
const PE_ANOS=['2026','2027','2028','2029','2030'];
const PERSP=[['fin','Financeira','Como somos vistos pelos acionistas?'],['cli','Clientes','Como os clientes nos veem?'],['pro','Processos internos','Em que devemos nos destacar?'],['apr','Aprendizado e crescimento','Podemos continuar a melhorar e a gerar valor?']];
const PNOME=Object.fromEntries(PERSP.map(p=>[p[0],p[1]]));
const ISTAT=['Não iniciado','Em andamento','Atrasado','Concluído'];
const ITIPO=['Projeto','Ação'];
let PEO={},PEI={},PEK={},PEA={},peOn=false,peTab='bsc',bscY=String(Math.min(2030,Math.max(2026,TODAY.getFullYear()))),PF2={persp:'',status:'',owner:''},peHist=[],pePend=[],peAtt=[];
function loadPE(){if(peOn)return Promise.resolve();return loadAcc().then(()=>{if(!adb||peOn)return;peOn=true;
 for(const [col,set] of [['pe_obj',v=>PEO=v],['pe_ini',v=>PEI=v],['pe_okr',v=>PEK=v],['pe_ano',v=>PEA=v]].concat(Object.keys(PEX).map(c=>[c,v=>PEX[c]=v])))adb.collection(col).onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());set(n);if(!$('#ptBsc').classList.contains('hide'))renderBsc();if(!$('#ptPap').classList.contains('hide'))renderPap();},()=>{});});}
async function savePE(col,id,d){if(!adb)throw new Error('Sem conexão com a base. Entre na sua conta Claude e tente de novo.');if(!temArea('bsc'))throw new Error('Sem permissão para editar o planejamento.');const nd=Object.assign({},d,stampN());PEC()[col][id]=nd;await adb.doc(col+'/'+id).set(nd);logEv('bsc','Alterou '+PELAB[col],nd.titulo||nd.texto||nd.item||nd.nome||nd.cod||id,nd.status||'');}
async function delPE(col,id){if(!adb)throw new Error('Sem conexão com a base.');const _o=PEC()[col][id]||{};logEv('bsc','Excluiu '+PELAB[col],_o.titulo||_o.texto||_o.item||_o.nome||_o.cod||id,'');delete PEC()[col][id];await adb.doc(col+'/'+id).delete();}
const objL=()=>Object.entries(PEO).map(([id,o])=>Object.assign({id},o)).sort((a,b)=>PERSP.findIndex(p=>p[0]===a.persp)-PERSP.findIndex(p=>p[0]===b.persp)||(a.ordem||0)-(b.ordem||0));
const iniL=()=>Object.entries(PEI).map(([id,o])=>Object.assign({id},o));
const okrL=()=>Object.entries(PEK).map(([id,o])=>Object.assign({id},o)).sort((a,b)=>(a.ano-b.ano)||(a.tri-b.tri)||String(a.cod).localeCompare(String(b.cod),'pt',{numeric:true}));
const numBR=(v,t)=>v==null||v===''?'':t==='moeda'?money(v):Number(v).toLocaleString('pt-BR');
const metaTxt=(ind,a)=>{const m=(ind.metas||{})[a];return m==null||m===''?'':ind.tipo==='marco'?String(m):numBR(m,ind.tipo);};
// fração do ano já percorrida (para indicadores acumulados)
function ritmo(a){const y=+a,now=TODAY.getFullYear();if(y<now)return 1;if(y>now)return 0;const s=new Date(y,0,1),e=new Date(y+1,0,1);return Math.max(.02,(TODAY-s)/(e-s));}
// avaliação de um indicador num ano: {pct (0..1, para média), farol, txt}
function avalia(ind,a){const m=(ind.metas||{})[a];
 if(ind.tipo==='marco'){if(m==null||m==='')return null;const s=(ind.status||{})[a]||'Não iniciado';return {pct:s==='Concluído'?1:s==='Em andamento'?.5:0,farol:s==='Concluído'?'ok':s==='Atrasado'?'no':s==='Em andamento'?'go':'',txt:s};}
 if(m==null||m==='')return null;const r=(ind.real||{})[a];if(r==null||r==='')return {pct:0,farol:'',txt:'Sem medição',sem:true};
 const mn=Number(m),rn=Number(r);let pct=mn===0?(rn<=0?1:0):rn/mn;if(mn===0&&/headcount/i.test(ind.nome))pct=1;pct=Math.max(0,pct);
 const esp=ind.acum?ritmo(a):1;const rel=esp?pct/esp:pct;
 return {pct:Math.min(1,pct),farol:pct>=1||rel>=1?'ok':rel>=.7?'go':'no',txt:pct>=1?'Meta atingida':rel>=1?'No ritmo':rel>=.7?'Atenção':'Abaixo do ritmo'};}
function scoreObj(o,a){const v=(o.indicadores||[]).map(i=>avalia(i,a)).filter(Boolean);return v.length?v.reduce((s,x)=>s+x.pct,0)/v.length:null;}
const pctTxt=v=>v==null?'–':Math.round(v*100)+'%';
const owners=s=>String(s||'').split(/\s*(?:,|;|\be\b|\/)\s*/i).map(x=>x.trim()).filter(Boolean);
function renderBsc(){if(!temArea('bsc')){showPortal('home');return;}loadPE();
 document.querySelectorAll('[data-pe-tab]').forEach(b=>{const on=b.dataset.peTab===peTab;b.classList.toggle('solid',on);b.setAttribute('aria-selected',on);});
 $('#peBody').innerHTML=peTab==='bsc'?bscDash():peTab==='rotina'?peRotina():peAno(peTab);}
// ----- Dashboard
function bscDash(){const a=bscY,O=objL(),I=iniL().filter(x=>String(x.ano)===a),K=okrL().filter(x=>String(x.ano)===a);
 const objOk=o=>!PF2.persp||o.persp===PF2.persp;
 const ofI=x=>{const o=PEO[x.objId];return !PF2.persp||(o&&o.persp===PF2.persp);};
 const KR=K.flatMap(k=>(k.krs||[]).map((r,ix)=>Object.assign({okr:k,ix},r)));
 const krF=KR.filter(r=>(!PF2.status||r.status===PF2.status)&&(!PF2.owner||owners(r.owner).includes(PF2.owner)));
 const iF=I.filter(x=>ofI(x)&&(!PF2.status||x.status===PF2.status)&&(!PF2.owner||owners(x.owner).includes(PF2.owner)));
 const OF=O.filter(objOk);const inds=OF.flatMap(o=>(o.indicadores||[]).map(i=>avalia(i,a)).filter(Boolean));const med=inds.filter(x=>!x.sem);
 const sc=OF.map(o=>scoreObj(o,a)).filter(v=>v!=null);const geral=sc.length?sc.reduce((s,v)=>s+v,0)/sc.length:null;
 const yrs=PE_ANOS.map(y=>`<button class="ab${y===a?' solid':''}" type="button" data-bsc-y="${y}">${y}</button>`).join('');
 const chips=[];if(PF2.persp)chips.push(['persp','Perspectiva',PNOME[PF2.persp]]);if(PF2.status)chips.push(['status','Status',PF2.status]);if(PF2.owner)chips.push(['owner','Responsável',PF2.owner]);
 let h=`<div class="pe-bar"><div><span class="pe-lb">Ano do painel</span>${yrs}</div><div>${chips.map(c=>`<button class="pe-chip" type="button" data-pf2-x="${c[0]}" title="Remover filtro">${esc(c[1])}: <b>${esc(c[2])}</b> ×</button>`).join('')}${chips.length?'<button class="pt-link" type="button" data-pf2-clear>Limpar filtros</button>':'<small class="pe-hint">Clique em uma perspectiva, status ou responsável para filtrar tudo.</small>'}</div></div>`;
 h+=`<div class="kp4"><div><b>${pctTxt(geral)}</b><small>atingimento médio dos objetivos em ${a}</small></div><div><b>${med.filter(x=>x.farol==='ok').length} de ${inds.length}</b><small>indicadores na meta ou no ritmo${inds.length-med.length?' · '+(inds.length-med.length)+' sem medição':''}</small></div><div><b>${iF.filter(x=>x.status==='Concluído').length} de ${iF.length}</b><small>projetos e ações concluídos</small></div><div><b>${krF.filter(r=>r.status==='Concluído').length} de ${krF.length}</b><small>KRs concluídos (OKRs de ${a})</small></div></div>`;
 // perspectivas
 h+=`<div class="pe-p4">${PERSP.map(([k,n,q])=>{const os=O.filter(o=>o.persp===k);const v=os.map(o=>scoreObj(o,a)).filter(x=>x!=null);const s=v.length?v.reduce((x,y)=>x+y,0)/v.length:null;
  return `<button type="button" class="pe-pc${PF2.persp===k?' on':''}${PF2.persp&&PF2.persp!==k?' dim':''}" data-pf2-persp="${k}" title="Filtrar por ${esc(n)}"><small>${esc(q)}</small><b>${esc(n)}</b><span class="pe-big">${pctTxt(s)}</span><span class="pe-prog"><i style="width:${Math.round((s||0)*100)}%"></i></span><small>${os.length} objetivo(s)</small></button>`;}).join('')}</div>`;
 // status de iniciativas e KRs (barras clicáveis)
 const stBars=(L,tit)=>{const tot=L.length||1;return `<div class="pe-card"><h3>${tit}</h3>${ISTAT.map(s=>{const n=L.filter(x=>x.status===s).length;return `<button type="button" class="pe-row${PF2.status===s?' on':''}" data-pf2-status="${esc(s)}" title="${esc(s)}: ${n}"><span>${esc(s)}</span><span class="pe-hb"><i class="${stCls2(s)}" style="width:${Math.round(n/tot*100)}%"></i></span><b>${n}</b></button>`;}).join('')}</div>`;};
 const own={};KR.filter(r=>!PF2.status||r.status===PF2.status).forEach(r=>owners(r.owner).forEach(p=>{own[p]=own[p]||{t:0,c:0};own[p].t++;if(r.status==='Concluído')own[p].c++;}));
 I.filter(x=>ofI(x)&&(!PF2.status||x.status===PF2.status)).forEach(x=>owners(x.owner).forEach(p=>{own[p]=own[p]||{t:0,c:0};own[p].t++;if(x.status==='Concluído')own[p].c++;}));
 const oL=Object.entries(own).sort((x,y)=>y[1].t-x[1].t);const om=Math.max(1,...oL.map(x=>x[1].t));
 h+=`<div class="pe-g3">${stBars(I.filter(ofI),'Projetos e ações de '+a)}${stBars(KR.filter(r=>!PF2.owner||owners(r.owner).includes(PF2.owner)),'KRs dos OKRs de '+a)}<div class="pe-card"><h3>Entregas por responsável</h3>${oL.length?oL.map(([p,v])=>`<button type="button" class="pe-row${PF2.owner===p?' on':''}" data-pf2-owner="${esc(p)}" title="${esc(p)}: ${v.c} concluída(s) de ${v.t}"><span>${esc(p)}</span><span class="pe-hb"><i class="st-c" style="width:${Math.round(v.c/om*100)}%"></i><i class="st-r" style="width:${Math.round((v.t-v.c)/om*100)}%"></i></span><b>${v.c}/${v.t}</b></button>`).join('')+'<small class="pe-hint">Verde: concluídas. Cinza: em aberto.</small>':'<small class="pe-hint">Sem responsáveis definidos neste ano.</small>'}</div></div>`;
 // objetivos e indicadores
 h+=`<div class="adm-box"><h2>Objetivos e indicadores de ${a}</h2><p class="pt-s">Meta do ano, último resultado e farol. Clique em Atualizar para registrar o realizado.</p>${OF.length?`<div style="overflow:auto"><table class="adm-t"><tr><th>Perspectiva</th><th>Objetivo</th><th>Indicador</th><th>Meta ${a}</th><th>Realizado</th><th>Atingimento</th><th></th></tr>${OF.map(o=>(o.indicadores||[]).filter(i=>metaTxt(i,a)).map(i=>{const v=avalia(i,a);const r=i.tipo==='marco'?'':numBR((i.real||{})[a],i.tipo);
   return `<tr><td><small>${esc(PNOME[o.persp]||'')}</small></td><td>${esc(o.titulo)}</td><td>${esc(i.nome)}${i.acum?' <small>(acumulado no ano)</small>':''}${i.resp||i.freq?`<br><small class="pe-hint">${esc([i.resp,i.freq].filter(Boolean).join(' · '))}</small>`:''}${i.nota?`<br><small class="pe-hint">${esc(i.nota)}</small>`:''}</td><td>${esc(metaTxt(i,a))}</td><td>${esc(r)}${(i.medicoes||[]).length?`<br><small>em ${fmt((i.medicoes.slice(-1)[0]||{}).data||'')}</small>`:''}</td><td>${i.tipo==='marco'?'':`<span class="pe-hb sm"><i class="${v.farol?'f-'+v.farol:''}" style="width:${Math.round(v.pct*100)}%"></i></span> `}<span class="st ${v.farol}">${esc(v.txt)}</span></td><td><button class="ab" type="button" data-pe-med="${esc(o.id)}|${esc(i.id)}|${a}">Atualizar</button></td></tr>`;}).join('')).join('')||`<tr><td colspan="7"><small>Nenhuma meta definida para ${a}. Defina as metas na aba ${a}.</small></td></tr>`}</table></div>`:'<p class="pe-hint">Sem objetivos cadastrados.</p>'}</div>`;
 // listas filtradas
 h+=`<div class="pe-g2"><div class="adm-box"><h2>Projetos e ações</h2><p class="pt-s">${iF.length} item(ns) com os filtros atuais.</p>${iniTable(iF,false)}</div><div class="adm-box"><h2>KRs</h2><p class="pt-s">${krF.length} item(ns) com os filtros atuais.</p>${krF.length?`<table class="adm-t">${krF.map(r=>`<tr><td><small>${esc(r.okr.cod)} · ${r.okr.tri}º tri</small><br>${esc(r.texto)}</td><td><small>${esc(r.owner||'')}</small></td><td>${stSel('kr',r.okr.id+'|'+r.ix,r.status)}</td></tr>`).join('')}</table>`:'<small class="pe-hint">Nenhum KR com estes filtros.</small>'}</div></div>`;
 {const mc=matChart();if(mc)h+=`<div class="adm-box"><h2>Maturidade por setor</h2><p class="pt-s">Detalhes de cada setor na aba Setores e rotina.</p>${mc}</div>`;}
 return h;}
const stCls2=s=>s==='Concluído'?'st-c':s==='Atrasado'?'st-a':s==='Em andamento'?'st-e':'st-n';
function stSel(k,id,v){return `<select class="pe-sel ${stCls2(v)}" data-pe-st="${k}|${esc(id)}" aria-label="Status">${ISTAT.map(s=>`<option${s===v?' selected':''}>${esc(s)}</option>`).join('')}</select>`;}
function iniTable(L,edit){if(!L.length)return '<small class="pe-hint">Nenhum projeto ou ação.</small>';L=L.slice().sort((a,b)=>(a.ano-b.ano)||a.tipo.localeCompare(b.tipo)||String(a.texto).localeCompare(String(b.texto)));
 return `<div style="overflow:auto"><table class="adm-t"><tr><th>Tipo</th><th>Descrição</th><th>Objetivo</th><th>Responsável</th><th>Prazo</th><th>Status</th>${edit?'<th></th>':''}</tr>${L.map(x=>{const o=PEO[x.objId];return `<tr><td><small>${esc(x.tipo)}</small></td><td>${esc(x.texto)}${iniMeta(x)}</td><td><small>${esc(o?o.titulo:'')}</small></td><td><small>${esc(x.owner||'')}</small></td><td><small>${x.prazo?fmt(x.prazo):esc(x.prazoTxt||'')}</small></td><td>${stSel('ini',x.id,x.status||'Não iniciado')}</td>${edit?`<td><button class="ab" type="button" data-pe-ini="${esc(x.id)}">Editar</button></td>`:''}</tr>`;}).join('')}</table></div>`;}
// ----- Plano do ano
function peAno(a){const O=objL(),I=iniL().filter(x=>String(x.ano)===a),K=okrL().filter(x=>String(x.ano)===a),nota=(PEA[a]||{}).texto||'';
 const temMeta=O.some(o=>(o.indicadores||[]).some(i=>metaTxt(i,a)));
 let h=`<div class="adm-box"><div class="pe-hd"><div><h2>Planejamento Estratégico ${a}</h2><p class="pt-s">${temMeta||I.length||K.length?'Objetivos, metas, projetos, ações e OKRs do ano.':'Ainda sem metas, projetos ou OKRs para '+a+'. Use os botões abaixo ou a caixa de comandos.'}</p></div><div><button class="ab" type="button" data-pe-nota="${a}">Editar diretrizes</button></div></div>
 <h4 class="pe-h4">Diretrizes e notas</h4>${nota?`<div class="pe-nota">${esc(nota).replace(/\n/g,'<br>')}</div>`:'<small class="pe-hint">Sem diretrizes registradas para este ano.</small>'}${(PEA[a]||{}).updatedLogin?`<small class="pe-hint">Atualizado por ${esc(PEA[a].updatedLogin)} em ${fmt((PEA[a].updatedAt||'').slice(0,10))}</small>`:''}</div>`;
 h+=balSec(a)+decSec(a);
 h+=`<div class="adm-box"><div class="pe-hd"><div><h2>Objetivos e metas de ${a}</h2><p class="pt-s">Os objetivos valem para todos os anos; cada ano tem a sua meta.</p></div><div><button class="ab solid" type="button" data-pe-obj="">Novo objetivo</button></div></div>
 ${PERSP.map(([k,n,q])=>{const os=O.filter(o=>o.persp===k);return `<h4 class="pe-h4">${esc(n)} <small>${esc(q)}</small></h4>${os.length?`<table class="adm-t pe-ot"><colgroup><col style="width:32%"><col style="width:32%"><col style="width:16%"><col style="width:12%"><col style="width:8%"></colgroup><tr><th>Objetivo</th><th>Indicador</th><th>Meta ${a}</th><th>Realizado</th><th></th></tr>${os.map(o=>{const L=o.indicadores||[];return (L.length?L:[{}]).map((i,ix)=>`<tr>${ix===0?`<td rowspan="${Math.max(1,L.length)}"><b>${esc(o.titulo)}</b></td>`:''}<td>${esc(i.nome||'')}${i.nota?`<br><small class="pe-hint">${esc(i.nota)}</small>`:''}</td><td>${esc(i.id?metaTxt(i,a)||'a definir':'')}</td><td>${i.id&&metaTxt(i,a)?(i.tipo==='marco'?`<span class="st ${(avalia(i,a)||{}).farol||''}">${esc((i.status||{})[a]||'Não iniciado')}</span>`:esc(numBR((i.real||{})[a],i.tipo)||'–')):''}</td>${ix===0?`<td rowspan="${Math.max(1,L.length)}" style="white-space:nowrap"><button class="ab" type="button" data-pe-obj="${esc(o.id)}">Editar</button></td>`:''}</tr>`).join('');}).join('')}</table>`:'<small class="pe-hint">Nenhum objetivo nesta perspectiva.</small>'}`;}).join('')}</div>`;
 h+=`<div class="adm-box"><div class="pe-hd"><div><h2>Projetos e ações de ${a}</h2><p class="pt-s">Projetos são estruturantes; ações são entregas pontuais. Mude o status direto na lista.</p></div><div><button class="ab solid" type="button" data-pe-ini="" data-ano="${a}">Novo projeto ou ação</button></div></div>${iniTable(I,true)}</div>`;
 h+=`<div class="adm-box"><div class="pe-hd"><div><h2>OKRs de ${a}</h2><p class="pt-s">Objetivos trimestrais com seus resultados-chave (KRs).</p></div><div><button class="ab solid" type="button" data-pe-okr="" data-ano="${a}">Novo OKR</button></div></div>
 ${K.length?[1,2,3,4].filter(t=>K.some(k=>k.tri==t)).map(t=>`<h4 class="pe-h4">${t}º trimestre</h4><div class="pe-okrs">${K.filter(k=>k.tri==t).map(k=>{const n=(k.krs||[]).length,c=(k.krs||[]).filter(r=>r.status==='Concluído').length;return `<div class="pe-okr"><div class="pe-hd"><b>${esc(k.cod)} · ${esc(k.titulo)}</b><button class="ab" type="button" data-pe-okr="${esc(k.id)}">Editar</button></div><span class="pe-hb"><i class="st-c" style="width:${n?Math.round(c/n*100):0}%"></i></span><small class="pe-hint">${c} de ${n} KRs concluídos</small><table class="adm-t">${(k.krs||[]).map((r,ix)=>`<tr><td>${esc(r.texto)}</td><td><small>${esc(r.owner||'')}</small></td><td>${stSel('kr',k.id+'|'+ix,r.status||'Não iniciado')}</td></tr>`).join('')}</table></div>`;}).join('')}</div>`).join(''):'<small class="pe-hint">Nenhum OKR para este ano.</small>'}</div>`;
 h+=ideiaSec(a);
 return h;}
// ----- Modais de edição
const pfld=(lab,html)=>`<div class="fld"><label>${lab}</label>${html}</div>`;
function objModal(id){const o=id?PEO[id]:{persp:'fin',titulo:'',indicadores:[]};const inds=JSON.parse(JSON.stringify(o.indicadores||[]));
 const indRow=(i,ix)=>`<div class="pe-ir" data-ix="${ix}"><div class="g2f">${pfld('Indicador',`<input data-k="nome" value="${esc(i.nome||'')}">`)}${pfld('Tipo',`<select data-k="tipo">${[['num','Número'],['moeda','Valor (R$)'],['marco','Entrega (marco)']].map(([v,t])=>`<option value="${v}"${i.tipo===v?' selected':''}>${t}</option>`).join('')}</select>`)}</div>
  <label class="pe-ck"><input type="checkbox" data-k="acum"${i.acum?' checked':''}> Acumula ao longo do ano (conta entregas; o farol considera o ritmo do ano)</label><div class="g2f">${pfld('Responsável',`<input data-k="resp" value="${esc(i.resp||'')}">`)}${pfld('Frequência de medição',`<input data-k="freq" value="${esc(i.freq||'')}">`)}</div>${pfld('Nota',`<input data-k="nota" value="${esc(i.nota||'')}">`)}
  <div class="pe-m5">${PE_ANOS.map(y=>pfld('Meta '+y,`<input data-meta="${y}" value="${esc((i.metas||{})[y]==null?'':(i.metas||{})[y])}">`)).join('')}</div><label class="pe-ck"><input type="checkbox" data-k="rm"> Remover este indicador</label></div>`;
 modal(`<h3>${id?'Editar objetivo':'Novo objetivo'}</h3><p>Metas em número para Número e Valor (ex.: 15000). Para Entrega, descreva o que será entregue no ano.</p>
 ${pfld('Perspectiva',`<select id="oP">${PERSP.map(p=>`<option value="${p[0]}"${o.persp===p[0]?' selected':''}>${p[1]}</option>`).join('')}</select>`)}${pfld('Objetivo',`<input id="oT" value="${esc(o.titulo)}">`)}
 <div id="oInds">${inds.map(indRow).join('')}</div><button type="button" class="ab" id="oAdd">+ Indicador</button>${id?' <button type="button" class="ab" id="oDel">Excluir objetivo</button>':''}`,
 async f=>{const t=f.querySelector('#oT').value.trim();if(!t)return 'Informe o objetivo.';const out=[];
  f.querySelectorAll('.pe-ir').forEach(r=>{if(r.querySelector('[data-k=rm]').checked)return;const ix=+r.dataset.ix;const b=inds[ix]||{};const nome=r.querySelector('[data-k=nome]').value.trim();if(!nome)return;const tipo=r.querySelector('[data-k=tipo]').value;const metas={};
   r.querySelectorAll('[data-meta]').forEach(m=>{const v=m.value.trim();if(!v)return;metas[m.dataset.meta]=tipo==='marco'?v:(parseMoney(v)!=null?parseMoney(v):v);});
   out.push(Object.assign({real:{},status:{},medicoes:[]},b,{id:b.id||'i'+Date.now().toString(36)+ix,nome,tipo,acum:r.querySelector('[data-k=acum]').checked,metas,resp:r.querySelector('[data-k=resp]').value.trim(),freq:r.querySelector('[data-k=freq]').value.trim(),nota:r.querySelector('[data-k=nota]').value.trim()}));});
  const persp=f.querySelector('#oP').value;const nid=id||negId('o');const ordem=id?o.ordem:(objL().filter(x=>x.persp===persp).length+1);
  await savePE('pe_obj',nid,Object.assign({},o,{persp,titulo:t,ordem,indicadores:out},id?{}:{criadoLogin:LOGIN.nome,criadoEm:new Date().toISOString()}));renderBsc();toast('Objetivo salvo.');},false,{wide:true,after:m=>{
  m.querySelector('#oAdd').onclick=()=>{inds.push({});const d=document.createElement('div');d.innerHTML=indRow({},inds.length-1);m.querySelector('#oInds').appendChild(d.firstElementChild);};
  const del=m.querySelector('#oDel');if(del)del.onclick=async()=>{if(!confirm('Excluir o objetivo “'+o.titulo+'” e seus indicadores? Projetos e ações ligados a ele continuam na lista.'))return;await delPE('pe_obj',id);m.remove();renderBsc();toast('Objetivo excluído.');};}});}
function medModal(oid,iid,a){const o=PEO[oid];if(!o)return;const i=(o.indicadores||[]).find(x=>x.id===iid);if(!i)return;
 modal(`<h3>Atualizar resultado</h3><p><b>${esc(i.nome)}</b><br>Meta ${a}: ${esc(metaTxt(i,a)||'a definir')}${i.acum?'. Informe o acumulado do ano até agora.':''}</p>
 ${i.tipo==='marco'?pfld('Status da entrega',`<select id="mV">${ISTAT.map(s=>`<option${((i.status||{})[a]||'Não iniciado')===s?' selected':''}>${s}</option>`).join('')}</select>`):pfld('Realizado'+(i.tipo==='moeda'?' (R$)':''),`<input id="mV" inputmode="decimal" value="${esc((i.real||{})[a]==null?'':(i.real||{})[a])}">`)}
 ${pfld('Data da medição',`<input id="mD" type="date" value="${iso(TODAY)}">`)}${pfld('Observação',`<input id="mO" placeholder="opcional">`)}
 ${(i.medicoes||[]).length?`<p>Histórico: ${i.medicoes.slice(-6).reverse().map(x=>`${fmt(x.data)} ${esc(x.ano)}: ${esc(i.tipo==='marco'?x.valor:numBR(x.valor,i.tipo))} (${esc(x.por||'')})`).join(' · ')}</p>`:''}`,
 async f=>{const raw=f.querySelector('#mV').value;const v=i.tipo==='marco'?raw:parseMoney(raw);if(i.tipo!=='marco'&&v==null)return 'Informe um número.';
  const r=regResultado(o,iid,a,v,f.querySelector('#mD').value||iso(TODAY),f.querySelector('#mO').value);await savePE('pe_obj',oid,r);renderBsc();toast('Resultado registrado.');},false,{ok:'Registrar'});}
function regResultado(o,iid,a,v,data,obs){const n=JSON.parse(JSON.stringify(o));const i=n.indicadores.find(x=>x.id===iid);a=String(a);
 if(i.tipo==='marco'){i.status=i.status||{};i.status[a]=v;}else{i.real=i.real||{};i.real[a]=Number(v);}
 i.medicoes=(i.medicoes||[]).concat([{ano:a,valor:v,data:data||iso(TODAY),obs:obs||'',por:LOGIN?LOGIN.nome:null,em:new Date().toISOString()}]).slice(-60);return n;}
function iniModal(id,ano){const x=id?PEI[id]:{tipo:'Ação',ano:+ano||+bscY,texto:'',owner:'',status:'Não iniciado',objId:''};
 modal(`<h3>${id?'Editar projeto ou ação':'Novo projeto ou ação'}</h3>${pfld('Descrição',`<textarea id="iT">${esc(x.texto)}</textarea>`)}
 <div class="g2f">${pfld('Tipo',`<select id="iK">${ITIPO.map(t=>`<option${x.tipo===t?' selected':''}>${t}</option>`).join('')}</select>`)}${pfld('Ano',`<select id="iA">${PE_ANOS.map(y=>`<option${String(x.ano)===y?' selected':''}>${y}</option>`).join('')}</select>`)}</div>
 ${pfld('Objetivo',`<select id="iO"><option value="">(sem objetivo)</option>${objL().map(o=>`<option value="${esc(o.id)}"${x.objId===o.id?' selected':''}>${esc(PNOME[o.persp]+' · '+o.titulo)}</option>`).join('')}</select>`)}
 <div class="g2f">${pfld('Responsável',`<input id="iW" value="${esc(x.owner||'')}">`)}${pfld('Prazo',`<input id="iP" type="date" value="${esc(x.prazo||'')}">`)}</div>${pfld('Status',`<select id="iS">${ISTAT.map(s=>`<option${x.status===s?' selected':''}>${s}</option>`).join('')}</select>`)}<div class="g2f">${pfld('Prioridade',`<select id="iPr"><option value=""></option>${IPRIO.map(s=>`<option${x.prio===s?' selected':''}>${s}</option>`).join('')}</select>`)}${pfld('Aprovação dos sócios',`<select id="iAp"><option value=""></option>${IAPROV.map(s=>`<option${x.aprov===s?' selected':''}>${s}</option>`).join('')}</select>`)}</div>${pfld('Setor',`<select id="iSe"><option value="">(sem setor)</option>${xL('pe_setor').map(s=>`<option value="${esc(s.id)}"${x.setor===s.id?' selected':''}>${esc(s.nome)}</option>`).join('')}</select>`)}${pfld('Observação',`<input id="iN" value="${esc(x.nota||'')}">`)}${id?'<button type="button" class="ab" id="iDel">Excluir</button>':''}`,
 async f=>{const t=f.querySelector('#iT').value.trim();if(!t)return 'Descreva o projeto ou a ação.';const nid=id||negId('n');
  await savePE('pe_ini',nid,Object.assign({},x,{texto:t,tipo:f.querySelector('#iK').value,ano:+f.querySelector('#iA').value,objId:f.querySelector('#iO').value,owner:f.querySelector('#iW').value.trim(),prazo:f.querySelector('#iP').value,status:f.querySelector('#iS').value,prio:f.querySelector('#iPr').value,aprov:f.querySelector('#iAp').value,setor:f.querySelector('#iSe').value,nota:f.querySelector('#iN').value.trim()},id?{}:{criadoLogin:LOGIN.nome,criadoEm:new Date().toISOString()}));renderBsc();toast('Salvo.');},false,{wide:true,after:m=>{const d=m.querySelector('#iDel');if(d)d.onclick=async()=>{if(!confirm('Excluir “'+x.texto+'”?'))return;await delPE('pe_ini',id);m.remove();renderBsc();toast('Excluído.');};}});}
function okrModal(id,ano){const k=id?PEK[id]:{ano:+ano||+bscY,tri:Math.min(4,Math.floor(TODAY.getMonth()/3)+1),cod:'O'+(okrL().filter(x=>String(x.ano)===String(ano)).length+1),titulo:'',krs:[]};
 modal(`<h3>${id?'Editar OKR':'Novo OKR'}</h3><p>Um KR por linha, no formato: resultado-chave | responsável | status. O status pode ficar em branco.</p>
 <div class="g2f">${pfld('Código',`<input id="kC" value="${esc(k.cod)}">`)}${pfld('Ano e trimestre',`<select id="kA">${PE_ANOS.map(y=>`<option${String(k.ano)===y?' selected':''}>${y}</option>`).join('')}</select><select id="kT" style="margin-top:6px">${[1,2,3,4].map(t=>`<option value="${t}"${k.tri==t?' selected':''}>${t}º trimestre</option>`).join('')}</select>`)}</div>
 ${pfld('Objetivo do OKR',`<input id="kO" value="${esc(k.titulo)}">`)}${pfld('KRs',`<textarea id="kK" style="min-height:140px">${esc((k.krs||[]).map(r=>[r.texto,r.owner||'',r.status&&r.status!=='Não iniciado'?r.status:''].join(' | ').replace(/( \| )+$/,'')).join('\n'))}</textarea>`)}${id?'<button type="button" class="ab" id="kDel">Excluir OKR</button>':''}`,
 async f=>{const t=f.querySelector('#kO').value.trim();if(!t)return 'Informe o objetivo do OKR.';
  const krs=f.querySelector('#kK').value.split('\n').map(l=>l.split('|').map(s=>s.trim())).filter(p=>p[0]).map(([texto,owner,st])=>({texto,owner:owner||'',status:ISTAT.find(s=>norm(s)===norm(st||''))||'Não iniciado'}));
  const nid=id||('k'+f.querySelector('#kA').value+'t'+f.querySelector('#kT').value+'-'+Date.now().toString(36));
  await savePE('pe_okr',nid,Object.assign({},k,{cod:f.querySelector('#kC').value.trim()||k.cod,ano:+f.querySelector('#kA').value,tri:+f.querySelector('#kT').value,titulo:t,krs}));renderBsc();toast('OKR salvo.');},false,{wide:true,after:m=>{const d=m.querySelector('#kDel');if(d)d.onclick=async()=>{if(!confirm('Excluir o OKR “'+k.titulo+'”?'))return;await delPE('pe_okr',id);m.remove();renderBsc();toast('OKR excluído.');};}});}
function notaModal(a){const n=PEA[a]||{};modal(`<h3>Diretrizes de ${a}</h3><p>Tema do ano, premissas, prioridades, decisões e links de documentos.</p><textarea id="nT" style="min-height:260px">${esc(n.texto||'')}</textarea>`,async f=>{await savePE('pe_ano',a,Object.assign({},n,{texto:f.querySelector('#nT').value}));renderBsc();toast('Diretrizes salvas.');},false,{wide:true});}
async function setStatus(kind,id,v){try{if(kind==='ini'){const x=PEI[id];if(!x)return;await savePE('pe_ini',id,Object.assign({},x,{status:v}));}
 else{const [kid,ix]=id.split('|');const k=PEK[kid];if(!k)return;const n=JSON.parse(JSON.stringify(k));n.krs[+ix].status=v;await savePE('pe_okr',kid,n);}renderBsc();toast('Status atualizado.');}catch(e){toast(e.message||'Não foi possível salvar.');}}
// ----- Planejamento: decisões, ideias, balanço, setores, rituais e papéis (migrado do painel Planejamento KC 2027)
let PEX={pe_dec:{},pe_ideia:{},pe_bal:{},pe_setor:{},pe_rit:{},pe_papel:{}},balF='';
const PEC=()=>Object.assign({pe_obj:PEO,pe_ini:PEI,pe_okr:PEK,pe_ano:PEA},PEX);
const PELAB={pe_obj:'objetivo',pe_ini:'projeto ou ação',pe_okr:'OKR',pe_ano:'diretriz do ano',pe_dec:'tópico de decisão',pe_ideia:'ideia',pe_bal:'item do balanço',pe_setor:'setor',pe_rit:'ritual',pe_papel:'papel'};
const IPRIO=['Alta','Média','Baixa'],IAPROV=['Proposta','Aprovada','Descartada'],DSTAT=['A discutir','Em discussão','Decidido'],BSTAT=['Concluído','Parcial','Em andamento','Não atingido','Redirecionado','A confirmar'],IDST=['Nova','Em análise','Virou ação','Descartada'];
const xL=c=>Object.entries(PEX[c]).map(([id,o])=>Object.assign({id},o)).sort((a,b)=>(a.ordem||0)-(b.ordem||0)||String(a.id).localeCompare(String(b.id),'pt',{numeric:true}));
const setorNome=id=>(PEX.pe_setor[id]||{}).nome||'';
const linhas=v=>Array.isArray(v)?v:String(v||'').split('\n').map(s=>s.trim()).filter(Boolean);
const ulL=L=>L&&L.length?`<ul class="pe-ul">${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
const bCls=s=>['Concluído','Decidido','Virou ação'].includes(s)?'b-ok':['Não atingido','Descartada','Atrasado'].includes(s)?'b-no':['Parcial','Em andamento','Em discussão','Em análise'].includes(s)?'b-go':s==='Redirecionado'?'b-rd':'b-nt';
const badge=s=>`<span class="pe-bd ${bCls(s)}">${esc(s||'')}</span>`;
const iniMeta=x=>{const p=[x.prio&&'Prioridade '+x.prio.toLowerCase(),x.aprov,setorNome(x.setor),!x.prazo&&x.prazoTxt?'prazo '+x.prazoTxt:''].filter(Boolean);return (p.length?`<br><small class="pe-hint">${esc(p.join(' · '))}</small>`:'')+(x.nota?`<br><small class="pe-hint">${esc(x.nota)}</small>`:'');};
const XSPEC={
 pe_dec:[['titulo','Tópico'],['ano','Ano','s',PE_ANOS],['status','Status','s',DSTAT],['por','Proposto por'],['porque','Por que importa','a'],['insumos','Insumos (um por linha)','l'],['perguntas','Perguntas a responder (uma por linha)','l'],['decisao','Decisão','a'],['proximo','Próximos passos','a']],
 pe_ideia:[['texto','Ideia, problema ou proposta','a'],['tipo','Tipo','s',['Ideia','Problema','Decisão','Sugestão']],['autor','Autor'],['setor','Setor','setor'],['status','Situação','s',IDST],['ano','Ano','s',PE_ANOS]],
 pe_bal:[['item','Item'],['ano','Ano','s',PE_ANOS],['origem','Origem'],['persp','Perspectiva'],['setor','Setor','setor'],['meta','Meta'],['status','Status','s',BSTAT],['evid','Evidência','a'],['porque','Por quê','a'],['licao','Lição para o próximo ano','a']],
 pe_setor:[['nome','Setor'],['resp','Responsável'],['apoio','Apoio'],['mat','Maturidade hoje (1 a 5)','n'],['alvo','Alvo de maturidade (1 a 5)','n'],['missao','Missão','a'],['existe','O que já existe (um por linha)','l'],['lacunas','Lacunas (uma por linha)','l'],['sugestoes','Sugestões (uma por linha)','l'],['kpis','Indicadores do setor (um por linha: indicador | frequência)','k'],['nota','Notas','a']],
 pe_rit:[['nome','Ritual'],['freq','Frequência'],['quando','Quando'],['quem','Quem participa'],['pauta','Pauta','a'],['atualiza','O que precisa estar atualizado','a']],
 pe_papel:[['titulo','Papel'],['login','Pessoa','u'],['itens','Responsabilidades (uma por linha)','l'],['freq','Frequência de acompanhamento']]};
const XDEF={pe_dec:()=>({status:'A discutir',por:LOGIN?LOGIN.nome:''}),pe_ideia:()=>({status:'Nova',tipo:'Ideia',autor:LOGIN?LOGIN.nome:'',criado:iso(TODAY)}),pe_bal:()=>({status:'A confirmar'})};
function xModal(col,id,def){const x=id?PEX[col][id]:Object.assign({},(XDEF[col]||(()=>({})))(),def||{});const sp=XSPEC[col];if(!x||!sp)return;
 const inp=([k,l,t,o])=>{const v=x[k];
  if(t==='s')return pfld(l,`<select data-x="${k}">${o.map(s=>`<option${String(v)===String(s)?' selected':''}>${esc(s)}</option>`).join('')}</select>`);
  if(t==='setor')return pfld(l,`<select data-x="${k}"><option value="">(sem setor)</option>${xL('pe_setor').map(s=>`<option value="${esc(s.id)}"${v===s.id?' selected':''}>${esc(s.nome)}</option>`).join('')}</select>`);
  if(t==='u')return pfld(l,`<select data-x="${k}"><option value="">(ninguém)</option>${userList().map(u=>`<option value="${esc(u.id)}"${v===u.id?' selected':''}>${esc(u.nome)}</option>`).join('')}</select>`);
  if(t==='a')return pfld(l,`<textarea data-x="${k}">${esc(v||'')}</textarea>`);
  if(t==='l')return pfld(l,`<textarea data-x="${k}" style="min-height:110px">${esc(linhas(v).join('\n'))}</textarea>`);
  if(t==='k')return pfld(l,`<textarea data-x="${k}">${esc((v||[]).map(p=>[].concat(p).filter(Boolean).join(' | ')).join('\n'))}</textarea>`);
  return pfld(l,`<input data-x="${k}"${t==='n'?' inputmode="numeric"':''} value="${esc(v==null?'':v)}">`);};
 modal(`<h3>${id?'Editar':'Incluir'} ${PELAB[col]}</h3>${sp.map(inp).join('')}${id?'<button type="button" class="ab" id="xDel">Excluir</button>':''}`,
 async f=>{const n=Object.assign({},x);for(const [k,l,t] of sp){let v=f.querySelector(`[data-x="${k}"]`).value;
   if(t==='l')v=linhas(v);else if(t==='k')v=linhas(v).map(s=>s.split('|').map(z=>z.trim()));else if(t==='n'){v=String(v).trim()===''?null:Number(v);if(v!=null&&(isNaN(v)||v<1||v>5))return 'Maturidade vai de 1 a 5.';}else if(k==='ano')v=+v;else v=String(v).trim();n[k]=v;}
  if(!n[sp[0][0]])return 'Preencha o campo '+sp[0][1].toLowerCase()+'.';
  const nid=id||negId(col.replace('pe_',''));if(!id){n.criadoLogin=LOGIN.nome;n.criadoEm=new Date().toISOString();n.ordem=xL(col).length+1;}
  await savePE(col,nid,n);renderBsc();toast('Salvo.');},false,{wide:true,after:m=>{const d=m.querySelector('#xDel');if(d)d.onclick=async()=>{if(!confirm('Excluir este registro? A exclusão fica no registro de alterações.'))return;await delPE(col,id);m.remove();renderBsc();toast('Excluído.');};}});}
function decSec(a){const L=xL('pe_dec').filter(d=>String(d.ano)===a);if(!L.length&&+a>TODAY.getFullYear()+1)return '';
 return `<div class="adm-box"><div class="pe-hd"><div><h2>Decisões dos sócios para ${a}</h2><p class="pt-s">Tópicos da pauta com insumos, perguntas, decisão e próximos passos. Os projetos e ações ligados aparecem com o status atual.</p></div><div><button class="ab solid" type="button" data-x-new="pe_dec" data-ano="${a}">Novo tópico</button></div></div>
 ${L.length?`<div class="pe-decs">${L.map((d,ix)=>{const inis=(d.inis||[]).map(i=>PEI[i]?Object.assign({id:i},PEI[i]):null).filter(Boolean);
  return `<div class="pe-dec"><div class="pe-hd"><div><span class="pe-n">${ix+1}</span><b>${esc(d.titulo)}</b> ${badge(d.status)}</div><button class="ab" type="button" data-x-ed="pe_dec|${esc(d.id)}">Editar</button></div>
  <small class="pe-hint">${esc([d.por&&'Proposto por '+d.por,(d.setores||[]).length&&'Setores: '+d.setores.map(setorNome).filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</small>
  ${d.porque?`<p>${esc(d.porque)}</p>`:''}
  <div class="pe-g2">${linhas(d.insumos).length?`<div><h4 class="pe-h4">Insumos</h4>${ulL(linhas(d.insumos))}</div>`:''}${linhas(d.perguntas).length?`<div><h4 class="pe-h4">Perguntas</h4>${ulL(linhas(d.perguntas))}</div>`:''}</div>
  ${d.decisao?`<div class="pe-dc"><b>Decisão</b><br>${esc(d.decisao).replace(/\n/g,'<br>')}</div>`:''}${d.proximo?`<p><b>Próximos passos:</b> ${esc(d.proximo)}</p>`:''}
  ${inis.length?`<h4 class="pe-h4">Projetos e ações ligados</h4><table class="adm-t">${inis.map(x=>`<tr><td>${esc(x.texto)}</td><td><small>${esc(x.owner||'')}</small></td><td>${stSel('ini',x.id,x.status||'Não iniciado')}</td></tr>`).join('')}</table>`:''}</div>`;}).join('')}</div>`:'<small class="pe-hint">Nenhum tópico registrado para este ano.</small>'}</div>`;}
function ideiaSec(a){const L=xL('pe_ideia').filter(d=>String(d.ano)===a).sort((x,y)=>String(y.criado||'').localeCompare(String(x.criado||'')));if(!L.length&&+a>TODAY.getFullYear()+1)return '';
 return `<div class="adm-box"><div class="pe-hd"><div><h2>Caixa de ideias de ${a}</h2><p class="pt-s">Ideias, problemas e propostas dos sócios. Quando uma ideia vira ação, a ação aparece ligada a ela.</p></div><div><button class="ab solid" type="button" data-x-new="pe_ideia" data-ano="${a}">Nova ideia</button></div></div>
 ${L.length?`<div style="overflow:auto"><table class="adm-t"><tr><th>Ideia</th><th>Tipo</th><th>Autor</th><th>Setor</th><th>Situação</th><th></th></tr>${L.map(d=>`<tr><td>${esc(d.texto)}${d.iniId&&PEI[d.iniId]?`<br><small class="pe-hint">Ação: ${esc(PEI[d.iniId].texto)} (${esc(PEI[d.iniId].status||'')})</small>`:''}</td><td><small>${esc(d.tipo||'')}</small></td><td><small>${esc(d.autor||'')}${d.criado?'<br>'+fmt(d.criado):''}</small></td><td><small>${esc(setorNome(d.setor))}</small></td><td>${badge(d.status||'Nova')}</td><td><button class="ab" type="button" data-x-ed="pe_ideia|${esc(d.id)}">Editar</button></td></tr>`).join('')}</table></div>`:'<small class="pe-hint">Nenhuma ideia registrada.</small>'}</div>`;}
function balSec(a){const all=xL('pe_bal').filter(d=>String(d.ano)===a);if(!all.length)return '';const L=balF?all.filter(d=>d.status===balF):all;const cnt=BSTAT.map(s=>[s,all.filter(d=>d.status===s).length]).filter(x=>x[1]);
 return `<div class="adm-box"><div class="pe-hd"><div><h2>Balanço de ${a}</h2><p class="pt-s">${all.length} metas e ações avaliadas, com evidência, porquê e lição. Clique em um status para filtrar.</p></div><div><button class="ab solid" type="button" data-x-new="pe_bal" data-ano="${a}">Incluir item</button></div></div>
 <div class="pe-stk">${cnt.map(([s,n])=>`<i class="${bCls(s)}" style="flex:${n}" title="${esc(s)}: ${n}"></i>`).join('')}</div>
 <div class="pe-leg">${cnt.map(([s,n])=>`<button type="button" class="pe-lg${balF===s?' on':''}" data-bal-f="${esc(s)}"><i class="${bCls(s)}"></i>${esc(s)} <b>${n}</b></button>`).join('')}${balF?'<button class="pt-link" type="button" data-bal-f="">Ver todos</button>':''}</div>
 <div style="overflow:auto"><table class="adm-t"><tr><th>Item</th><th>Meta</th><th>Status</th><th>Evidência e porquê</th><th>Lição</th><th></th></tr>${L.map(d=>`<tr><td><b>${esc(d.item)}</b><br><small class="pe-hint">${esc([d.origem,d.persp,setorNome(d.setor)].filter(Boolean).join(' · '))}</small></td><td><small>${esc(d.meta||'')}</small></td><td>${badge(d.status)}</td><td><small>${esc(d.evid||'')}${d.porque?'<br><i>'+esc(d.porque)+'</i>':''}</small></td><td><small>${esc(d.licao||'')}</small></td><td><button class="ab" type="button" data-x-ed="pe_bal|${esc(d.id)}">Editar</button></td></tr>`).join('')}</table></div></div>`;}
function matChart(){const L=xL('pe_setor').filter(s=>s.mat!=null);if(!L.length)return '';
 return `<div class="pe-mat" role="img" aria-label="Maturidade por setor, de 1 a 5">${L.map(s=>`<div class="pe-mr" title="${esc(s.nome)}: hoje ${s.mat}${s.alvo?', alvo '+s.alvo:''}"><span>${esc(s.nome)}</span><span class="pe-mt"><b style="width:${s.mat/5*100}%"></b>${s.alvo?`<em style="left:calc(${s.alvo/5*100}% - 2px)"></em>`:''}</span><small>${s.mat}${s.alvo&&s.alvo!==s.mat?' → '+s.alvo:''}</small></div>`).join('')}<small class="pe-hint">Escala de 1 a 5. Barra: maturidade hoje. Marca dourada: alvo para o fim de 2027.</small></div>`;}
function peRotina(){const S=xL('pe_setor'),R=xL('pe_rit'),P=xL('pe_papel');
 let h=`<div class="pe-g2"><div class="adm-box"><div class="pe-hd"><div><h2>Maturidade por setor</h2><p class="pt-s">Avaliação inicial dos sócios, a validar. Edite no setor.</p></div></div>${matChart()||'<small class="pe-hint">Sem avaliação.</small>'}</div>
 <div class="adm-box"><div class="pe-hd"><div><h2>Papéis e responsabilidades</h2><p class="pt-s">Cada pessoa vê só o próprio papel, no card Minhas responsabilidades.</p></div><div><button class="ab solid" type="button" data-x-new="pe_papel">Novo papel</button></div></div>${P.map(p=>`<div class="pe-pap"><div class="pe-hd"><b>${esc(p.titulo)}</b><button class="ab" type="button" data-x-ed="pe_papel|${esc(p.id)}">Editar</button></div><small class="pe-hint">${esc((getUser(p.login)||{}).nome||'Sem pessoa')}${p.freq?' · '+esc(p.freq):''}</small>${ulL(linhas(p.itens))}</div>`).join('')||'<small class="pe-hint">Nenhum papel.</small>'}</div></div>`;
 h+=`<div class="adm-box"><div class="pe-hd"><div><h2>Setores da KC</h2><p class="pt-s">Missão, o que já existe, lacunas, sugestões, indicadores e ações de cada setor. Clique no setor para abrir.</p></div><div><button class="ab solid" type="button" data-x-new="pe_setor">Novo setor</button></div></div><div class="pe-sets">${S.map(s=>{const I=iniL().filter(x=>x.setor===s.id);const c=I.filter(x=>x.status==='Concluído').length;
  return `<details class="pe-set"><summary><b>${esc(s.nome)}</b> <small class="pe-hint">${esc([s.resp&&'Responsável: '+s.resp,s.apoio&&'apoio: '+s.apoio,s.mat!=null&&'maturidade '+s.mat+' de 5'+(s.alvo?', alvo '+s.alvo:''),I.length&&c+' de '+I.length+' ações concluídas'].filter(Boolean).join(' · '))}</small></summary>
  ${s.missao?`<p>${esc(s.missao)}</p>`:''}<div class="pe-g2">${linhas(s.existe).length?`<div><h4 class="pe-h4">O que já existe</h4>${ulL(linhas(s.existe))}</div>`:''}${linhas(s.lacunas).length?`<div><h4 class="pe-h4">Lacunas</h4>${ulL(linhas(s.lacunas))}</div>`:''}${linhas(s.sugestoes).length?`<div><h4 class="pe-h4">Sugestões</h4>${ulL(linhas(s.sugestoes))}</div>`:''}${(s.kpis||[]).length?`<div><h4 class="pe-h4">Indicadores do setor</h4>${ulL(s.kpis.map(k=>[].concat(k).filter(Boolean).join(' · ')))}</div>`:''}</div>
  ${s.nota?`<div class="pe-nota">${esc(s.nota)}</div>`:''}${I.length?`<h4 class="pe-h4">Projetos e ações do setor</h4>${iniTable(I,false)}`:''}<p><button class="ab" type="button" data-x-ed="pe_setor|${esc(s.id)}">Editar setor</button></p></details>`;}).join('')}</div></div>`;
 h+=`<div class="adm-box"><div class="pe-hd"><div><h2>Rituais de gestão</h2><p class="pt-s">A rotina que mantém o planejamento vivo.</p></div><div><button class="ab solid" type="button" data-x-new="pe_rit">Novo ritual</button></div></div><div style="overflow:auto"><table class="adm-t"><tr><th>Ritual</th><th>Frequência e quando</th><th>Quem</th><th>Pauta</th><th>O que precisa estar atualizado</th><th></th></tr>${R.map(r=>`<tr><td><b>${esc(r.nome)}</b></td><td><small>${esc(r.freq||'')}<br>${esc(r.quando||'')}</small></td><td><small>${esc(r.quem||'')}</small></td><td><small>${esc(r.pauta||'')}</small></td><td><small>${esc(r.atualiza||'')}</small></td><td><button class="ab" type="button" data-x-ed="pe_rit|${esc(r.id)}">Editar</button></td></tr>`).join('')}</table></div></div>`;
 return h;}
// ----- Minhas responsabilidades (cada pessoa vê só o próprio papel)
function renderPap(){loadPE();const me=LOGIN||{},nm=norm(me.nome||'');if(!nm)return;
 const mine=s=>norm(s||'').split(/[^a-z]+/).includes(nm);
 const P=xL('pe_papel').filter(p=>p.login===me.id);
 const I=iniL().filter(x=>mine(x.owner)&&x.aprov!=='Descartada').sort((a,b)=>(a.status==='Concluído')-(b.status==='Concluído')||String(a.prazo||'9').localeCompare(String(b.prazo||'9')));
 const K=okrL().filter(k=>+k.ano>=TODAY.getFullYear()).flatMap(k=>(k.krs||[]).filter(r=>mine(r.owner)).map(r=>Object.assign({okr:k},r)));
 const R=xL('pe_rit').filter(r=>mine(r.quem)||/equipe/i.test(r.quem||'')||(/s[oó]cios/i.test(r.quem||'')&&temArea('bsc')));
 $('#papH').textContent='Minhas responsabilidades';
 let h=P.length?P.map(p=>`<div class="adm-box"><h2>${esc(p.titulo)}</h2><p class="pt-s">${esc(me.nome)}${p.freq?' · acompanhamento: '+esc(p.freq):''}</p>${ulL(linhas(p.itens))}</div>`).join(''):`<div class="adm-box"><h2>Papel ainda não registrado</h2><p class="pt-s">Fale com a Katelline ou com o Pedro para registrar o seu papel.</p></div>`;
 h+=`<div class="adm-box"><h2>Projetos e ações sob a sua responsabilidade</h2><p class="pt-s">Status atualizado pelos sócios no Planejamento Estratégico.</p>${I.length?`<div style="overflow:auto"><table class="adm-t"><tr><th>Ação</th><th>Prazo</th><th>Status</th></tr>${I.map(x=>`<tr><td>${esc(x.texto)}</td><td><small>${x.prazo?fmt(x.prazo):esc(x.prazoTxt||'')}</small></td><td>${badge(x.status||'Não iniciado')}</td></tr>`).join('')}</table></div>`:'<small class="pe-hint">Nenhuma ação em seu nome.</small>'}</div>`;
 if(K.length)h+=`<div class="adm-box"><h2>Seus resultados-chave (OKRs)</h2><table class="adm-t">${K.map(r=>`<tr><td><small>${esc(r.okr.cod)} · ${r.okr.tri}º tri ${r.okr.ano}</small><br>${esc(r.texto)}</td><td>${badge(r.status||'Não iniciado')}</td></tr>`).join('')}</table></div>`;
 if(R.length)h+=`<div class="adm-box"><h2>Rituais de que você participa</h2><div style="overflow:auto"><table class="adm-t"><tr><th>Ritual</th><th>Quando</th><th>O que precisa estar atualizado</th></tr>${R.map(r=>`<tr><td><b>${esc(r.nome)}</b><br><small class="pe-hint">${esc(r.quem||'')}</small></td><td><small>${esc(r.freq||'')}<br>${esc(r.quando||'')}</small></td><td><small>${esc(r.atualiza||'')}</small></td></tr>`).join('')}</table></div></div>`;
 $('#papBody').innerHTML=h;}
// ----- Caixa de comandos do planejamento
function peSnapshot(){return {anos:PE_ANOS,objetivos:objL().map(o=>({id:o.id,perspectiva:o.persp,titulo:o.titulo,indicadores:(o.indicadores||[]).map(i=>({id:i.id,nome:i.nome,tipo:i.tipo,acumulado:!!i.acum,metas:i.metas,realizado:i.real,statusEntrega:i.status}))})),
 projetosEAcoes:iniL().map(x=>({id:x.id,tipo:x.tipo,ano:x.ano,objId:x.objId,texto:x.texto,responsavel:x.owner,prazo:x.prazo,status:x.status})),
 okrs:okrL().map(k=>({id:k.id,ano:k.ano,trimestre:k.tri,cod:k.cod,titulo:k.titulo,krs:(k.krs||[]).map((r,ix)=>({indice:ix,texto:r.texto,responsavel:r.owner,status:r.status}))})),diretrizes:Object.fromEntries(Object.entries(PEA).map(([a,n])=>[a,n.texto||''])),registros:Object.fromEntries(Object.keys(PEX).map(c=>[c,xL(c)]))};}
function peDesc(o){const ob=id=>PEO[id]?PEO[id].titulo:id;const ind=(oid,iid)=>{const i=((PEO[oid]||{}).indicadores||[]).find(x=>x.id===iid);return i?i.nome:iid;};
 switch(o.op){case 'registrar_resultado':return `Registrar resultado de ${o.ano}: “${ind(o.objId,o.indId)}” = ${o.status||o.valor}`;
 case 'atualizar_meta':return `Meta de ${o.ano} de “${ind(o.objId,o.indId)}” passa a ser ${o.meta}`;
 case 'novo_objetivo':return `Novo objetivo (${PNOME[o.persp]||o.persp}): ${o.titulo}${(o.indicadores||[]).length?' com '+o.indicadores.length+' indicador(es)':''}`;
 case 'atualizar_objetivo':return `Objetivo “${ob(o.objId)}”: ${[o.titulo&&'título “'+o.titulo+'”',o.persp&&'perspectiva '+(PNOME[o.persp]||o.persp)].filter(Boolean).join(', ')}`;
 case 'novo_indicador':return `Novo indicador em “${ob(o.objId)}”: ${o.nome}`;
 case 'nova_iniciativa':return `Novo(a) ${o.tipo||'Ação'} ${o.ano}: ${o.texto}${o.owner?' · '+o.owner:''}`;
 case 'atualizar_iniciativa':return `Atualizar “${(PEI[o.iniId]||{}).texto||o.iniId}”: ${Object.entries(o.campos||{}).map(([k,v])=>k+' = '+v).join(', ')}`;
 case 'novo_okr':return `Novo OKR ${o.cod||''} (${o.tri}º tri ${o.ano}): ${o.titulo} com ${(o.krs||[]).length} KR(s)`;
 case 'novo_kr':return `Novo KR em “${(PEK[o.okrId]||{}).titulo||o.okrId}”: ${o.texto}`;
 case 'atualizar_kr':{const k=PEK[o.okrId];const r=k&&k.krs[o.indice];return `KR “${r?r.texto:o.indice}”: ${Object.entries(o.campos||{}).map(([k,v])=>k+' = '+v).join(', ')}`;}
 case 'nota_ano':return `Diretrizes de ${o.ano}: ${o.modo==='substituir'?'substituir':'acrescentar'} texto (${String(o.texto||'').length} caracteres)`;
 case 'excluir':return `Excluir ${o.tipo} “${o.tipo==='objetivo'?ob(o.id):o.tipo==='okr'?(PEK[o.id]||{}).titulo:(PEI[o.id]||{}).texto||o.id}”`;
 case 'salvar_registro':return `${o.id?'Atualizar':'Incluir'} ${PELAB[o.colecao]||o.colecao}: ${(o.campos||{}).titulo||(o.campos||{}).texto||(o.campos||{}).item||(o.campos||{}).nome||((PEX[o.colecao]||{})[o.id]||{}).titulo||o.id||''}`;
 default:return 'Operação desconhecida: '+o.op;}}
async function peApply(ops){let n=0;const st=s=>ISTAT.find(x=>norm(x)===norm(s||''))||'Não iniciado';const mk=(p)=>negId(p);
 for(const o of ops){switch(o.op){
  case 'registrar_resultado':{const ob=PEO[o.objId];if(!ob)break;const i=(ob.indicadores||[]).find(x=>x.id===o.indId);if(!i)break;const v=i.tipo==='marco'?st(o.status||o.valor):Number(o.valor);if(i.tipo!=='marco'&&isNaN(v))break;await savePE('pe_obj',o.objId,regResultado(ob,o.indId,o.ano,v,o.data,o.obs));n++;break;}
  case 'atualizar_meta':{const ob=PEO[o.objId];if(!ob)break;const c=JSON.parse(JSON.stringify(ob));const i=c.indicadores.find(x=>x.id===o.indId);if(!i)break;i.metas=i.metas||{};i.metas[String(o.ano)]=i.tipo==='marco'?String(o.meta):(parseMoney(o.meta)!=null?parseMoney(o.meta):o.meta);await savePE('pe_obj',o.objId,c);n++;break;}
  case 'novo_objetivo':{const id=mk('o');await savePE('pe_obj',id,{persp:PNOME[o.persp]?o.persp:'fin',titulo:o.titulo,ordem:objL().filter(x=>x.persp===o.persp).length+1,indicadores:(o.indicadores||[]).map((i,ix)=>({id:'i'+(ix+1),nome:i.nome,tipo:['num','moeda','marco'].includes(i.tipo)?i.tipo:'num',acum:!!i.acum,metas:i.metas||{},real:{},status:{},medicoes:[]})),criadoLogin:LOGIN.nome,criadoEm:new Date().toISOString()});n++;break;}
  case 'atualizar_objetivo':{const ob=PEO[o.objId];if(!ob)break;await savePE('pe_obj',o.objId,Object.assign({},ob,o.titulo?{titulo:o.titulo}:{},PNOME[o.persp]?{persp:o.persp}:{}));n++;break;}
  case 'novo_indicador':{const ob=PEO[o.objId];if(!ob)break;const c=JSON.parse(JSON.stringify(ob));c.indicadores=(c.indicadores||[]).concat([{id:'i'+Date.now().toString(36),nome:o.nome,tipo:['num','moeda','marco'].includes(o.tipo)?o.tipo:'num',acum:!!o.acum,metas:o.metas||{},real:{},status:{},medicoes:[]}]);await savePE('pe_obj',o.objId,c);n++;break;}
  case 'nova_iniciativa':await savePE('pe_ini',mk('n'),{objId:o.objId||'',tipo:ITIPO.includes(o.tipo)?o.tipo:'Ação',ano:+o.ano||+bscY,texto:o.texto,owner:o.owner||'',prazo:o.prazo||'',status:st(o.status),criadoLogin:LOGIN.nome,criadoEm:new Date().toISOString()});n++;break;
  case 'atualizar_iniciativa':{const x=PEI[o.iniId];if(!x)break;const c=Object.assign({},o.campos||{});if(c.status)c.status=st(c.status);if(c.ano)c.ano=+c.ano;await savePE('pe_ini',o.iniId,Object.assign({},x,c));n++;break;}
  case 'novo_okr':await savePE('pe_okr','k'+o.ano+'t'+o.tri+'-'+Date.now().toString(36)+n,{ano:+o.ano,tri:+o.tri||1,cod:o.cod||'O'+(okrL().filter(x=>String(x.ano)===String(o.ano)).length+1),titulo:o.titulo,krs:(o.krs||[]).map(r=>({texto:r.texto,owner:r.owner||'',status:st(r.status)}))});n++;break;
  case 'novo_kr':{const k=PEK[o.okrId];if(!k)break;const c=JSON.parse(JSON.stringify(k));c.krs=(c.krs||[]).concat([{texto:o.texto,owner:o.owner||'',status:st(o.status)}]);await savePE('pe_okr',o.okrId,c);n++;break;}
  case 'atualizar_kr':{const k=PEK[o.okrId];if(!k||!k.krs[o.indice])break;const c=JSON.parse(JSON.stringify(k));const f=Object.assign({},o.campos||{});if(f.status)f.status=st(f.status);Object.assign(c.krs[o.indice],f);await savePE('pe_okr',o.okrId,c);n++;break;}
  case 'nota_ano':{const a=String(o.ano);const cur=PEA[a]||{};await savePE('pe_ano',a,Object.assign({},cur,{texto:o.modo==='substituir'?String(o.texto||''):[cur.texto,o.texto].filter(Boolean).join('\n\n')}));n++;break;}
  case 'salvar_registro':{if(!PEX[o.colecao])break;const cur=o.id?PEX[o.colecao][o.id]:null;if(o.id&&!cur)break;await savePE(o.colecao,o.id||negId(o.colecao.replace('pe_','')),Object.assign({},cur||{ordem:xL(o.colecao).length+1,criadoLogin:LOGIN.nome,criadoEm:new Date().toISOString()},o.campos||{}));n++;break;}
  case 'excluir':{const col={objetivo:'pe_obj',iniciativa:'pe_ini',okr:'pe_okr'}[o.tipo];if(col&&({pe_obj:PEO,pe_ini:PEI,pe_okr:PEK})[col][o.id]){await delPE(col,o.id);n++;}break;}
 }}renderBsc();return n;}
const PE_TOOLS=[
 {name:'consultar_planejamento',description:'Retorna o planejamento estratégico completo da KC: objetivos por perspectiva do BSC com indicadores (metas, realizado e status por ano), projetos e ações, OKRs com KRs (índice começa em 0) e diretrizes por ano. Use antes de propor alterações para obter os ids.',inputSchema:{type:'object',properties:{}},execute(){return peSnapshot();}},
 {name:'propor_alteracoes_planejamento',description:'Propõe alterações no planejamento. NADA é gravado agora: a pessoa vê a lista e confirma. Chame UMA vez com todas as operações. Também existe salvar_registro {colecao (pe_dec decisões dos sócios, pe_ideia ideias, pe_bal balanço do ano, pe_setor setores, pe_rit rituais, pe_papel papéis), id (vazio para novo), campos (os mesmos que aparecem em consultar_planejamento)}. Ops: registrar_resultado {objId, indId, ano, valor (número; para acumulados, o total do ano até agora) ou status (para entregas: Não iniciado, Em andamento, Atrasado, Concluído), data AAAA-MM-DD, obs}; atualizar_meta {objId, indId, ano, meta}; novo_objetivo {persp (fin, cli, pro, apr), titulo, indicadores:[{nome, tipo (num, moeda, marco), acum, metas {"2026":valor}}]}; atualizar_objetivo {objId, titulo, persp}; novo_indicador {objId, nome, tipo, acum, metas}; nova_iniciativa {objId, tipo (Projeto ou Ação), ano, texto, owner, prazo, status}; atualizar_iniciativa {iniId, campos {texto, owner, prazo, status, ano, objId}}; novo_okr {ano, tri, cod, titulo, krs:[{texto, owner, status}]}; novo_kr {okrId, texto, owner, status}; atualizar_kr {okrId, indice, campos {texto, owner, status}}; nota_ano {ano, texto, modo (acrescentar ou substituir)}; excluir {tipo (objetivo, iniciativa, okr), id}.',
  inputSchema:{type:'object',properties:{operacoes:{type:'array',items:{type:'object'}}},required:['operacoes']},execute(i){const ops=Array.isArray(i.operacoes)?i.operacoes:[];if(!ops.length)throw new Error('nenhuma operação');pePend=pePend.concat(ops);return {aguardandoConfirmacao:ops.map(peDesc)};}}];
const PE_SYS=()=>'Você é o assistente do Planejamento Estratégico e do Balanced Scorecard da KC Consultoria em Gestão. Quem está usando: '+(LOGIN?LOGIN.nome:'')+' (tem permissão de edição). Hoje é '+iso(TODAY)+'. Perspectivas: fin (Financeira), cli (Clientes), pro (Processos internos), apr (Aprendizado e crescimento). Anos do plano: 2026 a 2030. Responda em português, curto e direto, sem travessões. Use consultar_planejamento para ler o estado atual. Para qualquer alteração, chame propor_alteracoes_planejamento UMA única vez com todas as operações e diga que aguarda confirmação no botão abaixo; nunca diga que gravou. Ao receber planilha, texto ou documento, extraia objetivos, indicadores, metas, resultados, projetos, ações, OKRs e diretrizes, compare com o que já existe para não duplicar (atualize o que já existe) e proponha as operações. Não invente números que não estejam no material. Se algo estiver ambíguo, pergunte antes de propor.';
function peAddMsg(cls,t){const d=document.createElement('div');d.className='pe-msg '+cls;d.textContent=t;$('#peOut').appendChild(d);d.scrollIntoView({block:'nearest'});return d;}
function loadLib(url,name){if(window[name])return Promise.resolve(window[name]);return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=url;s.onload=()=>ok(window[name]);s.onerror=()=>ko(new Error('não foi possível carregar o leitor deste arquivo.'));document.head.appendChild(s);});}
async function peLerArquivo(f){const n=f.name.toLowerCase();
 if(/\.(xlsx|xls|csv)$/.test(n)&&!/\.csv$/.test(n)){const X=await loadXLSX();const wb=X.read(await f.arrayBuffer(),{type:'array'});return wb.SheetNames.map(s=>'## Aba '+s+'\n'+X.utils.sheet_to_csv(wb.Sheets[s],{blankrows:false})).join('\n\n');}
 if(/\.docx$/.test(n)){const M=await loadLib('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js','mammoth');const r=await M.extractRawText({arrayBuffer:await f.arrayBuffer()});return r.value;}
 if(/\.(txt|md|csv|json|tsv)$/.test(n)||/^text\//.test(f.type))return await f.text();
 throw new Error('formato não suportado: '+f.name+'. Envie Excel, CSV, Word (.docx), texto ou foto. Para PDF, envie um print das páginas.');}
function peRenderAtt(){$('#peAttL').innerHTML=peAtt.map((f,i)=>`<span class="pe-chip">${esc(f.name)} <button type="button" data-pe-rm="${i}" aria-label="Remover">×</button></span>`).join('');}
async function peSend(){const text=$('#peTxt').value.trim();const files=peAtt.slice();if(!text&&!files.length)return;
 if(!sample){peAddMsg('ai','A caixa de comandos não está disponível nesta visualização.');return;}
 peAddMsg('me',text+(files.length?(text?'\n':'')+'['+files.map(f=>f.name).join(', ')+']':''));$('#peTxt').value='';peAtt=[];peRenderAtt();pePend=[];
 const out=peAddMsg('ai','Analisando…');$('#peSend').disabled=true;
 try{const imgs=files.filter(f=>/^image\//.test(f.type)),docs=files.filter(f=>!/^image\//.test(f.type));let anexos='';
  for(const f of docs){out.textContent='Lendo '+f.name+'…';try{anexos+='\n\n# Arquivo: '+f.name+'\n'+(await peLerArquivo(f)).slice(0,60000);}catch(e){peAddMsg('ai','Não consegui ler '+f.name+': '+(e.message||''));}}
  const pedido=(text||'Organize o conteúdo anexado no planejamento.')+anexos;
  if(imgs.length){const caps=await sample.limits().catch(()=>null);if(!caps||!caps.images){out.textContent='O envio de imagens não está disponível nesta visualização.';return;}
   const ok=imgs.filter(f=>caps.images.mediaTypes.includes(f.type)&&f.size<=caps.images.maxInputBytes).slice(0,Math.max(1,caps.images.maxCount||1));
   const ctx=peHist.slice(-6).map(m=>(m.role==='user'?'Pessoa: ':'Assistente: ')+m.content).join('\n');
   const r=await sample(PE_SYS()+'\n\nConversa recente:\n'+ctx+'\n\nAs imagens anexadas trazem informações do planejamento.\n\nPedido: '+pedido,{tools:PE_TOOLS,images:ok,cache:false});out.textContent=r.text;peHist.push({role:'user',content:text+' [imagens]'},{role:'assistant',content:r.text});}
  else{peHist.push({role:'user',content:pedido});const msgs=[{role:'user',content:PE_SYS()}].concat(peHist.slice(-10));
   const r=await sample(msgs,{tools:PE_TOOLS,cache:false,onText:({text})=>{out.textContent=text||'Analisando…';}});out.textContent=r.text;peHist.push({role:'assistant',content:r.text});
   if(anexos)peHist[peHist.length-2].content=(text||'')+' [arquivo anexado e já analisado]';}
  if(pePend.length){const ops=pePend;pePend=[];const box=document.createElement('div');box.className='ops';box.innerHTML='<b>Para confirmar:</b><ul>'+ops.slice(0,60).map(o=>'<li>'+esc(peDesc(o))+'</li>').join('')+(ops.length>60?'<li>… e mais '+(ops.length-60)+'</li>':'')+'</ul>';
   const ok=document.createElement('button');ok.className='ab solid';ok.type='button';ok.textContent='Confirmar';const no=document.createElement('button');no.className='ab';no.type='button';no.textContent='Cancelar';
   ok.onclick=async()=>{ok.disabled=no.disabled=true;ok.textContent='Gravando…';try{const n=await peApply(ops);box.innerHTML='<b>Gravado.</b> '+n+' alteração(ões) aplicada(s).';peHist.push({role:'assistant',content:'(alterações confirmadas e gravadas)'});}catch(e){box.innerHTML='<b>Não foi possível gravar.</b> '+esc(e&&e.message||'');}};
   no.onclick=()=>{box.innerHTML='<span>Cancelado. Nada foi gravado.</span>';peHist.push({role:'assistant',content:'(alterações canceladas)'});};box.append(ok,no);out.appendChild(box);}
 }catch(e){out.textContent=e&&e.code==='not_granted'?'A caixa de comandos precisa da sua permissão para consultar o Claude.':e&&e.code==='rate_limited'?'Muitos pedidos seguidos. Tente de novo em instantes.':'Não consegui concluir: '+(e&&e.message||'erro');}
 finally{$('#peSend').disabled=false;}}
function peWire(){const P=$('#ptBsc');if(P._w)return;P._w=true;
 P.addEventListener('click',e=>{const g=s=>e.target.closest(s);let b;
  if(b=g('[data-pe-tab]')){peTab=b.dataset.peTab;renderBsc();return;}
  if(b=g('[data-x-new]')){xModal(b.dataset.xNew,null,b.dataset.ano?{ano:+b.dataset.ano}:{});return;}
  if(b=g('[data-x-ed]')){const [c,i]=b.dataset.xEd.split('|');xModal(c,i);return;}
  if(b=g('[data-bal-f]')){balF=b.dataset.balF;renderBsc();return;}
  if(b=g('[data-bsc-y]')){bscY=b.dataset.bscY;renderBsc();return;}
  if(b=g('[data-pf2-persp]')){PF2.persp=PF2.persp===b.dataset.pf2Persp?'':b.dataset.pf2Persp;renderBsc();return;}
  if(b=g('[data-pf2-status]')){PF2.status=PF2.status===b.dataset.pf2Status?'':b.dataset.pf2Status;renderBsc();return;}
  if(b=g('[data-pf2-owner]')){PF2.owner=PF2.owner===b.dataset.pf2Owner?'':b.dataset.pf2Owner;renderBsc();return;}
  if(b=g('[data-pf2-x]')){PF2[b.dataset.pf2X]='';renderBsc();return;}
  if(g('[data-pf2-clear]')){PF2={persp:'',status:'',owner:''};renderBsc();return;}
  if(b=g('[data-pe-med]')){const [o,i,a]=b.dataset.peMed.split('|');medModal(o,i,a);return;}
  if(b=g('[data-pe-obj]')){objModal(b.dataset.peObj||null);return;}
  if(b=g('[data-pe-ini]')){iniModal(b.dataset.peIni||null,b.dataset.ano||peTab);return;}
  if(b=g('[data-pe-okr]')){okrModal(b.dataset.peOkr||null,b.dataset.ano||peTab);return;}
  if(b=g('[data-pe-nota]')){notaModal(b.dataset.peNota);return;}
  if(g('#peCmdBt')){const c=$('#peCmd');c.classList.toggle('hide');if(!c.classList.contains('hide'))$('#peTxt').focus();return;}
  if(g('#peAttBt')){$('#peFile').click();return;}
  if(b=g('[data-pe-rm]')){peAtt.splice(+b.dataset.peRm,1);peRenderAtt();return;}
  if(g('#peSend')){peSend();return;}
  if(g('#peMic')){micToggle('#peTxt','#peMic');return;}});
 P.addEventListener('change',e=>{const s=e.target.closest('[data-pe-st]');if(s){const [k,...r]=s.dataset.peSt.split('|');setStatus(k,r.join('|'),s.value);return;}
  if(e.target.id==='peFile'){peAtt=peAtt.concat([...e.target.files]);e.target.value='';peRenderAtt();}});
 $('#peTxt').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();peSend();}});}

// ---------- Comercial e Jurídico
const PSTAT=['A definir','Em elaboração','Enviada','Em negociação','Aguardando retorno','Aceita','Recusada','Perdida / sem retorno'];
const CSTAT=['Aguardando minuta','Minuta em elaboração','Em revisão da minuta','Em alteração da minuta','Enviado para assinatura','Pendente: anexar contrato assinado','Assinado','Encerrado','Cancelado'];
const CTIPO=['Cliente','Fornecedor','Colaborador','Parceiro'];
const DMODS=['Consultoria de gestão','PMO as a Service','Assessoria executiva','Treinamento corporativo','Fornecedor / prestador de serviço','Colaborador PJ','Parceria'];
let PROP={},CONT={},MODS={},negOn=false;
const stCls=t=>/Aceita|Assinado/.test(t)?'ok':/Recusada|Perdida|Cancelado|Encerrado/.test(t)?'no':/negocia|Aguardando|Enviad|revis|altera|elabora/i.test(t)?'go':'';
const money=v=>v==null||v===''?'':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const parseMoney=t=>{t=String(t||'').replace(/[^\d,.-]/g,'');if(!t)return null;if(/,\d{1,2}$/.test(t))t=t.replace(/\./g,'').replace(',','.');else t=t.replace(/,/g,'');const n=parseFloat(t);return isNaN(n)?null:n;};
function loadNeg(){if(negOn)return;loadAcc().then(()=>{if(!adb||negOn)return;negOn=true;
 for(const [col,set] of [['propostas',v=>PROP=v],['contratos',v=>CONT=v],['modelos',v=>MODS=v],['pitches',v=>{PITCH=v;if(cTab==='pitch'&&!$('#ptCom').classList.contains('hide'))renderPitch();}]])adb.collection(col).onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());set(n);renderNeg();if(selId&&view==='contatos'&&!$('#app').classList.contains('hide'))renderFicha(selId);},()=>{});});}
function negId(p){return p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);}
function stampN(){return {updatedAt:new Date().toISOString(),updatedLogin:LOGIN?LOGIN.nome:null};}
function histN(o,txt){return (o.historico||[]).concat([{em:new Date().toISOString(),por:LOGIN?LOGIN.nome:null,texto:txt}]).slice(-100);}
// ---------- Registro de alterações e acessos (visível só para Katelline e Pedro)
function LOG_VE(){return !!(LOGIN&&(isAdmin()||LOGIN.id==='pedro'));}
var LAREA={portal:'Portal',crm:'CRM',com:'Comercial',jur:'Jurídico',bsc:'Planejamento Estratégico',bib:'Biblioteca KC',fin:'Financeiro',adm:'Administração'};
var LOGS={},logOn=false,logSeen={},logDraw=null,logBufC=[],logBufT=null;
function logEv(area,acao,alvo,detalhe){try{if(!adb||!LOGIN)return;const id='l-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);adb.doc('log/'+id).set({em:new Date().toISOString(),login:LOGIN.id,nome:LOGIN.nome,area,acao,alvo:String(alvo||'').slice(0,160),detalhe:String(detalhe||'').slice(0,300)}).catch(()=>{});}catch(e){}}
function logAcesso(area){if(!LOGIN)return;const k=LOGIN.id+'|'+area;if(logSeen[k])return;logSeen[k]=1;loadAcc().then(()=>logEv(area,'Acessou','',''));}
// Alterações no CRM: agrupa gravações em lote (importações) num só registro
function logCRM(id,data){if(!LOGIN)return;const c=byId[id]||{};const nome=c.nome||c.email||data.nome||data.email||id;const k=Object.keys(data||{}).filter(x=>!['updatedAt','updatedBy','updatedLogin','criadoLogin','criadoEm'].includes(x));
 logBufC.push({nome,campos:k,novo:!!(data&&data.novo&&!c.id)});clearTimeout(logBufT);logBufT=setTimeout(()=>{const B=logBufC;logBufC=[];if(!B.length)return;
  if(B.length===1){const b=B[0];logEv('crm',b.novo?'Cadastrou contato':'Alterou contato',b.nome,b.campos.map(x=>x==='historico'?'histórico':x).join(', '));}
  else logEv('crm','Alterou '+B.length+' contatos',B.slice(0,6).map(b=>b.nome).join(', ')+(B.length>6?'…':''),[...new Set(B.flatMap(b=>b.campos))].map(x=>x==='historico'?'histórico':x).join(', '));},1500);}
function loadLog(){if(logOn||!adb)return;logOn=true;adb.collection('log').onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());LOGS=n;if(logDraw)logDraw();},()=>{});}
function logModal(area){if(!LOG_VE())return;loadAcc().then(()=>{loadLog();
 modal(`<h3>Registro de alterações e acessos</h3><p>Quem fez, o que fez e quando, em todas as áreas do portal. Visível só para a Katelline e o Pedro.</p>
 <div class="tb"><select id="lgA"><option value="">Todas as áreas</option>${Object.entries(LAREA).map(([k,v])=>`<option value="${k}" ${k===area?'selected':''}>${esc(v)}</option>`).join('')}</select><select id="lgP"><option value="">Todas as pessoas</option>${userList().map(u=>`<option value="${esc(u.id)}">${esc(u.nome)}</option>`).join('')}</select><select id="lgT"><option value="">Alterações e acessos</option><option value="alt">Só alterações</option><option value="ace">Só acessos</option></select></div>
 <div style="overflow:auto;max-height:58vh"><table class="adm-t" id="lgTab"></table></div>`,async()=>{},false,{wide:true,noOk:true,after:m=>{
  const tb=m.querySelector('#lgTab');logDraw=()=>{if(!document.body.contains(tb)){logDraw=null;return;}const a=m.querySelector('#lgA').value,p=m.querySelector('#lgP').value,t=m.querySelector('#lgT').value;
   const L=Object.values(LOGS).filter(x=>(!a||x.area===a)&&(!p||x.login===p)&&(!t||(t==='ace'?x.acao==='Acessou':x.acao!=='Acessou'))).sort((x,y)=>(y.em||'').localeCompare(x.em||'')).slice(0,400);
   tb.innerHTML='<tr><th>Quando</th><th>Quem</th><th>Área</th><th>O que</th><th>Item</th><th>Detalhe</th></tr>'+(L.length?L.map(x=>`<tr><td><small>${esc(fdt(x.em))}</small></td><td>${esc(x.nome||x.login)}</td><td><small>${esc(LAREA[x.area]||x.area)}</small></td><td>${esc(x.acao)}</td><td>${esc(x.alvo)}</td><td><small>${esc(x.detalhe)}</small></td></tr>`).join(''):'<tr><td colspan="6"><small>Nada registrado com esses filtros. O registro começou em 16/12/2026.</small></td></tr>');};
  m.querySelectorAll('select').forEach(s=>s.onchange=logDraw);logDraw();}});});}
// Aceite antes de abrir um design original no Canva
function canvaAck(it,area){if(!it)return;const u=safeUrl(it.link||'');
 modal(`<h3>Abrir no Canva</h3><p><b>${esc(it.titulo)}</b>${it.obs?'<br><small>'+esc(it.obs)+'</small>':''}</p>
 <div class="j-alert"><b>Atenção</b><p>Este link abre o <b>design original</b>, que <b>não deve ser editado</b>. Antes de mexer, duplique: no Canva, use <b>Arquivo &gt; Fazer uma cópia</b> (ou, na pasta, os três pontinhos &gt; Fazer uma cópia) e edite só a cópia, com o nome do novo cliente, vaga ou post.</p>
 <label class="pe-ck"><input type="checkbox" id="ackOk"> Estou ciente: vou duplicar o design antes de editar.</label></div>
 <div class="j-btns">${u?`<a class="ab solid j-dis" aria-disabled="true" data-href="${esc(u)}" target="_blank" rel="noopener">Abrir no Canva</a>`:'<small>Sem link cadastrado.</small>'}</div>`,async()=>{},false,{wide:true,noOk:true,after:m=>{
  const ck=m.querySelector('#ackOk');const bs=[...m.querySelectorAll('.j-dis')];const upd=()=>bs.forEach(a=>{if(ck.checked){a.href=a.dataset.href;a.removeAttribute('aria-disabled');a.classList.remove('off');}else{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.classList.add('off');}});
  ck.onchange=()=>{upd();if(ck.checked)logEv(area,'Ciente: duplicar antes de editar',it.titulo,'Canva');};upd();
  bs.forEach(a=>a.addEventListener('click',e=>{if(!ck.checked){e.preventDefault();toast('Marque “Estou ciente” para abrir o Canva.');return;}logEv(area,'Abriu no Canva',it.titulo,'');}));}});}
const canvaUrl=id=>'https://www.canva.com/design/'+id+'/edit';
// ----- Pitches comerciais (Comercial)
let PITCH={},cTab='prop';
function renderPitch(){const L=Object.entries(PITCH).map(([id,p])=>Object.assign({id},p)).filter(p=>!p.inativo).sort((a,b)=>(b.editado||'').localeCompare(a.editado||''));
 $('#pitBody').innerHTML='<table class="adm-t"><tr><th>Pitch</th><th>Serviço ou público</th><th>Última alteração no Canva</th><th></th></tr>'+(L.length?L.map(p=>`<tr><td><b>${esc(p.titulo)}</b>${p.paginas?`<br><small>${esc(p.paginas)} páginas</small>`:''}</td><td><small>${esc(p.servico||'')}</small>${p.obs?`<br><small style="color:#8FA0B6">${esc(p.obs)}</small>`:''}</td><td><small>${fmt(p.editado)}</small></td><td style="white-space:nowrap"><button class="ab solid" type="button" data-pit="${esc(p.id)}">Abrir no Canva</button><button class="ab" type="button" data-pite="${esc(p.id)}">Editar</button></td></tr>`).join(''):'<tr><td colspan="4"><small>Nenhum pitch cadastrado.</small></td></tr>')+'</table>';}
function pitchModal(id){if(!temArea('com'))return;const p=id?PITCH[id]:{};
 modal(`<h3>${id?'Editar pitch':'Novo pitch'}</h3><p>O pitch fica no Canva. Aqui guardamos só o link e as informações para achar rápido.</p>
 ${fld('ptT','Nome do pitch',p.titulo,'text','required')}${fld('ptS','Serviço ou público',p.servico)}
 <div class="g2f">${fld('ptL','Link do Canva',p.link,'url','placeholder="https://www.canva.com/design/..."')}${fld('ptD','Última alteração no Canva',p.editado,'date')}</div>
 <label for="ptO">Observações</label><textarea id="ptO">${esc(p.obs||'')}</textarea>${id&&isAdmin()?'<label class="pe-ck"><input type="checkbox" id="ptX"> Retirar da lista</label>':''}`,
 async f=>{const g=k=>f.querySelector(k).value.trim();if(!g('#ptT'))return 'Informe o nome do pitch.';const l=g('#ptL');if(l&&!safeUrl(l))return 'O link precisa começar com https://';
  const d=Object.assign({},p,{titulo:g('#ptT'),servico:g('#ptS'),link:l,editado:g('#ptD'),obs:g('#ptO')});const x=f.querySelector('#ptX');if(x&&x.checked)d.inativo=true;if(!id){d.criadoEm=new Date().toISOString();d.criadoLogin=LOGIN.nome;}
  await saveDoc('pitches',id||negId('pit'),d);toast('Pitch salvo.');},false,{wide:true});}
function comTab(t){setTimeout(()=>drvRender('com'),0);cTab=t;document.querySelectorAll('#ptCom [data-ct]').forEach(b=>b.classList.toggle('solid',b.dataset.ct===t));$('#cProp').classList.toggle('hide',t!=='prop');$('#cPitch').classList.toggle('hide',t!=='pitch');$('#pNova').classList.toggle('hide',t!=='prop');$('#pImp').classList.toggle('hide',t!=='prop');$('#pitNovo').classList.toggle('hide',t!=='pitch');if(t==='pitch')renderPitch();else renderCom();}
// ---------- Biblioteca KC (toda a equipe)
const BSEC=[['vagas','Vagas'],['posts','Posts'],['mensagens','Mensagens KC'],['blog','Blog'],['outros','Outros']];
const BREDE=['LinkedIn','Instagram','LinkedIn e Instagram','Blog do site','Outra'];
const BTIPO=['Boas-vindas de colaborador','Cartão de Natal e fim de ano','Mensagem para cliente','Onboarding','Outra'];
let BIB={},bibOn=false,bTab='vagas';
function loadBib(){if(bibOn)return;loadAcc().then(()=>{if(!adb||bibOn)return;bibOn=true;adb.collection('biblioteca').onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());BIB=n;renderBib();},()=>{});});}
const BINFO={vagas:'Modelos de divulgação de vaga. Para uma vaga nova, duplique o modelo no Canva e edite a cópia.',posts:'Posts das redes da KC, com a rede onde vai (ou foi) publicado e o assunto.',mensagens:'Mensagens da KC: boas-vindas, fim de ano, clientes e outras ocasiões.',blog:'Conteúdos do blog da KC, por assunto.',outros:'Checklists, onboarding de colaboradores, etiquetas e outros materiais.'};
function renderBib(){if($('#ptBib').classList.contains('hide'))return;document.querySelectorAll('#ptBib [data-bt]').forEach(b=>{const n=Object.values(BIB).filter(x=>!x.inativo&&x.secao===b.dataset.bt).length;b.classList.toggle('solid',b.dataset.bt===bTab);b.textContent=BSEC.find(s=>s[0]===b.dataset.bt)[1]+' ('+n+')';});
 const q=norm($('#bQ').value);const L=Object.entries(BIB).map(([id,x])=>Object.assign({id},x)).filter(x=>!x.inativo&&x.secao===bTab&&(!q||norm([x.titulo,x.assunto,x.rede,x.tipo,x.obs].join(' ')).includes(q))).sort((a,b)=>(a.ordem||99)-(b.ordem||99)||(b.editado||'').localeCompare(a.editado||''));
 const c3=bTab==='posts'?'Rede e assunto':bTab==='mensagens'?'Tipo':bTab==='blog'?'Assunto':bTab==='vagas'?'Uso':'Tipo';
 $('#bInfo').textContent=BINFO[bTab];
 $('#bibBody').innerHTML='<table class="adm-t"><tr><th>Material</th><th>'+c3+'</th><th>Última alteração no Canva</th><th></th></tr>'+(L.length?L.map(x=>{const m=bTab==='posts'?[x.rede,x.assunto].filter(Boolean).join(' · '):bTab==='mensagens'?x.tipo:bTab==='blog'?x.assunto:(x.tipo||x.assunto||'');
  return `<tr><td><b>${esc(x.titulo)}</b>${x.formato?`<br><small>${esc(x.formato)}</small>`:''}${x.obs?`<br><small style="color:#8FA0B6">${esc(x.obs)}</small>`:''}</td><td><small>${esc(m||'')}</small></td><td><small>${fmt(x.editado)}</small></td><td style="white-space:nowrap"><button class="ab solid" type="button" data-bo="${esc(x.id)}">Abrir no Canva</button><button class="ab" type="button" data-be="${esc(x.id)}">Editar</button></td></tr>`;}).join(''):'<tr><td colspan="4"><small>Nada nesta seção ainda. Use “Novo material”.</small></td></tr>')+'</table>';}
function bibModal(id){const x=id?BIB[id]:{secao:bTab};
 modal(`<h3>${id?'Editar material':'Novo material'}</h3><p>O material fica no Canva. Aqui guardamos o link e as informações para encontrar e reutilizar.</p>
 ${fld('bfT','Nome do material',x.titulo,'text','required')}
 <div class="g2f">${sel('bfS','Seção',BSEC.map(s=>s[1]),(BSEC.find(s=>s[0]===x.secao)||BSEC[0])[1])}${fld('bfD','Última alteração no Canva',x.editado,'date')}</div>
 <div class="g2f">${fld('bfR','Rede (posts)',x.rede,'text','list="dlRede"')}${fld('bfA','Assunto',x.assunto)}</div>
 <div class="g2f">${fld('bfTp','Tipo (mensagens e outros)',x.tipo,'text','list="dlTipo"')}${fld('bfF','Formato',x.formato,'text','placeholder="Ex.: post 4:5, documento A4"')}</div>
 ${fld('bfL','Link do Canva',x.link,'url','placeholder="https://www.canva.com/design/..."')}
 <label for="bfO">Observações</label><textarea id="bfO">${esc(x.obs||'')}</textarea>${id&&isAdmin()?'<label class="pe-ck"><input type="checkbox" id="bfX"> Retirar da biblioteca</label>':''}
 <datalist id="dlRede">${BREDE.map(r=>`<option value="${esc(r)}">`).join('')}</datalist><datalist id="dlTipo">${BTIPO.map(r=>`<option value="${esc(r)}">`).join('')}</datalist>`,
 async f=>{const g=k=>f.querySelector(k).value.trim();if(!g('#bfT'))return 'Informe o nome do material.';const l=g('#bfL');if(l&&!safeUrl(l))return 'O link precisa começar com https://';
  const sec=(BSEC.find(s=>s[1]===g('#bfS'))||BSEC[0])[0];const d=Object.assign({},x,{secao:sec,titulo:g('#bfT'),editado:g('#bfD'),rede:g('#bfR'),assunto:g('#bfA'),tipo:g('#bfTp'),formato:g('#bfF'),link:l,obs:g('#bfO')});const xx=f.querySelector('#bfX');if(xx&&xx.checked)d.inativo=true;
  if(!id){d.criadoEm=new Date().toISOString();d.criadoLogin=LOGIN.nome;}await saveDoc('biblioteca',id||negId('b'),d);bTab=sec;renderBib();toast('Material salvo.');},false,{wide:true});}

async function saveDoc(col,id,d){if(!adb)throw new Error('Sem conexão com a base. Entre na sua conta Claude e tente de novo.');const nd=Object.assign({},d,stampN());const M={propostas:PROP,contratos:CONT,modelos:MODS,pitches:PITCH,biblioteca:BIB}[col];const existia=!!(M&&M[id]);if(M)M[id]=nd;await adb.doc(col+'/'+id).set(nd);
 const AR={propostas:'com',pitches:'com',contratos:'jur',modelos:'jur',biblioteca:'bib'}[col]||'portal';const NM={propostas:'proposta',pitches:'pitch',contratos:'contrato',modelos:'modelo de contrato',biblioteca:'material'}[col]||col;logEv(AR,(nd.inativo?'Retirou ':existia?'Alterou ':'Criou ')+NM,nd.titulo||nd.nome||id,nd.status||nd.secao||'');renderNeg();if(col==='pitches'&&cTab==='pitch')renderPitch();if(col==='biblioteca')renderBib();}
// Atualiza o CRM a partir do Comercial e do Jurídico
const SITPROSP=['Lead frio','Contato','Ex-cliente'];
async function syncCRM(ids,{texto,canal,sit,forceSit,proj}){if(!db)return 0;let n=0;for(const id of ids||[]){const c=byId[id];if(!c)continue;const cur=REG[id]||{};const f={};
 f.historico=(cur.historico||[]).concat([{data:iso(TODAY),tipo:canal,texto,por:me||null,porLogin:LOGIN?LOGIN.nome:null,em:new Date().toISOString()}]).slice(-200);
 if(forceSit&&c.situacao!==forceSit&&!(c.situacao==='Cliente ativo'&&forceSit!=='Ex-cliente'&&forceSit!=='Cliente ativo'))f.situacao=forceSit;else if(sit&&SITPROSP.includes(c.situacao))f.situacao=sit;
 if(proj&&!c.projetos.includes(proj))f.projetos=c.projetos.concat([proj]);await writeReg(id,f);n++;}return n;}
function nomeC(id){const c=byId[id];return c?(c.nome||c.email):'(contato removido)';}
function negFicha(id){const out=[];if(temArea('com'))for(const [pid,p] of Object.entries(PROP))if((p.contatos||[]).includes(id))out.push(`Proposta “${esc(p.titulo)}” · ${esc(p.status)}${p.dataEnvio?' · '+fmt(p.dataEnvio):''}`);
 if(temArea('jur'))for(const [cid,k] of Object.entries(CONT))if((k.contatos||[]).includes(id))out.push(`Contrato “${esc(k.titulo)}” (${esc(k.tipo||'')}) · ${esc(k.status)}${k.link?` · <a href="${esc(safeUrl(k.link))}" target="_blank" rel="noopener">abrir contrato</a>`:''}`);
 return out.length?`<dt>Propostas e contratos</dt><dd>${out.join('<br>')}</dd>`:'';}
// Seletor de contatos do CRM
function contactPicker(m,sel,empInput){const box=m.querySelector('.cp'),ch=box.querySelector('.cp-chips'),inp=box.querySelector('input'),res=box.querySelector('.cp-res'),sug=box.querySelector('.cp-sug');
 const draw=()=>{ch.innerHTML=sel.map(id=>`<span>${esc(nomeC(id))}<button type="button" data-rmc="${esc(id)}" aria-label="Remover">×</button></span>`).join('')||'<small style="color:#8FA0B6">Nenhum contato selecionado</small>';
  const e=norm(empInput&&empInput.value);const L=e.length>=3?C.filter(c=>norm(c.empresa).includes(e)&&!sel.includes(c.id)):[];sug.innerHTML=L.length?`<button type="button" class="ab" data-addemp>Adicionar os ${L.length} contato(s) de “${esc(empInput.value)}”</button>`:'';sug._L=L;};
 inp.addEventListener('input',()=>{const q=norm(inp.value);if(q.length<2){res.innerHTML='';return;}const L=C.filter(c=>!sel.includes(c.id)&&norm(c.nome+' '+c.email+' '+c.empresa).includes(q)).slice(0,12);
  res.innerHTML=L.map(c=>`<button type="button" data-addc="${esc(c.id)}"><b>${esc(c.nome||c.email)}</b> <small>${esc([c.empresa,c.email,c.situacao].filter(Boolean).join(' · '))}</small></button>`).join('')||'<small style="display:block;padding:8px 11px;color:#8FA0B6">Ninguém encontrado no CRM.</small><button type="button" class="ab" data-qnew style="margin:0 0 8px 11px">Cadastrar no CRM e vincular</button>';});
 box.addEventListener('click',e=>{const a=e.target.closest('[data-addc]');if(a){sel.push(a.dataset.addc);inp.value='';res.innerHTML='';if(empInput&&!empInput.value&&byId[a.dataset.addc])empInput.value=byId[a.dataset.addc].empresa||'';draw();return;}
  const r=e.target.closest('[data-rmc]');if(r){sel.splice(sel.indexOf(r.dataset.rmc),1);draw();return;}
  if(e.target.closest('[data-qnew]')){const q=inp.value.trim();res.innerHTML=`<div class="qn"><input data-q="n" placeholder="Nome completo" value="${esc(/@/.test(q)?'':q)}"><input data-q="e" placeholder="E-mail" value="${esc(/@/.test(q)?q:'')}"><input data-q="t" placeholder="Telefone"><input data-q="c" placeholder="Empresa" value="${esc(empInput?empInput.value:'')}"><button type="button" class="ab solid" data-qsave>Cadastrar e vincular</button></div>`;return;}
  if(e.target.closest('[data-qsave]')){const v=k=>res.querySelector('[data-q='+k+']').value.trim();if(!v('n')){toast('Informe o nome.');return;}quickCRM(v('n'),v('e'),v('t'),v('c'),'Contato').then(id=>{if(!sel.includes(id))sel.push(id);inp.value='';res.innerHTML='';draw();toast('Cadastrado no CRM e vinculado.');}).catch(er=>toast(er.message||'Não foi possível cadastrar.'));return;}if(e.target.closest('[data-addemp]')){sug._L.forEach(c=>sel.push(c.id));draw();}});
 if(empInput)empInput.addEventListener('input',draw);draw();}
const CPHTML='<label>Contatos (do CRM)</label><div class="cp"><div class="cp-chips"></div><div class="pw"><input placeholder="Buscar por nome, e-mail ou empresa"></div><div class="cp-res"></div><div class="cp-sug" style="margin:-6px 0 12px"></div></div>';
const fld=(id,l,v,t,extra)=>`<div class="fld"><label for="${id}">${l}</label><input id="${id}" type="${t||'text'}" value="${esc(v==null?'':v)}" ${extra||''}></div>`;
const sel=(id,l,opts,v)=>`<div class="fld"><label for="${id}">${l}</label><select id="${id}">${opts.map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`;
// ----- Propostas
function propModal(id,pre){if(!temArea('com'))return;const p=id?PROP[id]:Object.assign({status:'Enviada',dataEnvio:iso(TODAY),contatos:[]},pre||{});const PENDC='Vincular contato do CRM';const ct=(p.contatos||[]).slice();
 modal(`<h3>${id?'Editar proposta':'Nova proposta'}</h3><p>Os contatos escolhidos recebem o registro no CRM a cada mudança de status. Sem contato, a proposta fica só com a empresa e com a pendência de vincular o contato.</p>
 ${fld('pfTit','Proposta (serviço ou título)',p.titulo,'text','required')}
 <div class="g2f">${fld('pfEmp','Empresa',p.empresa,'text','list="dlEmp"')}${fld('pfProj','Projeto',p.projeto||'KC Assessoria','text','list="dlProjN"')}</div>
 ${CPHTML}
 <div class="g2f">${sel('pfSt','Status',PSTAT,p.status)}${fld('pfVal','Valor (R$)',p.valor!=null?String(p.valor).replace('.',','):'')}${fld('pfData','Data de envio',p.dataEnvio,'date')}${fld('pfVal2','Validade da proposta',p.validade,'date')}</div>
 <div class="g2f">${fld('pfLink','Link da proposta (Drive ou Canva)',p.link,'url','placeholder="https://..."')}${fld('pfCv','Última alteração no Canva',p.canvaEditado,'date')}</div>
 ${fld('pfPend','Pendência',p.pendencia,'text','placeholder="Ex.: definir status, vincular contato"')}
 <label for="pfObs">Observações</label><textarea id="pfObs">${esc(p.obs||'')}</textarea>
 <datalist id="dlEmp">${[...new Set(C.map(c=>c.empresa).filter(Boolean))].slice(0,3000).map(e=>`<option value="${esc(e)}">`).join('')}</datalist><datalist id="dlProjN">${projList().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`,
 async f=>{const g=k=>f.querySelector(k).value.trim();const tit=g('#pfTit');if(!tit)return 'Informe o título da proposta.';const st=g('#pfSt');const link=g('#pfLink');let pend=g('#pfPend');if(!ct.length&&!/contato/i.test(pend))pend=(pend?pend+'; ':'')+PENDC;if(ct.length&&/contato/i.test(pend))pend=pend.split(/;\s*/).filter(x=>!/contato/i.test(x)).join('; ');if(st==='A definir'&&!/status/i.test(pend))pend=(pend?pend+'; ':'')+'Definir status';if(st!=='A definir')pend=pend.split(/;\s*/).filter(x=>!/definir status/i.test(x)).join('; ');if(link&&!safeUrl(link))return 'O link precisa começar com https://';
  const nid=id||negId('p');const old=PROP[nid]||{};const d=Object.assign({},old,{titulo:tit,empresa:g('#pfEmp'),projeto:g('#pfProj'),contatos:ct,status:st,valor:parseMoney(g('#pfVal')),dataEnvio:g('#pfData'),validade:g('#pfVal2'),link,canvaEditado:g('#pfCv'),pendencia:pend,obs:g('#pfObs')});
  if(!id){d.criadoEm=new Date().toISOString();d.criadoLogin=LOGIN.nome;}const mud=!id?'Proposta criada ('+st+')':(old.status!==st?'Status: '+old.status+' → '+st:'Proposta atualizada');d.historico=histN(old,mud);
  await saveDoc('propostas',nid,d);
  if(!id||old.status!==st||(old.contatos||[]).join()!==ct.join()){const n=await syncCRM(ct,{canal:'Proposta',texto:'“'+tit+'”: '+st,sit:['Enviada','Em negociação','Aguardando retorno','Aceita'].includes(st)?'Prospect':null,proj:d.projeto});toast('Proposta salva. '+n+' contato(s) atualizados no CRM.');}else toast('Proposta salva.');
  if(st==='Aceita'&&!d.juridicoId&&temArea('jur')&&confirm('Proposta aceita. Enviar agora para o jurídico?'))enviarJur(nid);},false,
 {wide:true,after:m=>contactPicker(m,ct,m.querySelector('#pfEmp'))});}
function enviarJur(pid){const p=PROP[pid];if(!p)return;if(p.juridicoId&&CONT[p.juridicoId]){showPortal('jur');contModal(p.juridicoId);return;}
 contModal(null,{titulo:p.titulo,empresa:p.empresa,contatos:(p.contatos||[]).slice(),valor:p.valor,projeto:p.projeto,tipo:'Cliente',status:'Aguardando minuta',propostaId:pid});}
function renderCom(){if(!temArea('com'))return;const L=Object.entries(PROP).map(([id,p])=>Object.assign({id},p));
 const ab=L.filter(p=>['Enviada','Em negociação','Aguardando retorno','Em elaboração'].includes(p.status));const ac=L.filter(p=>p.status==='Aceita');const fech=L.filter(p=>['Aceita','Recusada','Perdida / sem retorno'].includes(p.status));
 $('#pKpi').innerHTML=`<div><b>${ab.length}</b><small>propostas em aberto</small></div><div><b>${money(ab.reduce((a,p)=>a+(p.valor||0),0))||'R$ 0'}</b><small>valor em negociação</small></div><div><b>${ac.length}</b><small>aceitas</small></div><div><b>${fech.length?Math.round(ac.length/fech.length*100)+'%':'–'}</b><small>conversão (aceitas sobre decididas)</small></div>`;
 const so=$('#pSt');if(so.options.length<2)so.innerHTML+=PSTAT.map(x=>`<option>${esc(x)}</option>`).join('');
 if(!so.querySelector('[value=__pend]'))so.innerHTML+='<option value="__pend">Com pendência</option>';
 const q=norm($('#pQ').value),fs=so.value;const F=L.filter(p=>(!fs||p.status===fs||(fs==='__pend'&&p.pendencia))&&(!q||norm([p.titulo,p.empresa,...(p.contatos||[]).map(nomeC)].join(' ')).includes(q))).sort((a,b)=>(b.dataEnvio||b.canvaEditado||'').localeCompare(a.dataEnvio||a.canvaEditado||''));
 $('#pTab').innerHTML='<tr><th>Envio</th><th>Empresa</th><th>Proposta</th><th>Contatos</th><th>Valor</th><th>Status</th><th></th></tr>'+(F.length?F.map(p=>`<tr><td><small>${p.dataEnvio?fmt(p.dataEnvio):'a definir'}</small>${p.canvaEditado?`<br><small style="color:#8FA0B6">Canva: ${fmt(p.canvaEditado)}</small>`:''}</td><td>${esc(p.empresa)}</td><td><b>${esc(p.titulo)}</b>${p.link&&safeUrl(p.link)?` · <a href="${esc(p.link)}" target="_blank" rel="noopener">abrir</a>`:''}${p.pendencia?`<br><span class="st go">Pendente: ${esc(p.pendencia)}</span>`:''}</td><td><small>${esc((p.contatos||[]).map(nomeC).join(', '))}</small></td><td>${money(p.valor)}</td><td><span class="st ${stCls(p.status)}">${esc(p.status)}</span>${p.juridicoId&&CONT[p.juridicoId]?`<br><small>Jurídico: ${esc(CONT[p.juridicoId].status)}</small>`:''}</td>
 <td style="white-space:nowrap"><button class="ab" type="button" data-pe="${esc(p.id)}">Editar</button>${p.status==='Aceita'&&temArea('jur')?`<button class="ab solid" type="button" data-pj="${esc(p.id)}">${p.juridicoId?'Ver no jurídico':'Enviar para o jurídico'}</button>`:''}</td></tr>`).join(''):'<tr><td colspan="7"><small>Nenhuma proposta ainda. Use “Nova proposta” ou “Importar planilha”.</small></td></tr>');}
// Importar propostas já enviadas
const PCOLS={empresa:/empresa|cliente|company/i,contato:/contato|e-?mail|respons/i,titulo:/proposta|servi[cç]o|t[ií]tulo|escopo|projeto/i,data:/data|envio|enviad/i,valor:/valor|pre[cç]o|investimento|total/i,status:/status|situa/i,link:/link|url|drive/i};
function mapPStat(t){t=norm(t);if(!t)return 'Enviada';if(/aceit|fechad|ganh|aprovad|assinad/.test(t))return 'Aceita';if(/recus|reprov/.test(t))return 'Recusada';if(/perd|sem retorno|cancel/.test(t))return 'Perdida / sem retorno';if(/negoci/.test(t))return 'Em negociação';if(/aguard|retorno|follow/.test(t))return 'Aguardando retorno';if(/elabor|rascunho/.test(t))return 'Em elaboração';return 'Enviada';}
function toIsoD(t){t=String(t||'').trim();let m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];m=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);if(m)return (m[3].length===2?'20'+m[3]:m[3])+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(/^\d{5}$/.test(t)){const d=new Date(Date.UTC(1899,11,30)+(+t)*864e5);return iso(d);}return '';}
async function importProps(file){try{const rows=(await readSheet(file)).filter(r=>r&&r.some(x=>String(x).trim()));if(rows.length<2){toast('Planilha vazia ou sem títulos.');return;}
 const hdr=rows[0].map(x=>String(x).trim());const map={};for(const [k,re] of Object.entries(PCOLS)){const i=hdr.findIndex((h,j)=>re.test(h)&&!Object.values(map).includes(j));if(i>=0)map[k]=i;}
 if(map.titulo==null&&map.empresa==null){toast('Não achei colunas de proposta nem de empresa. Títulos lidos: '+hdr.join(', '));return;}
 const recs=rows.slice(1).map(r=>{const g=k=>map[k]!=null?String(r[map[k]]||'').trim():'';const em=parseEmails(g('contato'));return {titulo:g('titulo')||('Proposta '+g('empresa')),empresa:g('empresa'),emails:em,nomeContato:em.length?'':g('contato'),dataEnvio:toIsoD(g('data')),valor:parseMoney(g('valor')),status:mapPStat(g('status')),link:safeUrl(g('link'))};});
 const semC=recs.filter(r=>!r.emails.some(e=>byEmail[e])).length;const novos=[...new Set(recs.flatMap(r=>r.emails).filter(e=>!byEmail[e]))];
 modal(`<h3>Importar ${recs.length} proposta(s)</h3><p>Colunas reconhecidas: ${esc(Object.entries(map).map(([k,i])=>k+' = '+hdr[i]).join(', '))}.</p><p>${novos.length} e-mail(s) ainda não estão no CRM e serão cadastrados como Prospect. ${semC-novos.length>0?(semC-novos.length)+' proposta(s) sem e-mail ficam só com a empresa; complete os contatos depois em Editar.':''}</p>${fld('ipProj','Projeto para o lote',"KC Assessoria",'text')}`,
  async f=>{const pj=f.querySelector('#ipProj').value.trim();if(novos.length)await applyOps(novos.map(e=>({op:'novo_contato',email:e,situacao:'Prospect',projetos:pj?[pj]:[],origem:'Planilha de propostas '+file.name,empresa:(recs.find(r=>r.emails.includes(e))||{}).empresa||''})));
   let n=0;for(const r of recs){const ids=[...new Set(r.emails.flatMap(e=>(byEmail[e]||[]).map(x=>x.id)))];const id=negId('p');const d={titulo:r.titulo,empresa:r.empresa,projeto:pj,contatos:ids,status:r.status,valor:r.valor,dataEnvio:r.dataEnvio,link:r.link,obs:r.nomeContato?'Contato na planilha: '+r.nomeContato:'',criadoEm:new Date().toISOString(),criadoLogin:LOGIN.nome,origem:'Importação '+file.name};d.historico=histN({},'Importada da planilha ('+r.status+')');await saveDoc('propostas',id,d);
    if(ids.length)await syncCRM(ids,{canal:'Proposta',texto:'“'+r.titulo+'”: '+r.status,sit:['Enviada','Em negociação','Aguardando retorno','Aceita'].includes(r.status)?'Prospect':null,proj:pj});n++;}
   toast(n+' proposta(s) importadas e ligadas ao CRM.');},false,{ok:'Importar'});}catch(e){toast('Não consegui ler a planilha: '+(e&&e.message||''));}}
// ----- Contratos
function modList(){return modsSorted();}
function contModal(id,pre){if(!temArea('jur'))return;const k=id?CONT[id]:Object.assign({status:'Aguardando minuta',tipo:'Cliente',contatos:[]},pre||{});const ct=(k.contatos||[]).slice();const ML=modList();
 modal(`<h3>${id?'Editar contrato':'Novo contrato'}</h3><p>${k.propostaId?'Veio da proposta aceita no Comercial. ':''}Ao marcar como Assinado, informe o link do contrato no Drive. O CRM é atualizado conforme o tipo.</p>
 ${fld('cfTit','Contrato',k.titulo,'text','required')}
 <div class="g2f">${fld('cfEmp','Empresa ou pessoa',k.empresa,'text','list="dlEmpC"')}${sel('cfTipo','Tipo (atualiza o CRM)',CTIPO,k.tipo)}</div>
 ${CPHTML}
 <div class="g2f"><div class="fld"><label for="cfMod">Modelo de contrato</label><select id="cfMod"><option value="">Escolha o modelo</option>${ML.map(m=>`<option ${m.nome===k.modelo?'selected':''}>${esc(m.nome)}</option>`).join('')}</select></div><div class="fld"><label>&nbsp;</label><button class="ab" type="button" id="cfMin" style="padding:10px 12px">Baixar minuta do modelo</button></div>
 ${sel('cfSt','Status',CSTAT,k.status)}${fld('cfVal','Valor (R$)',k.valor!=null?String(k.valor).replace('.',','):'')}
 ${fld('cfIni','Início da vigência',k.inicio,'date')}${fld('cfFim','Fim da vigência',k.fim,'date')}
 ${fld('cfRen','Data de renovação',k.renovacao,'date')}${fld('cfAss','Data da assinatura',k.assinatura,'date')}</div>
 ${fld('cfServ','Serviço ou objeto do contrato',k.servico)}${fld('cfSig','Quem assinou',k.signatarios)}
 <div class="g2f">${fld('cfAvi','Prazo para avisar se renova (aviso prévio)',k.avisoAte,'date')}${fld('cfPend','Pendência',k.pendencia)}</div>
 ${fld('cfLink','Link do contrato assinado no Drive (obrigatório quando Assinado)',k.link,'url','placeholder="https://drive.google.com/..."')}
 <label for="cfDocs">Outros documentos (um por linha: nome | link do Drive)</label><textarea id="cfDocs">${esc((k.docs||[]).map(d=>d.nome+' | '+d.link).join('\n'))}</textarea>
 <label for="cfObs">Observações</label><textarea id="cfObs">${esc(k.obs||'')}</textarea>
 <datalist id="dlEmpC">${[...new Set(C.map(c=>c.empresa).filter(Boolean))].slice(0,3000).map(e=>`<option value="${esc(e)}">`).join('')}</datalist>`,
 async f=>{const g=q=>f.querySelector(q).value.trim();const tit=g('#cfTit');if(!tit)return 'Informe o nome do contrato.';if(!ct.length)return 'Selecione pelo menos um contato do CRM.';const st=g('#cfSt'),link=g('#cfLink');
  if(st==='Assinado'&&!link)return 'Contrato assinado precisa do link do Drive onde ele foi salvo.';if(link&&!safeUrl(link))return 'O link precisa começar com https://';
  const nid=id||negId('c');const old=CONT[nid]||{};const tipo=g('#cfTipo');const d=Object.assign({},old,pre&&!id?pre:{},{titulo:tit,empresa:g('#cfEmp'),tipo,contatos:ct,modelo:g('#cfMod'),status:st,valor:parseMoney(g('#cfVal')),inicio:g('#cfIni'),fim:g('#cfFim'),renovacao:g('#cfRen')||g('#cfFim'),assinatura:g('#cfAss')||(st==='Assinado'&&!old.assinatura?iso(TODAY):old.assinatura||''),link,obs:g('#cfObs'),servico:g('#cfServ'),signatarios:g('#cfSig'),avisoAte:g('#cfAvi'),pendencia:g('#cfPend'),docs:g('#cfDocs').split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(x=>x[0]&&safeUrl(x[1]||'')).map(x=>({nome:x[0],link:x[1]}))});
  if(!id){d.criadoEm=new Date().toISOString();d.criadoLogin=LOGIN.nome;}d.historico=histN(old,!id?'Contrato aberto ('+st+')':(old.status!==st?'Status: '+old.status+' → '+st:'Contrato atualizado'));
  await saveDoc('contratos',nid,d);if(d.propostaId&&PROP[d.propostaId]&&PROP[d.propostaId].juridicoId!==nid){const p=Object.assign({},PROP[d.propostaId],{juridicoId:nid});p.historico=histN(p,'Enviada para o jurídico');await saveDoc('propostas',d.propostaId,p);}
  const mapS={Cliente:'Cliente ativo',Fornecedor:'Fornecedor',Colaborador:'Colaborador',Parceiro:'Parceiro'};
  if(old.status!==st||!id||(old.contatos||[]).join()!==ct.join()){const fs=st==='Assinado'?mapS[tipo]:(st==='Encerrado'&&tipo==='Cliente'?'Ex-cliente':null);const n=await syncCRM(ct,{canal:'Contrato',texto:'“'+tit+'” ('+tipo+'): '+st,forceSit:fs,proj:d.projeto});toast('Contrato salvo. '+n+' contato(s) atualizados no CRM'+(fs?' como '+fs:'')+'.');}else toast('Contrato salvo.');},false,
 {wide:true,after:m=>{contactPicker(m,ct,m.querySelector('#cfEmp'));m.querySelector('#cfMin').onclick=()=>{const nm=m.querySelector('#cfMod').value;const md=modList().find(x=>x.nome===nm);if(!nm){toast('Escolha o modelo primeiro.');return;}if(!md||!safeUrl(md.link)){toast('Este modelo ainda não tem link da minuta. A Katelline cadastra na aba Modelos de contrato.');return;}ackModal(md);};}});}
// ---------- Jurídico: modelos de contrato (sempre link do Drive) e gestão de contratos
let jTab='gest';
const MCATS=['Contratos de colaboradores internos','Consultoria em gestão','Termos aditivos','Contratos de parceria','Prestação de serviços KC','Fornecedores e termos','Em construção (revisar antes de usar)'];
function modsSorted(){return Object.entries(MODS).map(([id,m])=>Object.assign({id},m)).filter(m=>!m.inativo).sort((a,b)=>(MCATS.indexOf(a.categoria)-MCATS.indexOf(b.categoria))||((a.ordem||0)-(b.ordem||0))||String(a.nome).localeCompare(String(b.nome)));}
function ackModal(md){if(!md)return;const dl=safeUrl(md.download||'')||safeUrl(md.link||''),cp=safeUrl(md.copia||''),vw=safeUrl(md.link||'');
 modal(`<h3>Baixar minuta</h3><p><b>${esc(md.nome)}</b>${md.categoria?'<br><small>'+esc(md.categoria)+'</small>':''}</p>
 ${md.alerta||md.obs?`<div class="j-warn"><b>Atenção</b><br>${esc(md.obs||'Este documento estava na pasta Em construção. Revise a minuta antes de utilizá-la.')}</div>`:''}
 <div class="j-alert"><b>Atenção</b><p>Este link é da <b>versão original</b> do modelo, que <b>não deve ser editada</b>. Para usar a minuta, faça o download e edite no seu computador, ou faça uma cópia no Drive e edite a cópia no Google Docs.</p>
 <label class="pe-ck"><input type="checkbox" id="ackOk"> Estou ciente e não vou editar o documento original.</label></div>
 <div class="j-btns">${dl?`<a class="ab solid j-dis" aria-disabled="true" data-href="${esc(dl)}" target="_blank" rel="noopener">Fazer download da minuta</a>`:''}${cp?`<a class="ab j-dis" aria-disabled="true" data-href="${esc(cp)}" target="_blank" rel="noopener">Fazer uma cópia no Drive</a>`:''}${vw&&!cp?`<a class="ab j-dis" aria-disabled="true" data-href="${esc(vw)}" target="_blank" rel="noopener">Abrir no Drive</a>`:''}</div>`,async()=>{},false,{wide:true,noOk:true,after:m=>{
  const ck=m.querySelector('#ackOk');const bs=[...m.querySelectorAll('.j-dis')];const upd=()=>bs.forEach(a=>{if(ck.checked){a.href=a.dataset.href;a.removeAttribute('aria-disabled');a.classList.remove('off');}else{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.classList.add('off');}});ck.onchange=()=>{upd();if(ck.checked)logEv('jur','Ciente: não editar o original',md.nome,'Modelo de contrato');};upd();
  bs.forEach(a=>a.addEventListener('click',e=>{if(!ck.checked){e.preventDefault();toast('Marque “Estou ciente” para liberar o download.');return;}logEv('jur','Baixou ou copiou minuta',md.nome,'');}));}});}
function modEdit(id){if(!isAdmin())return;const m=id?MODS[id]:{nome:'',categoria:MCATS[0],link:'',download:'',copia:'',obs:'',alerta:false};
 modal(`<h3>${id?'Editar modelo':'Novo modelo'}</h3><p>Cole os links do Drive. O documento original fica no Drive; o portal só aponta para ele.</p>
 ${fld('meN','Nome do modelo',m.nome)}${sel('meC','Categoria',MCATS,m.categoria)}${fld('meL','Link para abrir no Drive',m.link,'url')}${fld('meD','Link de download (opcional)',m.download,'url')}${fld('meP','Link para fazer cópia (Google Docs, opcional)',m.copia,'url')}
 <label for="meO">Observação</label><textarea id="meO">${esc(m.obs||'')}</textarea><label class="pe-ck"><input type="checkbox" id="meA"${m.alerta?' checked':''}> Mostrar alerta de revisão antes do download</label>${id?'<button type="button" class="ab" id="meX">Retirar da lista</button>':''}`,
 async f=>{const g=q=>f.querySelector(q).value.trim();if(!g('#meN'))return 'Informe o nome.';for(const q of ['#meL','#meD','#meP'])if(g(q)&&!safeUrl(g(q)))return 'Os links precisam começar com https://';
  await saveDoc('modelos',id||negId('m'),Object.assign({},m,{nome:g('#meN'),categoria:g('#meC'),link:g('#meL'),download:g('#meD'),copia:g('#meP'),obs:g('#meO'),alerta:f.querySelector('#meA').checked}));toast('Modelo salvo.');},false,{wide:true,after:mm=>{const x=mm.querySelector('#meX');if(x)x.onclick=async()=>{await saveDoc('modelos',id,Object.assign({},m,{inativo:true}));mm.remove();toast('Modelo retirado da lista.');};}});}
function renderMods(){const L=modsSorted();const cats=MCATS.filter(c=>L.some(m=>m.categoria===c)).concat([...new Set(L.map(m=>m.categoria).filter(c=>!MCATS.includes(c)))]);
 $('#jModBody').innerHTML=(isAdmin()?'<div style="margin-bottom:12px"><button class="ab solid" type="button" data-me="">Novo modelo</button></div>':'')+(L.length?cats.map(c=>`<h4 class="pe-h4">${esc(c||'Outros')}</h4><table class="adm-t"><colgroup><col style="width:38%"><col style="width:40%"><col style="width:22%"></colgroup>${L.filter(m=>m.categoria===c).map(m=>`<tr><td><b>${esc(m.nome)}</b>${m.arquivo?`<br><small>${esc(m.arquivo)}</small>`:''}</td><td>${m.alerta?'<span class="st go">Revisar antes de usar</span> ':''}<small>${esc(m.obs||'')}</small></td><td style="white-space:nowrap;text-align:right"><button class="ab solid" type="button" data-mdl="${esc(m.id)}">Baixar minuta</button>${isAdmin()?`<button class="ab" type="button" data-me="${esc(m.id)}">Editar</button>`:''}</td></tr>`).join('')}</table>`).join(''):'<small class="pe-hint">Nenhum modelo cadastrado.</small>');}
function jurAlertas(k){const hoje=iso(TODAY),em60=iso(new Date(TODAY.getTime()+60*864e5));const out=[];if(!['Assinado'].includes(k.status))return out;
 if(k.avisoAte){if(k.avisoAte<hoje)out.push(['no','Prazo de aviso prévio passou em '+fmt(k.avisoAte)]);else if(k.avisoAte<=em60)out.push(['go','Decidir renovação até '+fmt(k.avisoAte)]);}
 if(k.fim&&k.fim<hoje)out.push(['no',(k.fimLabel||'Vigência')+' terminou em '+fmt(k.fim)]);else if(k.fim&&k.fim<=em60)out.push(['go',(k.fimLabel||'Vigência')+' termina em '+fmt(k.fim)]);return out;}
function renderJur(){if(!temArea('jur'))return;document.querySelectorAll('[data-jt]').forEach(b=>{const on=b.dataset.jt===jTab;b.classList.toggle('solid',on);b.setAttribute('aria-selected',on);});$('#jGest').classList.toggle('hide',jTab!=='gest');$('#jMod').classList.toggle('hide',jTab!=='mod');$('#cNovo').classList.toggle('hide',jTab!=='gest');
 if(jTab==='mod'){renderMods();return;}
 const L=Object.entries(CONT).map(([id,k])=>Object.assign({id},k));const hoje=iso(TODAY);const em60=iso(new Date(TODAY.getTime()+60*864e5));
 const and=L.filter(k=>!['Assinado','Encerrado','Cancelado'].includes(k.status));const ass=L.filter(k=>k.status==='Assinado');const alr=ass.filter(k=>jurAlertas(k).length);
 $('#cKpi').innerHTML=`<div><b>${ass.length}</b><small>contratos assinados e vigentes</small></div><div><b>${and.length}</b><small>em andamento ou com pendência</small></div><div><b>${alr.length}</b><small>com prazo de renovação ou vencimento em até 60 dias</small></div><div><b>${L.filter(k=>k.status==='Encerrado').length}</b><small>encerrados (histórico)</small></div>`;
 const ev=[];ass.forEach(k=>{if(k.avisoAte)ev.push({d:k.avisoAte,t:'Prazo para avisar se renova',k});if(k.fim)ev.push({d:k.fim,t:k.fimLabel||'Fim da vigência',k});else if(k.renovacao)ev.push({d:k.renovacao,t:'Renovação',k});});ev.sort((a,b)=>a.d.localeCompare(b.d));
 $('#cRen').innerHTML=ev.length?ev.map(e=>`<div class="${e.d<=em60?'alerta':''}${e.d<hoje?' venc':''}"><b>${fmt(e.d)}${e.d<hoje?' · já passou':''}</b>${esc(e.t)}<br><small>${esc(e.k.empresa)} · ${esc(e.k.titulo)}</small></div>`).join(''):'<small style="color:#8FA0B6">Nenhum contrato assinado com data de vigência ou renovação.</small>';
 const so=$('#cSt');if(so.options.length<2)so.innerHTML+=CSTAT.map(x=>`<option>${esc(x)}</option>`).join('');const tp=$('#cTp');if(tp.options.length<2)tp.innerHTML+=CTIPO.map(x=>`<option>${esc(x)}</option>`).join('');
 const q=norm($('#cQ').value);const ord={'Assinado':0,'Pendente: anexar contrato assinado':1};const F=L.filter(k=>(!so.value||k.status===so.value)&&(!tp.value||k.tipo===tp.value)&&(!q||norm([k.titulo,k.empresa,k.servico,...(k.contatos||[]).map(nomeC)].join(' ')).includes(q))).sort((a,b)=>((ord[a.status]??(a.status==='Encerrado'?9:5))-(ord[b.status]??(b.status==='Encerrado'?9:5)))||(b.assinatura||'').localeCompare(a.assinatura||''));
 $('#cTab').innerHTML='<tr><th>Empresa e contrato</th><th>Tipo</th><th>Contatos</th><th>Assinatura e vigência</th><th>Status</th><th></th></tr>'+(F.length?F.map(k=>{const al=jurAlertas(k);return `<tr><td><b>${esc(k.empresa)}</b><br>${esc(k.titulo)}${k.servico?`<br><small>${esc(k.servico)}</small>`:''}</td><td>${esc(k.tipo||'')}</td><td><small>${esc((k.contatos||[]).map(nomeC).join(', '))}</small>${k.signatarios?`<br><small>Assinaram: ${esc(k.signatarios)}</small>`:''}</td>
 <td><small>${k.assinatura?'Assinado em '+fmt(k.assinatura):''}${k.inicio||k.fim?`<br>${k.inicio?fmt(k.inicio):'…'} a ${k.fim?fmt(k.fim):'sem prazo'}`:''}${k.valor!=null&&k.valor!==''?`<br>${money(k.valor)}${k.valorTipo?' '+esc(k.valorTipo):''}`:''}</small></td>
 <td><span class="st ${stCls(k.status)}">${esc(k.status)}</span>${al.map(([c,t])=>`<br><span class="st ${c}" style="display:inline-block;margin-top:4px">${esc(t)}</span>`).join('')}${k.pendencia?`<br><small style="color:#F0CD8A">Pendência: ${esc(k.pendencia)}</small>`:''}</td>
 <td style="white-space:nowrap"><button class="ab" type="button" data-ce="${esc(k.id)}">Editar</button>${k.link&&safeUrl(k.link)?`<a class="ab" href="${esc(k.link)}" target="_blank" rel="noopener">Contrato assinado</a>`:''}${(k.docs||[]).filter(d=>safeUrl(d.link)).map(d=>`<br><a class="ab" href="${esc(d.link)}" target="_blank" rel="noopener">${esc(d.nome)}</a>`).join('')}</td></tr>`;}).join(''):'<tr><td colspan="6"><small>Nenhum contrato com estes filtros.</small></td></tr>');}
// Cadastro rápido no CRM a partir do seletor de contatos
async function quickCRM(nome,email,telefone,empresa,sit){if(!db)throw new Error('Sem conexão com a base.');email=String(email||'').trim().toLowerCase();if(email&&byEmail[email]&&byEmail[email].length)return byEmail[email][0].id;const id='nov-'+Date.now().toString(36);
 await writeReg(id,{novo:true,nome,email,telefone:telefone||'',empresa:empresa||'',cargo:'',nota:'',situacao:sit||'Contato',entrada:iso(TODAY),origem:'Cadastro pelo Jurídico/Comercial',criadoLogin:LOGIN?LOGIN.nome:null,criadoEm:new Date().toISOString()});build();return id;}

function renderNeg(){if(!$('#ptCom').classList.contains('hide')){renderCom();drvRender('com');}if(!$('#ptJur').classList.contains('hide'))renderJur();}
$('#pNova').onclick=()=>propModal(null);
$('#pitNovo').onclick=()=>pitchModal(null);
$('#ptCom').addEventListener('click',e=>{const t=e.target.closest('[data-ct]');if(t){comTab(t.dataset.ct);return;}const o=e.target.closest('[data-pit]');if(o){canvaAck(PITCH[o.dataset.pit],'com');return;}const ed=e.target.closest('[data-pite]');if(ed){pitchModal(ed.dataset.pite);return;}});
$('#bNovo').onclick=()=>bibModal(null);$('#bQ').addEventListener('input',renderBib);
$('#ptBib').addEventListener('click',e=>{const t=e.target.closest('[data-bt]');if(t){bTab=t.dataset.bt;$('#bQ').value='';renderBib();return;}const o=e.target.closest('[data-bo]');if(o){canvaAck(BIB[o.dataset.bo],'bib');return;}const ed=e.target.closest('[data-be]');if(ed){bibModal(ed.dataset.be);return;}});$('#pImp').onclick=()=>$('#pImpF').click();$('#pImpF').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importProps(f);};
$('#cNovo').onclick=()=>contModal(null);
$('#ptJur').addEventListener('click',e=>{const t=e.target.closest('[data-jt]');if(t){jTab=t.dataset.jt;renderJur();return;}const d=e.target.closest('[data-mdl]');if(d){ackModal(MODS[d.dataset.mdl]&&Object.assign({id:d.dataset.mdl},MODS[d.dataset.mdl]));return;}const me=e.target.closest('[data-me]');if(me){modEdit(me.dataset.me||null);}});
['#pQ','#pSt'].forEach(x=>$(x).addEventListener('input',renderCom));['#cQ','#cSt','#cTp'].forEach(x=>$(x).addEventListener('input',renderJur));
document.addEventListener('click',e=>{const a=e.target.closest('[data-pe]');if(a){propModal(a.dataset.pe);return;}const j=e.target.closest('[data-pj]');if(j){const p=PROP[j.dataset.pj];if(p&&p.juridicoId&&CONT[p.juridicoId]){showPortal('jur');contModal(p.juridicoId);}else enviarJur(j.dataset.pj);return;}const c=e.target.closest('[data-ce]');if(c){contModal(c.dataset.ce);}});

// ---------- Tutoriais (atualizar a cada regra nova aprovada pela Katelline)
// ----- Financeiro: fechamentos, DRE, painel BI e notas fiscais
var FIN={},NFS={},finOn=false,fTab='dash',FF={ano:null,de:1,ate:12,tipo:'',sub:'',cat:'',q:'',item:''},nfF={ano:'',cli:'',q:''},dreVis='mensal';
const FMES=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const FMESL=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const FBASE=['rb_cons','rb_ass','rb_tre','imp','desc','c_cons','c_ass','c_tre','d_adm','d_com','d_ger','depr','r_fin','d_fin','r_nop','d_nop','ir','div'];
const FMAP=[['receita com prestacao de servicos (consultoria)','rb_cons'],['receita com prestacao de servicos (assessoria)','rb_ass'],['receita com vendas','rb_tre'],['(-) impostos','imp'],['(-) descontos','desc'],['(-) custos consultoria','c_cons'],['(-) custos assessoria','c_ass'],['(-) custos treinamento','c_tre'],['despesas administrativas','d_adm'],['despesas comerciais','d_com'],['despesas gerais','d_ger'],['(-) depreciac','depr'],['(+) receitas financeiras','r_fin'],['(-) despesas financeiras','d_fin'],['(+) receitas nao operacionais','r_nop'],['(-) despesas nao operacionais','d_nop'],['(-) despesa com imposto de renda','ir'],['(-) distribuicao de dividendos','div']];
const FC={rec:'#338ced',gas:'#e76624',res:'#00a888'};
const R2=v=>Math.round((+v||0)*100)/100;
const brl=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const brl0=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const kbrl=v=>{const a=Math.abs(v);return (v<0?'-':'')+(a>=1000?'R$ '+(a/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':'R$ '+Math.round(a));};
const n0=v=>Math.round(+v||0).toLocaleString('pt-BR');
const pct=v=>v==null||!isFinite(v)?'–':(v*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
function loadFin(){if(finOn)return;loadAcc().then(()=>{if(!adb||finOn)return;finOn=true;
 adb.collection('fin_mes').onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());FIN=n;if(FF.ano==null){const a=finAnos();FF.ano=a[a.length-1]||new Date().getFullYear();}renderFin();},()=>{});
 adb.collection('fin_nf').onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());NFS=n;renderFin();},()=>{});});}
function finAnos(){return [...new Set(Object.values(FIN).map(d=>d.ano))].sort();}
function calcDre(lanc){const b={};FBASE.forEach(k=>b[k]=0);(lanc||[]).forEach(l=>{const t=norm(l.tipo),s=norm(l.sub),v=+l.v||0;
 if(t==='receita'){if(s.includes('assessoria'))b.rb_ass+=v;else if(s.includes('treinamento'))b.rb_tre+=v;else b.rb_cons+=v;}
 else if(t.startsWith('deducao'))b.imp+=v;
 else if(t==='custo'){if(s.includes('assessoria'))b.c_ass+=v;else if(s.includes('treinamento'))b.c_tre+=v;else b.c_cons+=v;}
 else if(t==='despesa'){if(s.includes('comercial'))b.d_com+=v;else if(s.includes('geral'))b.d_ger+=v;else if(s.includes('administrativa'))b.d_adm+=v;}});
 FBASE.forEach(k=>b[k]=R2(b[k]));return b;}
function derDre(b){const d=Object.assign({},b);FBASE.forEach(k=>d[k]=+d[k]||0);
 d.rb=d.rb_cons+d.rb_ass+d.rb_tre;d.rl=d.rb-d.imp-d.desc;d.cus=d.c_cons+d.c_ass+d.c_tre;d.lb=d.rl-d.cus;d.dop=d.d_adm+d.d_com+d.d_ger;d.ebitda=d.lb-d.dop;d.ebit=d.ebitda-d.depr;d.lair=d.ebit+d.r_fin-d.d_fin+d.r_nop-d.d_nop;d.rliq=d.lair-d.ir;d.rret=d.rliq-d.div;
 d.gastos=d.imp+d.desc+d.cus+d.dop+d.depr+d.d_fin+d.d_nop+d.ir;
 const m=x=>d.rl?x/d.rl:null;d.mb=m(d.lb);d.mebitda=m(d.ebitda);d.mebit=m(d.ebit);d.mliq=m(d.rliq);return d;}
function mesDoc(a,m){const d=FIN[a+'-'+String(m).padStart(2,'0')];return d&&!d.vazio?d:undefined;}
function dreMes(a,m){const doc=mesDoc(a,m);if(!doc)return null;return derDre(doc.dre||calcDre(doc.lanc));}
function sumDre(list){const b={};FBASE.forEach(k=>b[k]=0);list.forEach(d=>{if(d)FBASE.forEach(k=>b[k]+=+d[k]||0);});return derDre(b);}
function fMeses(){const o=[];for(let m=FF.de;m<=FF.ate;m++)o.push(m);return o;}
function retMes(doc){return doc&&doc.ret?Object.values(doc.ret).reduce((a,b)=>a+(+b||0),0):0;}
function caixaAte(a,m){for(let i=m;i>=1;i--){const d=mesDoc(a,i);if(d&&d.caixa!=null)return {v:d.caixa,m:i,nota:d.caixaNota};}return null;}
function finLanc(opts){opts=opts||{};const a=opts.ano!=null?opts.ano:FF.ano,out=[];const ms=opts.meses||fMeses();
 ms.forEach(m=>{const d=mesDoc(a,m);if(!d)return;(d.lanc||[]).forEach((l,i)=>out.push(Object.assign({mes:m,ano:a,_i:i},l)));});
 const q=norm(FF.q);return out.filter(l=>(!FF.tipo||l.tipo===FF.tipo)&&(!FF.sub||(l.sub||'Sem classificação')===FF.sub)&&(!FF.cat||(l.cat||'Sem categoria')===FF.cat)&&(!FF.item||norm(l.desc)===FF.item)&&(!q||norm(l.desc+' '+(l.obs||'')).includes(q)));}
function gSub(l){const t=norm(l.tipo);if(t.startsWith('deducao'))return 'Impostos sobre a receita';if(t==='custo')return 'Custo '+(l.sub||'sem classificação').replace(/^custo\s*/i,'');return l.sub||'Sem classificação';}
// ---------- gráficos (SVG, sem bibliotecas)
function ticks(mn,mx){const st=niceMax((mx-mn)/4);const a=Math.floor(mn/st)*st,b=Math.ceil(mx/st)*st;const o=[];for(let v=a;v<=b+st/2;v+=st)o.push(Math.round(v*1e6)/1e6);return o;}
function niceMax(v){if(v<=0)return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),n=v/p;return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p;}
function chartMes(rows){// rows: [{m,rec,gas,res,on}]
 const W=1000,H=300,L=72,R=14,T=16,B=34,iw=W-L-R,ih=H-T-B;const vals=rows.flatMap(r=>[r.rec,r.gas,r.res]);const tk=ticks(Math.min(0,...vals),Math.max(1,...vals));const mn=tk[0],mx=tk[tk.length-1];
 const y=v=>T+ih*(mx-v)/(mx-mn),bw=iw/Math.max(rows.length,1),g=2,b=Math.min(22,(bw-16)/2);let s='';
 tk.forEach(v=>{s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="fg"/><text x="${L-8}" y="${y(v)+4}" class="fx" text-anchor="end">${kbrl(v)}</text>`;});
 s+=`<line x1="${L}" x2="${W-R}" y1="${y(0)}" y2="${y(0)}" class="f0"/>`;
 const bar=(x,v,c)=>{const y0=y(0),y1=y(v),h=Math.abs(y1-y0);if(h<.5)return '';const top=Math.min(y0,y1),r=Math.min(4,h,b/2);return v>=0?`<path d="M${x},${y0}V${top+r}Q${x},${top} ${x+r},${top}H${x+b-r}Q${x+b},${top} ${x+b},${top+r}V${y0}Z" fill="${c}"/>`:`<path d="M${x},${y0}V${top+h-r}Q${x},${top+h} ${x+r},${top+h}H${x+b-r}Q${x+b},${top+h} ${x+b},${top+h-r}V${y0}Z" fill="${c}"/>`;};
 let pts=[];rows.forEach((r,i)=>{const cx=L+bw*i+bw/2,x0=cx-b-g/2;s+=`<g class="${r.on===false?'fdim':''}">${bar(x0,r.rec,FC.rec)}${bar(cx+g/2,r.gas,FC.gas)}</g>`;pts.push([cx,y(r.res)]);
  s+=`<text x="${cx}" y="${H-12}" class="fx" text-anchor="middle">${FMES[r.m-1]}</text>`;
  s+=`<rect x="${L+bw*i}" y="${T}" width="${bw}" height="${ih+B-6}" fill="transparent" class="fhit" data-fmes="${r.m}" data-tip="<b>${FMESL[r.m-1]} de ${FF.ano}</b><br>Receita bruta: ${brl(r.rec)}<br>Custos, despesas e impostos: ${brl(r.gas)}<br>Resultado líquido: ${brl(r.res)}<br><small>Clique para filtrar o mês</small>"/>`;});
 if(pts.length)s+=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${FC.res}" stroke-width="2" pointer-events="none"/>`+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${FC.res}" stroke="#17304A" stroke-width="2" pointer-events="none"/>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" class="fsvg" role="img" aria-label="Receita, gastos e resultado por mês">${s}</svg>`;}
function chartLines(rows,series,fmtY,label){// rows [{m,...}], series [[key,nome,cor]]
 const W=600,H=260,L=64,R=64,T=14,B=30,iw=W-L-R,ih=H-T-B;const vals=rows.flatMap(r=>series.map(s=>r[s[0]])).filter(v=>v!=null&&isFinite(v));
 if(!vals.length)return '<p class="fin-vz">Sem dados no período.</p>';
 const tk=ticks(Math.min(0,...vals),Math.max(...vals,1e-9));const mn=tk[0],mx=tk[tk.length-1];
 const y=v=>T+ih*(mx-v)/(mx-mn),x=i=>L+(rows.length<2?iw/2:iw*i/(rows.length-1));let s='';
 tk.forEach(v=>{s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="fg"/><text x="${L-8}" y="${y(v)+4}" class="fx" text-anchor="end">${fmtY(v)}</text>`;});
 if(mn<0)s+=`<line x1="${L}" x2="${W-R}" y1="${y(0)}" y2="${y(0)}" class="f0"/>`;
 rows.forEach((r,i)=>s+=`<text x="${x(i)}" y="${H-10}" class="fx" text-anchor="middle">${FMES[r.m-1]}</text>`);
 const ends=[];series.forEach(([k,n,c])=>{const p=rows.map((r,i)=>r[k]==null||!isFinite(r[k])?null:[x(i),y(r[k])]);const seg=p.filter(Boolean);if(!seg.length)return;
  s+=`<polyline points="${seg.map(q=>q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="2"/>`+seg.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${c}" stroke="#17304A" stroke-width="2"/>`).join('');const last=seg[seg.length-1];ends.push([last[1],n,c]);});
 ends.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ends.length;i++)if(ends[i][0]-ends[i-1][0]<13)ends[i][0]=ends[i-1][0]+13;
 if(series.length>1)ends.forEach(e=>s+=`<text x="${W-R+8}" y="${e[0]+4}" class="fl">${esc(e[1])}</text>`);
 rows.forEach((r,i)=>{const w=rows.length<2?iw:iw/(rows.length-1);s+=`<rect x="${x(i)-w/2}" y="${T}" width="${w}" height="${ih}" fill="transparent" class="fhit" data-fmes="${r.m}" data-tip="<b>${FMESL[r.m-1]} de ${FF.ano}</b><br>${series.map(([k,n])=>esc(n)+': '+fmtY(r[k],1)).join('<br>')}"/>`;});
 return `<svg viewBox="0 0 ${W} ${H}" class="fsvg" role="img" aria-label="${esc(label)}">${s}</svg>`;}
function chartHBar(items,attr,sel,total){// items [[nome,valor]]
 if(!items.length)return '<p class="fin-vz">Nada a mostrar com os filtros atuais.</p>';const mx=Math.max(...items.map(i=>i[1]),1);
 return '<div class="fhb">'+items.map(([n,v])=>`<button type="button" class="fhb-r${sel===n||sel===norm(n)?' on':''}" ${attr}="${esc(n)}" data-tip="<b>${esc(n)}</b><br>${brl(v)}${total?' · '+pct(v/total)+' do total':''}<br><small>Clique para filtrar</small>"><span class="fhb-n">${esc(n)}</span><span class="fhb-b"><i style="width:${Math.max(1.5,v/mx*100)}%"></i></span><span class="fhb-v">${kbrl(v)}${total?' <small>'+pct(v/total)+'</small>':''}</span></button>`).join('')+'</div>';}
// ---------- renderização
function renderFin(){if(!$('#ptFin')||$('#ptFin').classList.contains('hide'))return;setTimeout(()=>drvRender('fin'),0);if(!temArea('fin')){$('#finBody').innerHTML='<div class="adm-box">Área restrita.</div>';return;}
 document.querySelectorAll('[data-ft]').forEach(b=>{const on=b.dataset.ft===fTab;b.classList.toggle('solid',on);b.setAttribute('aria-selected',on);});
 $('#finNfNovo').classList.toggle('hide',fTab!=='nf');$('#finImp').classList.toggle('hide',fTab==='nf');
 if(!Object.keys(FIN).length&&fTab!=='nf'){$('#finFil').innerHTML='';$('#finBody').innerHTML='<div class="adm-box"><h2>Nenhum fechamento carregado</h2><p class="pt-s">Use Importar fechamento para enviar a planilha de controle financeiro do mês.</p></div>';return;}
 $('#finFil').innerHTML=fTab==='nf'?'':finFiltros();
 $('#finBody').innerHTML=fTab==='dash'?finDash():fTab==='dre'?finDre():fTab==='lanc'?finLancTab():fTab==='fech'?finFech():finNf();}
function finFiltros(){const anos=finAnos(),tipos=[...new Set(Object.values(FIN).flatMap(d=>(d.lanc||[]).map(l=>l.tipo)).filter(Boolean))].sort(),subs=[...new Set(Object.values(FIN).flatMap(d=>(d.lanc||[]).map(l=>l.sub||'Sem classificação')))].sort(),cats=[...new Set(Object.values(FIN).flatMap(d=>(d.lanc||[]).map(l=>l.cat||'Sem categoria')))].sort();
 const o=(arr,v,lab)=>`<option value="">${lab}</option>`+arr.map(x=>`<option${String(x)===String(v)?' selected':''}>${esc(x)}</option>`).join('');
 const ms=(v)=>FMES.map((n,i)=>`<option value="${i+1}"${i+1===v?' selected':''}>${n}</option>`).join('');
 const chips=[];if(FF.de!==1||FF.ate!==12)chips.push(FF.de===FF.ate?FMESL[FF.de-1]:FMES[FF.de-1]+' a '+FMES[FF.ate-1]);if(FF.tipo)chips.push(FF.tipo);if(FF.sub)chips.push(FF.sub);if(FF.cat)chips.push(FF.cat);if(FF.item)chips.push('“'+FF.item+'”');if(FF.q)chips.push('busca: '+FF.q);
 const dreOnly=fTab==='dre'||fTab==='fech';
 return `<div class="fin-fil"><label>Ano<select data-ff="ano">${anos.map(a=>`<option${a===FF.ano?' selected':''}>${a}</option>`).join('')}</select></label><label>De<select data-ff="de">${ms(FF.de)}</select></label><label>Até<select data-ff="ate">${ms(FF.ate)}</select></label>`+
 (dreOnly?'':`<label>Tipo<select data-ff="tipo">${o(tipos,FF.tipo,'Todos')}</select></label><label>Subcategoria<select data-ff="sub">${o(subs,FF.sub,'Todas')}</select></label><label>Categoria<select data-ff="cat">${o(cats,FF.cat,'Todas')}</select></label><label class="grow">Busca<input data-ff="q" value="${esc(FF.q)}" placeholder="Descrição ou observação"></label>`)+
 (chips.length?`<div class="fin-chips">Filtros ativos: ${chips.map(c=>`<span>${esc(c)}</span>`).join('')}<button type="button" class="ab" data-ff-clear>Limpar filtros</button></div>`:'')+'</div>';}
function finKpi(t,v,sub,d){return `<div class="fk"><small>${t}</small><b>${v}</b>${sub?`<span>${sub}</span>`:''}${d||''}</div>`;}
function deltaTxt(cur,prev,inv){if(prev==null||!isFinite(prev)||prev===0)return '';const d=(cur-prev)/Math.abs(prev);const good=inv?d<0:d>0;return `<em class="${good?'up':'dn'}">${d>0?'▲':'▼'} ${pct(Math.abs(d))} vs ${FF.ano-1}</em>`;}
function finDash(){const a=FF.ano,ms=fMeses().filter(m=>mesDoc(a,m));if(!ms.length)return '<div class="adm-box"><p class="pt-s">Não há fechamento no período escolhido.</p></div>';
 const D=sumDre(ms.map(m=>dreMes(a,m))),P=sumDre(ms.map(m=>dreMes(a-1,m))),temP=ms.some(m=>mesDoc(a-1,m));
 const cx=caixaAte(a,FF.ate),ret=ms.reduce((s,m)=>s+retMes(mesDoc(a,m)),0),gm=(D.gastos)/ms.length,fol=cx&&gm>0?cx.v/gm:null;
 const lan=finLanc(),rec=lan.filter(l=>norm(l.tipo)!=='receita'),recFix=rec.filter(l=>/recorrente|fixo/i.test(l.cat||'')&&!/nao recorrente|não recorrente/i.test(l.cat||'')).reduce((s,l)=>s+(+l.v||0),0),recTot=rec.reduce((s,l)=>s+(+l.v||0),0);
 const per=ms.length===12?'ano de '+a:(ms.length===1?FMESL[ms[0]-1]+' de '+a:FMES[ms[0]-1]+' a '+FMES[ms[ms.length-1]-1]+' de '+a);
 let h=`<p class="fin-per">Período: <b>${per}</b> · ${ms.length} ${ms.length===1?'mês fechado':'meses fechados'}${temP?' · comparação com o mesmo período de '+(a-1):''}</p>`;
 h+=`<div class="fks">${finKpi('Receita bruta',brl0(D.rb),'média de '+brl0(D.rb/ms.length)+'/mês',temP?deltaTxt(D.rb,P.rb):'')}${finKpi('Receita líquida',brl0(D.rl),'após impostos de '+brl0(D.imp),temP?deltaTxt(D.rl,P.rl):'')}${finKpi('Lucro bruto',brl0(D.lb),'margem bruta '+pct(D.mb),temP?deltaTxt(D.lb,P.lb):'')}${finKpi('EBITDA',brl0(D.ebitda),'margem EBITDA '+pct(D.mebitda),temP?deltaTxt(D.ebitda,P.ebitda):'')}${finKpi('Resultado líquido',brl0(D.rliq),'margem líquida '+pct(D.mliq),temP?deltaTxt(D.rliq,P.rliq):'')}${finKpi('Caixa',cx?brl0(cx.v):'–',cx?'fim de '+FMESL[cx.m-1]+(cx.nota?' ('+esc(cx.nota)+')':''):'sem saldo informado')}${finKpi('Retiradas dos sócios',brl0(ret),ret?'no período':'nenhuma no período')}${finKpi('Fôlego de caixa',fol==null?'–':fol.toLocaleString('pt-BR',{maximumFractionDigits:1})+' meses','caixa ÷ gasto médio de '+brl0(gm)+'/mês')}</div>`;
 const rows=fMeses().filter(m=>mesDoc(a,m)).map(m=>{const d=dreMes(a,m),doc=mesDoc(a,m);return {m,rec:d.rb,gas:d.gastos,res:d.rliq,mb:d.mb,mebitda:d.mebitda,mliq:d.mliq,cx:doc.caixa,on:true};});
 const leg=(it)=>`<div class="fleg">${it.map(([n,c,ln])=>`<span><i class="${ln?'ln':''}" style="background:${c}"></i>${n}</span>`).join('')}</div>`;
 h+=`<div class="fgrid"><div class="adm-box fcard f2"><h3>Receita, gastos e resultado por mês</h3>${leg([['Receita bruta',FC.rec],['Custos, despesas e impostos',FC.gas],['Resultado líquido',FC.res,1]])}${chartMes(rows)}</div>`;
 const igual=rows.every(r=>Math.abs((r.mebitda||0)-(r.mliq||0))<1e-6);const mser=igual?[['mb','Bruta',FC.rec],['mliq','Líquida',FC.res]]:[['mb','Bruta',FC.rec],['mebitda','EBITDA',FC.gas],['mliq','Líquida',FC.res]];
 h+=`<div class="adm-box fcard"><h3>Margens sobre a receita líquida</h3>${leg(igual?[['Margem bruta',FC.rec,1],['Margem líquida (= EBITDA = EBIT)',FC.res,1]]:[['Margem bruta',FC.rec,1],['Margem EBITDA',FC.gas,1],['Margem líquida',FC.res,1]])}${chartLines(rows,mser,(v)=>pct(v),'Margens por mês')}<p class="fin-nt">${igual?'Sem depreciação, juros ou IR lançados no período, as margens EBITDA, operacional (EBIT) e líquida são iguais.':'Sem depreciação lançada, a margem operacional (EBIT) é igual à margem EBITDA.'}</p></div>`;
 const cxr=rows.filter(r=>r.cx!=null);h+=`<div class="adm-box fcard"><h3>Caixa no fim do mês</h3>${cxr.length?chartLines(cxr,[['cx','Caixa',FC.rec]],(v)=>kbrl(v),'Caixa no fim do mês'):'<p class="fin-vz">A planilha deste ano não informa o caixa mês a mês.</p>'}</div>`;
 const gs={};rec.forEach(l=>{const k=gSub(l);gs[k]=(gs[k]||0)+(+l.v||0);});const gsl=Object.entries(gs).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]);
 h+=`<div class="adm-box fcard"><h3>Para onde vai o dinheiro</h3><p class="fin-nt">Custos, despesas e impostos por subcategoria. Clique para filtrar.</p>${chartHBar(gsl,'data-fsub',FF.sub,recTot)}${recTot?`<p class="fin-nt">Recorrentes e fixos: <b>${pct(recFix/recTot)}</b> dos gastos (${brl0(recFix)}).</p>`:''}</div>`;
 const tg={};rec.forEach(l=>{const k=l.desc.trim();tg[k]=(tg[k]||0)+(+l.v||0);});const tgl=Object.entries(tg).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,10);
 h+=`<div class="adm-box fcard"><h3>Maiores gastos do período</h3><p class="fin-nt">Os 10 maiores, somando os lançamentos de mesmo nome.</p>${chartHBar(tgl,'data-fitem',FF.item,recTot)}</div>`;
 const rc={};lan.filter(l=>norm(l.tipo)==='receita').forEach(l=>{const k=l.desc.trim();rc[k]=(rc[k]||0)+(+l.v||0);});const rcl=Object.entries(rc).sort((x,y)=>y[1]-x[1]);const rcT=rcl.reduce((s,x)=>s+x[1],0);
 const ap=fMeses().map(m=>[m,(mesDoc(a,m)||{}).apont]).filter(x=>x[1]);
 h+=`<div class="adm-box fcard${ap.length?'':' f2'}"><h3>Receita por cliente</h3><p class="fin-nt">${rcl.length&&rcT?'Concentração: o maior cliente responde por <b>'+pct(rcl[0][1]/rcT)+'</b> da receita.':'Sem receitas com os filtros atuais.'}</p>${chartHBar(rcl,'data-fitem',FF.item,rcT)}</div>`;
 if(ap.length)h+=`<div class="adm-box fcard"><h3>Apontamentos do fechamento</h3><ul class="fin-ap">${ap.map(([m,t])=>`<li><b>${FMESL[m-1]}</b>${esc(t)}</li>`).join('')}</ul></div>`;
 h+='</div>';
 h+=`<div class="adm-box"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">Lançamentos do filtro (${lan.length})</h3><button type="button" class="ab" data-ft="lanc">Ver todos em Lançamentos</button></div>${lancTable(lan.slice().sort((x,y)=>(y.v||0)-(x.v||0)).slice(0,15))}</div>`;
 return h;}
function lancTable(lan,tot){if(!lan.length)return '<p class="fin-vz">Nenhum lançamento com os filtros atuais.</p>';
 return `<div style="overflow:auto"><table class="adm-t fin-t"><thead><tr><th>Data</th><th>Competência</th><th>Descrição</th><th>Tipo</th><th>Subcategoria</th><th>Categoria</th><th class="n">Valor</th><th>Observação</th></tr></thead><tbody>${lan.map(l=>`<tr><td>${l.d?fmt(l.d):''}</td><td>${FMES[l.mes-1]}/${String(l.ano).slice(2)}</td><td>${esc(l.desc)}</td><td><span class="ftp ${norm(l.tipo).slice(0,4)}">${esc(l.tipo)}</span></td><td>${esc(l.sub||'–')}</td><td>${esc(l.cat||'–')}</td><td class="n">${l.v==null?'–':brl(l.v)}</td><td><small>${esc(l.obs||'')}</small></td></tr>`).join('')}</tbody>${tot?`<tfoot><tr><td colspan="6">Total (receitas somam, gastos subtraem)</td><td class="n">${brl(lan.reduce((s,l)=>s+(norm(l.tipo)==='receita'?1:-1)*(+l.v||0),0))}</td><td></td></tr></tfoot>`:''}</table></div>`;}
function finLancTab(){const lan=finLanc().sort((x,y)=>x.mes-y.mes||String(x.d).localeCompare(String(y.d)));const rec=lan.filter(l=>norm(l.tipo)==='receita').reduce((s,l)=>s+(+l.v||0),0),gas=lan.filter(l=>norm(l.tipo)!=='receita').reduce((s,l)=>s+(+l.v||0),0);
 return `<div class="fks three">${finKpi('Lançamentos',lan.length)}${finKpi('Entradas',brl0(rec))}${finKpi('Saídas',brl0(gas))}</div><div class="adm-box"><div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button type="button" class="ab" data-fexp="lanc">Exportar CSV</button></div>${lancTable(lan,1)}</div>`;}
const DRE_L=[['rb_cons','Receita com serviços (consultoria)'],['rb_ass','Receita com serviços (assessoria)'],['rb_tre','Receita com treinamentos'],['rb','Receita bruta',1],['imp','(-) Impostos sobre as vendas',0,1],['desc','(-) Descontos e devoluções',0,1],['rl','= Receita líquida',1],['c_cons','(-) Custos consultoria',0,1],['c_ass','(-) Custos assessoria',0,1],['c_tre','(-) Custos treinamento',0,1],['lb','= Lucro bruto',1],['dop','(-) Despesas operacionais',0,1],['d_adm','Despesas administrativas',2],['d_com','Despesas comerciais',2],['d_ger','Despesas gerais',2],['ebitda','= EBITDA',1],['depr','(-) Depreciações e amortizações',0,1],['ebit','= Lucro operacional (EBIT)',1],['r_fin','(+) Receitas financeiras'],['d_fin','(-) Despesas financeiras',0,1],['r_nop','(+) Receitas não operacionais'],['d_nop','(-) Despesas não operacionais',0,1],['lair','= Lucro antes de IR e CSLL',1],['ir','(-) IR e CSLL',0,1],['rliq','= Resultado líquido',1],['div','(-) Distribuição de dividendos',0,1],['rret','= Resultado líquido retido',1]];
const DRE_M=[['mb','Margem bruta'],['mebit','Margem operacional (EBIT)'],['mebitda','Margem EBITDA'],['mliq','Margem líquida']];
function dreRows(cols){// cols [{t,d,cx,ret}]
 const tot=cols[cols.length-1].d;let h='';DRE_L.forEach(([k,n,b,neg])=>{const z=cols.every(c=>!c.d||!c.d[k]);if(z&&!b&&!['imp','rl'].includes(k))return;h+=`<tr class="${b===1?'fb':b===2?'fs':''}"><td>${n}</td>${cols.map(c=>{const v=c.d?c.d[k]:null;return `<td class="n${v<0?' neg':''}">${v==null?'–':n0(v)}</td>`;}).join('')}<td class="n av">${tot&&tot.rl?pct((tot[k]||0)/tot.rl):'–'}</td></tr>`;});
 h+=`<tr class="fsep"><td colspan="${cols.length+2}">Indicadores (sobre a receita líquida)</td></tr>`;DRE_M.forEach(([k,n])=>h+=`<tr><td>${n}</td>${cols.map(c=>`<td class="n${c.d&&c.d[k]<0?' neg':''}">${c.d?pct(c.d[k]):'–'}</td>`).join('')}<td></td></tr>`);
 h+=`<tr class="fsep"><td colspan="${cols.length+2}">Caixa e sócios</td></tr><tr><td>Caixa no fim do período</td>${cols.map(c=>`<td class="n">${c.cx==null?'–':n0(c.cx)}</td>`).join('')}<td></td></tr><tr><td>Retiradas dos sócios</td>${cols.map(c=>`<td class="n">${c.ret?n0(c.ret):'–'}</td>`).join('')}<td></td></tr>`;return h;}
function finDre(){const a=FF.ano;let cols,hd;
 if(dreVis==='anual'){const anos=finAnos();cols=anos.map(y=>{const ms=fMeses().filter(m=>mesDoc(y,m));const cx=caixaAte(y,FF.ate);return {t:String(y),d:ms.length?sumDre(ms.map(m=>dreMes(y,m))):null,cx:cx?cx.v:null,ret:ms.reduce((s,m)=>s+retMes(mesDoc(y,m)),0)};});}
 else if(dreVis==='tri'){cols=[1,2,3,4].map(q=>{const ms=[q*3-2,q*3-1,q*3].filter(m=>m>=FF.de&&m<=FF.ate&&mesDoc(a,m));const cx=ms.length?caixaAte(a,ms[ms.length-1]):null;return ms.length?{t:q+'º tri',d:sumDre(ms.map(m=>dreMes(a,m))),cx:cx?cx.v:null,ret:ms.reduce((s,m)=>s+retMes(mesDoc(a,m)),0)}:null;}).filter(Boolean);const ms=fMeses().filter(m=>mesDoc(a,m)),cx=caixaAte(a,FF.ate);cols.push({t:'Acumulado',d:sumDre(ms.map(m=>dreMes(a,m))),cx:cx?cx.v:null,ret:ms.reduce((s,m)=>s+retMes(mesDoc(a,m)),0)});}
 else{const ms=fMeses().filter(m=>mesDoc(a,m));cols=ms.map(m=>({t:FMES[m-1],d:dreMes(a,m),cx:(mesDoc(a,m)||{}).caixa,ret:retMes(mesDoc(a,m))}));const cx=caixaAte(a,FF.ate);cols.push({t:'Acumulado',d:sumDre(ms.map(m=>dreMes(a,m))),cx:cx?cx.v:null,ret:ms.reduce((s,m)=>s+retMes(mesDoc(a,m)),0)});}
 if(!cols.length||!cols.some(c=>c.d))return '<div class="adm-box"><p class="pt-s">Não há fechamento no período escolhido.</p></div>';
 const vb=(k,t)=>`<button type="button" class="ab${dreVis===k?' solid':''}" data-dvis="${k}">${t}</button>`;
 return `<div class="adm-box"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><div>${vb('mensal','Mensal')}${vb('tri','Trimestral')}${vb('anual','Comparar anos')}</div><button type="button" class="ab" data-fexp="dre">Exportar CSV</button></div><div style="overflow:auto"><table class="adm-t fin-dre" id="finDreT"><thead><tr><th>DRE ${dreVis==='anual'?'('+FMES[FF.de-1]+' a '+FMES[FF.ate-1]+')':a} · R$</th>${cols.map(c=>`<th class="n">${c.t}</th>`).join('')}<th class="n">AV %</th></tr></thead><tbody>${dreRows(cols)}</tbody></table></div><p class="fin-nt">AV % é a análise vertical da última coluna: cada linha dividida pela receita líquida. Os valores seguem a aba DRE de cada planilha de fechamento.</p></div>`;}
function semClass(doc){return (doc.lanc||[]).filter(l=>{const t=norm(l.tipo);return !t||((t==='despesa'||t==='custo'||t==='receita')&&!l.sub);}).length;}
function confere(doc){if(!doc.dre)return null;if(semClass(doc))return false;const c=calcDre(doc.lanc),k=['rb_cons','rb_ass','imp','c_cons','c_ass','d_adm','d_com','d_ger'];return k.every(x=>Math.abs((+doc.dre[x]||0)-(c[x]||0))<0.05);}
function finFech(){const a=FF.ano;const ms=[];for(let m=12;m>=1;m--){const d=mesDoc(a,m);if(d)ms.push([m,d]);}
 if(!ms.length)return '<div class="adm-box"><p class="pt-s">Nenhum fechamento deste ano.</p></div>';
 return `<div class="fech">${ms.map(([m,d])=>{const r=dreMes(a,m),ok=confere(d),f=d.fonte||{};return `<div class="adm-box fch"><div class="fch-h"><h3>${FMESL[m-1][0].toUpperCase()+FMESL[m-1].slice(1)} de ${a}</h3>${ok==null?'':ok?'<span class="fok">Planilha conferida</span>':(semClass(d)?`<span class="fno" title="Lançamentos sem tipo ou sem subcategoria ficam fora da DRE calculada">${semClass(d)} sem classificação</span>`:'<span class="fno" title="A DRE da planilha não bate com a soma dos lançamentos classificados">DRE ≠ lançamentos</span>')}</div>
 <div class="fch-k"><div><small>Receita bruta</small><b>${brl0(r.rb)}</b></div><div><small>Resultado líquido</small><b class="${r.rliq<0?'neg':''}">${brl0(r.rliq)}</b></div><div><small>Margem líquida</small><b>${pct(r.mliq)}</b></div><div><small>Caixa</small><b>${d.caixa==null?'–':brl0(d.caixa)}</b></div></div>
 <p class="fin-nt">${(d.lanc||[]).length} lançamentos${retMes(d)?' · retiradas de '+brl0(retMes(d)):''}</p>${d.apont?`<p class="fch-ap">${esc(d.apont)}</p>`:''}
 <p class="fin-nt">Fonte: ${f.link?`<a href="${esc(f.link)}" target="_blank" rel="noopener">${esc(f.arq||'planilha')}</a>`:esc(f.arq||'–')}${f.por?' · '+esc(f.por):''}${f.em?' · '+fdt(f.em):''}</p>
 <div><button type="button" class="ab" data-fver="${m}">Ver no painel</button><button type="button" class="ab" data-fdre="${m}">Ver DRE do mês</button></div></div>`;}).join('')}</div>`;}
// ---------- notas fiscais
function nfCli(){return [...new Set(Object.values(NFS).map(n=>n.cliente).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));}
function finNf(){const L=Object.entries(NFS).map(([id,n])=>Object.assign({id},n)).filter(n=>!n.inativo);const anos=[...new Set(L.map(n=>n.ano))].sort();const q=norm(nfF.q);
 const F=L.filter(n=>(!nfF.ano||String(n.ano)===String(nfF.ano))&&(!nfF.cli||n.cliente===nfF.cli)&&(!q||norm(n.cliente+' '+n.numero+' '+(n.obs||'')).includes(q))).sort((x,y)=>(y.ano-x.ano)||(y.mes-x.mes)||String(x.cliente).localeCompare(y.cliente)||((+y.numero||0)-(+x.numero||0)));
 const o=(arr,v,lab)=>`<option value="">${lab}</option>`+arr.map(x=>`<option${String(x)===String(v)?' selected':''}>${esc(x)}</option>`).join('');
 const tot=F.reduce((s,n)=>s+(+n.valor||0),0),semV=F.filter(n=>n.valor==null||n.valor==='').length;
 let h=`<div class="fks three">${finKpi('Notas fiscais',F.length)}${finKpi('Clientes',new Set(F.map(n=>n.cliente)).size)}${finKpi('Valor informado',brl0(tot),semV?semV+' sem valor informado':'')}</div>`;
 h+=`<div class="adm-box"><div class="tb"><select data-nff="ano">${o(anos,nfF.ano,'Todos os anos')}</select><select data-nff="cli">${o(nfCli(),nfF.cli,'Todos os clientes')}</select><input data-nff="q" value="${esc(nfF.q)}" placeholder="Buscar cliente, número ou observação"></div>
 <div style="overflow:auto"><table class="adm-t fin-t"><thead><tr><th>Período de referência</th><th>Cliente</th><th>Nº da NF</th><th>Emissão</th><th class="n">Valor</th><th>Nota fiscal</th><th>Observação</th><th></th></tr></thead><tbody>${F.map(n=>`<tr><td><b>${FMESL[n.mes-1]}/${n.ano}</b></td><td>${esc(n.cliente)}</td><td>${esc(n.numero||'–')}</td><td>${n.emissao?fmt(n.emissao):'–'}</td><td class="n">${n.valor==null||n.valor===''?'–':brl(n.valor)}</td><td>${n.link?`<a href="${esc(n.link)}" target="_blank" rel="noopener">Abrir NF ↗</a>`:'<small>sem link</small>'}</td><td><small>${esc(n.obs||'')}</small></td><td><button type="button" class="ab" data-nfe="${n.id}">Editar</button></td></tr>`).join('')||'<tr><td colspan="8">Nenhuma nota com estes filtros.</td></tr>'}</tbody></table></div></div>`;
 // conferência: receitas sem NF
 const falt=[];Object.values(FIN).forEach(d=>(d.lanc||[]).forEach(l=>{if(norm(l.tipo)!=='receita'||!(+l.v))return;const c=norm(l.desc).split(/\s|\(|-/)[0].replace(/sp$/,'');const tem=L.some(n=>n.ano===d.ano&&n.mes===d.mes&&(norm(n.cliente).includes(c)||c.includes(norm(n.cliente).split(/\s|\(/)[0])));if(!tem)falt.push({ano:d.ano,mes:d.mes,desc:l.desc,v:l.v});}));
 const fF=falt.filter(x=>!nfF.ano||String(x.ano)===String(nfF.ano)).sort((x,y)=>(y.ano-x.ano)||(y.mes-x.mes));
 h+=`<div class="adm-box"><h3>Conferência: receitas sem nota fiscal no portal</h3><p class="fin-nt">Cruza cada receita dos fechamentos com as notas cadastradas para o mesmo cliente e mês. Se a nota existe no Drive, cadastre o link aqui.</p>${fF.length?`<div style="overflow:auto"><table class="adm-t fin-t"><thead><tr><th>Competência</th><th>Receita</th><th class="n">Valor</th><th></th></tr></thead><tbody>${fF.map(x=>`<tr><td>${FMESL[x.mes-1]}/${x.ano}</td><td>${esc(x.desc)}</td><td class="n">${brl(x.v)}</td><td><button type="button" class="ab" data-nfn="${x.ano}|${x.mes}|${esc(x.desc)}|${x.v}">Cadastrar NF</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="fok">Todas as receitas do filtro têm nota fiscal cadastrada.</p>'}</div>`;
 return h;}
function nfModal(id,pre){const n=id?NFS[id]:Object.assign({ano:FF.ano||new Date().getFullYear(),mes:new Date().getMonth()+1},pre||{});
 modal(`<h3>${id?'Editar nota fiscal':'Nova nota fiscal'}</h3><p>Guarde aqui só o link da nota no Drive (pasta Financeiro, 2. Notas Fiscais). O arquivo não é enviado ao portal.</p>
 <div class="frow"><div><label>Mês de referência</label><select id="nfM">${FMESL.map((x,i)=>`<option value="${i+1}"${i+1===+n.mes?' selected':''}>${x}</option>`).join('')}</select></div><div><label>Ano</label><input id="nfA" type="number" min="2020" max="2040" value="${esc(n.ano)}"></div></div>
 <label>Cliente</label><input id="nfC" list="nfCl" value="${esc(n.cliente||'')}"><datalist id="nfCl">${nfCli().map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
 <div class="frow"><div><label>Número da NF</label><input id="nfN" value="${esc(n.numero||'')}"></div><div><label>Data de emissão</label><input id="nfE" type="date" value="${esc(n.emissao||'')}"></div></div>
 <label>Valor (R$)</label><input id="nfV" inputmode="decimal" value="${n.valor==null?'':String(n.valor).replace('.',',')}">
 <label>Link da nota no Drive</label><input id="nfL" value="${esc(n.link||'')}" placeholder="https://drive.google.com/...">
 <label>Observação</label><input id="nfO" value="${esc(n.obs||'')}">${id?'<label style="margin-top:12px"><input type="checkbox" id="nfX" style="width:auto"> Remover esta nota da lista</label>':''}`,async f=>{
  const c=f.querySelector('#nfC').value.trim(),lk=f.querySelector('#nfL').value.trim(),a=+f.querySelector('#nfA').value,vv=f.querySelector('#nfV').value.trim();
  if(!c)return 'Informe o cliente.';if(!a||a<2000)return 'Informe o ano.';if(lk&&!/^https:\/\//.test(lk))return 'O link precisa começar com https://';
  const val=vv?Number(vv.replace(/\./g,'').replace(',','.')):null;if(vv&&!isFinite(val))return 'Valor inválido.';
  const d=Object.assign({},id?NFS[id]:{criadoPor:LOGIN.nome,criadoEm:new Date().toISOString()},{ano:a,mes:+f.querySelector('#nfM').value,cliente:c,numero:f.querySelector('#nfN').value.trim(),emissao:f.querySelector('#nfE').value||null,valor:val,link:lk,obs:f.querySelector('#nfO').value.trim()},stampN());
  if(id&&f.querySelector('#nfX')&&f.querySelector('#nfX').checked)d.inativo=true;
  const nid=id||('nf-'+a+String(d.mes).padStart(2,'0')+'-'+Date.now().toString(36));if(!adb)throw new Error('Sem conexão com a base.');await adb.doc('fin_nf/'+nid).set(d);NFS[nid]=d;logEv('fin',id?(d.inativo?'removeu NF':'editou NF'):'cadastrou NF',c+' '+FMES[d.mes-1]+'/'+a,'NF '+(d.numero||''));renderFin();toast('Nota fiscal salva.');},false,{wide:true});}
// ---------- importação da planilha de fechamento
function xNum(v){if(typeof v==='number')return Math.round(v*100)/100;if(typeof v==='string'){const s=v.replace(/[R$\s]/g,'');if(/^-?[\d.]+,\d+$/.test(s))return Number(s.replace(/\./g,'').replace(',','.'));if(/^-?\d+(\.\d+)?$/.test(s))return Number(s);}return 0;}
function xDate(v){if(v instanceof Date&&!isNaN(v))return new Date(v.getTime()-v.getTimezoneOffset()*6e4).toISOString().slice(0,10);if(typeof v==='number'&&v>20000){const d=new Date(Math.round((v-25569)*864e5));return d.toISOString().slice(0,10);}if(typeof v==='string'){const m=v.match(/(\d{2})\/(\d{2})\/(\d{4})/);if(m)return m[3]+'-'+m[2]+'-'+m[1];if(/^\d{4}-\d{2}-\d{2}/.test(v))return v.slice(0,10);}return '';}
async function parseFech(file){const X=await loadXLSX();const wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true});
 const grid=n=>X.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null});
 const ctrl=wb.SheetNames.find(n=>norm(n)==='controle')||wb.SheetNames.find(n=>{const g=grid(n);return g[0]&&g[0].some(c=>norm(c)==='descricao')&&g[0].some(c=>norm(c)==='valor');});
 if(!ctrl)throw new Error('Não encontrei a aba Controle (com as colunas DESCRIÇÃO e VALOR).');
 const rows=grid(ctrl);const hi=rows.findIndex(r=>r&&r.some(c=>norm(c)==='descricao'));const h=rows[hi].map(norm);const ix=k=>h.findIndex(c=>c===k);
 const iD=ix('data'),iA=ix('ano'),iC=ix('competencia'),iDe=ix('descricao'),iT=ix('tipo'),iCa=ix('categoria'),iS=ix('sub categoria')>=0?ix('sub categoria'):ix('subcategoria'),iO=ix('orcamento'),iV=ix('valor'),iOb=h.findIndex(c=>c.startsWith('obs'));
 const M={};rows.slice(hi+1).forEach(r=>{if(!r||!r[iDe]||!String(r[iDe]).trim())return;const d=xDate(r[iD]);let a=+r[iA],c=+r[iC];if(!(a>2000))a=+d.slice(0,4);if(!(c>=1&&c<=12))c=+d.slice(5,7);if(!a||!c)return;
  const L={d,desc:String(r[iDe]).trim(),tipo:r[iT]?String(r[iT]).trim():'',cat:r[iCa]&&r[iCa]!=='-'?String(r[iCa]).trim():'',sub:r[iS]&&r[iS]!=='-'?String(r[iS]).trim():'',v:xNum(r[iV])};
  if(iO>=0&&r[iO]&&norm(r[iO])!=='essencial/nao essencial')L.orc=String(r[iO]);if(iOb>=0&&r[iOb])L.obs=String(r[iOb]).trim();(M[a+'-'+String(c).padStart(2,'0')]=M[a+'-'+String(c).padStart(2,'0')]||[]).push(L);});
 const cnt={};Object.entries(M).forEach(([k,v])=>cnt[k.slice(0,4)]=(cnt[k.slice(0,4)]||0)+v.length);const ano=+Object.entries(cnt).sort((x,y)=>y[1]-x[1])[0][0];
 const MES=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];let dre=null,caixa={},cxn={},ret={},ap={};
 const dsh=wb.SheetNames.find(n=>norm(n)==='dre')||wb.SheetNames.find(n=>norm(n)==='dashboard');
 if(dsh){const g=grid(dsh);const hr=g.findIndex(r=>r&&r.includes('JAN'));if(hr>=0){const cols={};MES.forEach(m=>cols[m]=g[hr].indexOf(m));dre={};MES.forEach(m=>dre[m]={});
  g.forEach((r,i)=>{if(!r)return;const lab=norm(r.find(v=>typeof v==='string'&&v.trim())||'');FMAP.forEach(([p,k])=>{if(lab.startsWith(p))MES.forEach(m=>dre[m][k]=xNum(r[cols[m]]));});
   r.forEach((v,j)=>{if(typeof v==='string'&&(norm(v)==='caixa'||norm(v).startsWith('rateio'))){const m=MES.find(mm=>cols[mm]===j);const nx=g[i+1]&&g[i+1][j];if(m&&typeof nx==='number'){caixa[m]=xNum(nx);if(norm(v)!=='caixa')cxn[m]=v;}}});
   if(['katelline','pedro','retirada dos socios'].includes(lab)){const who={katelline:'Katelline',pedro:'Pedro','retirada dos socios':'Sócios'}[lab];MES.forEach(m=>{const v=r[cols[m]];if(typeof v==='number'&&v)(ret[m]=ret[m]||{})[who]=xNum(v);});}});}}
 const aps=wb.SheetNames.find(n=>norm(n)==='apontamentos');if(aps)grid(aps).forEach(r=>{const v=(r||[]).filter(x=>x!=null&&String(x).trim());if(v.length>=2){const i=FMESL.findIndex(x=>norm(x)===norm(v[0]));if(i>=0)ap[MES[i]]=String(v[1]).trim();}});
 const out={};MES.forEach((m,i)=>{const k=ano+'-'+String(i+1).padStart(2,'0'),lanc=M[k]||[],dm=dre?dre[m]:null;if(!lanc.length&&!(dm&&Object.values(dm).some(v=>v)))return;
  const doc={ano,mes:i+1,lanc};if(dm)doc.dre=dm;if(caixa[m]!=null)doc.caixa=caixa[m];if(cxn[m])doc.caixaNota=cxn[m];if(ret[m])doc.ret=ret[m];if(ap[m])doc.apont=ap[m];out[k]=doc;});
 return {ano,meses:out,temDre:!!dre};}
function finSig(d){return JSON.stringify([d.lanc,d.dre||null,d.caixa==null?null:d.caixa,d.ret||null,d.apont||null]);}
async function finImport(file){let P;try{P=await parseFech(file);}catch(e){toast(e.message||'Não consegui ler a planilha.');return;}
 // Regra do Pedro (28/12/2026): para cada ano vale SOMENTE a última versão da planilha de fechamento.
 // Ao importar, todos os meses daquele ano passam a vir só desta planilha; o que havia antes no portal para o ano é descartado.
 const ks=Object.keys(P.meses).sort();if(!ks.length){toast('A planilha não tem lançamentos.');return;}
 const ano=P.ano,velhos=Object.keys(FIN).filter(k=>k.startsWith(ano+'-')&&!FIN[k].vazio).sort(),sai=velhos.filter(k=>!P.meses[k]);
 const ultNovo=ks[ks.length-1],ultVelho=velhos[velhos.length-1]||'',maisAntiga=ultVelho&&ultNovo<ultVelho;
 const fontes=[...new Set(velhos.map(k=>(FIN[k].fonte||{}).arq).filter(Boolean))];
 const st=k=>{const o=FIN[k];if(!o||o.vazio)return 'novo';return finSig(o)===finSig(P.meses[k])?'igual':'alterado';};
 modal(`<h3>Importar fechamento de ${ano}</h3><p>Arquivo <b>${esc(file.name)}</b>. ${P.temDre?'A DRE da planilha foi lida e será usada como oficial.':'A planilha não tem aba DRE; o portal calcula a DRE pelos lançamentos.'}</p>
 <p><b>Esta planilha passa a ser a única fonte de ${ano}.</b> Todos os meses de ${ano} no portal serão refeitos só com os dados dela${fontes.length?', e os dados vindos de '+esc(fontes.join(', '))+' serão desconsiderados':''}.${sai.length?' Meses que estão no portal e não existem nesta planilha serão removidos: '+sai.map(k=>FMESL[+k.slice(5)-1]).join(', ')+'.':''}</p>
 ${maisAntiga?`<p class="fno" style="padding:8px 10px;border-radius:8px">Atenção: esta planilha vai só até ${FMESL[+ultNovo.slice(5)-1]}, e o portal já tem ${ano} até ${FMESL[+ultVelho.slice(5)-1]}. Parece uma versão mais antiga.</p><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="fimOk" style="width:auto"> Sei que é mais antiga e quero usar mesmo assim</label>`:''}
 <div style="overflow:auto;max-height:42vh"><table class="adm-t fin-t"><thead><tr><th>Mês</th><th>Situação</th><th class="n">Lançamentos</th><th class="n">Receita bruta</th><th class="n">Resultado</th></tr></thead><tbody>${ks.map(k=>{const s=st(k),d=derDre(P.meses[k].dre||calcDre(P.meses[k].lanc));return `<tr><td>${FMESL[+k.slice(5)-1]}</td><td><span class="${s==='novo'?'fok':s==='alterado'?'fno':''}">${s==='novo'?'Novo':s==='alterado'?'Muda o que está no portal':'Sem mudança'}</span></td><td class="n">${P.meses[k].lanc.length}</td><td class="n">${brl0(d.rb)}</td><td class="n">${brl0(d.rliq)}</td></tr>`;}).join('')}</tbody></table></div>
 <label style="margin-top:14px">Link do arquivo no Drive (recomendado)</label><input id="fimL" placeholder="https://drive.google.com/...">`,async f=>{
  if(maisAntiga&&!f.querySelector('#fimOk').checked)return 'Confirme que quer usar uma versão mais antiga, ou importe a planilha mais recente.';
  const lk=f.querySelector('#fimL').value.trim();if(lk&&!/^https:\/\//.test(lk))return 'O link precisa começar com https://';
  if(!adb)throw new Error('Sem conexão com a base.');const fonte={arq:file.name,link:lk||null,por:LOGIN.nome,em:new Date().toISOString()};
  for(const k of ks){const d=Object.assign({},P.meses[k],{fonte},stampN());await adb.doc('fin_mes/'+k).set(d);FIN[k]=d;}
  for(const k of sai){const d=Object.assign({ano,mes:+k.slice(5),lanc:[],vazio:true,fonte},stampN());await adb.doc('fin_mes/'+k).set(d);FIN[k]=d;}
  logEv('fin','importou fechamento (substitui o ano)',file.name,ano+': '+ks.length+' meses'+(sai.length?', removidos '+sai.join(', '):''));FF.ano=ano;renderFin();toast('Fechamento de '+ano+' atualizado: '+ks.length+(ks.length===1?' mês':' meses')+' com os dados de '+file.name+'.');},false,{wide:true,ok:'Substituir '+ano+' por esta planilha'});}
function finCsv(kind){let rows=[];if(kind==='lanc'){rows=[['Data','Ano','Mês','Descrição','Tipo','Categoria','Subcategoria','Valor','Observação']].concat(finLanc().map(l=>[l.d,l.ano,l.mes,l.desc,l.tipo,l.cat,l.sub,String(l.v).replace('.',','),l.obs||'']));}
 else{const t=$('#finDreT');if(!t)return;rows=[...t.rows].map(r=>[...r.cells].map(c=>c.textContent.trim()));}
 const csv='\ufeff'+rows.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(';')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=(kind==='lanc'?'lancamentos':'dre')+'-'+FF.ano+'.csv';document.body.appendChild(a);a.click();a.remove();logEv('fin','exportou CSV',kind,String(FF.ano));}
// ---------- eventos
(function(){const P=$('#ptFin');if(!P)return;
 P.addEventListener('click',e=>{const g=s=>e.target.closest(s);let b;
  if(b=g('[data-ft]')){fTab=b.dataset.ft;renderFin();P.scrollTop=0;return;}
  if(b=g('[data-fmes]')){const m=+b.dataset.fmes;if(FF.de===m&&FF.ate===m){FF.de=1;FF.ate=12;}else{FF.de=m;FF.ate=m;}renderFin();return;}
  if(b=g('[data-fsub]')){const v=b.dataset.fsub;const sub=v.startsWith('Custo ')?'':v==='Impostos sobre a receita'?'':v;if(v.startsWith('Custo ')){FF.tipo=FF.tipo==='Custo'?'':'Custo';}else if(v==='Impostos sobre a receita'){FF.tipo=FF.tipo==='Dedução de Receita'?'':'Dedução de Receita';}else FF.sub=FF.sub===sub?'':sub;renderFin();return;}
  if(b=g('[data-fitem]')){const v=norm(b.dataset.fitem);FF.item=FF.item===v?'':v;renderFin();return;}
  if(g('[data-ff-clear]')){Object.assign(FF,{de:1,ate:12,tipo:'',sub:'',cat:'',q:'',item:''});renderFin();return;}
  if(b=g('[data-dvis]')){dreVis=b.dataset.dvis;renderFin();return;}
  if(b=g('[data-fexp]')){finCsv(b.dataset.fexp);return;}
  if(b=g('[data-fver]')){FF.de=FF.ate=+b.dataset.fver;fTab='dash';renderFin();return;}
  if(b=g('[data-fdre]')){FF.de=FF.ate=+b.dataset.fdre;fTab='dre';dreVis='mensal';renderFin();return;}
  if(b=g('[data-nfe]')){nfModal(b.dataset.nfe);return;}
  if(b=g('[data-nfn]')){const [a,m,d,v]=b.dataset.nfn.split('|');nfModal(null,{ano:+a,mes:+m,cliente:d,valor:+v});return;}
  if(g('#finNfNovo')){nfModal();return;}
  if(g('#finImp')){$('#finFile').click();return;}});
 P.addEventListener('change',e=>{const t=e.target;if(t.dataset.ff){const k=t.dataset.ff;FF[k]=['ano','de','ate'].includes(k)?+t.value:t.value;if(FF.de>FF.ate){if(k==='de')FF.ate=FF.de;else FF.de=FF.ate;}renderFin();return;}
  if(t.dataset.nff){nfF[t.dataset.nff]=t.value;renderFin();return;}
  if(t.id==='finFile'&&t.files[0]){const f=t.files[0];t.value='';finImport(f);}});
 let qT;P.addEventListener('input',e=>{const t=e.target;if(t.dataset.ff==='q'||t.dataset.nff==='q'){clearTimeout(qT);qT=setTimeout(()=>{if(t.dataset.ff)FF.q=t.value;else nfF.q=t.value;const pos=t.selectionStart,sel=t.dataset.ff?'[data-ff=q]':'[data-nff=q]';renderFin();const n=P.querySelector(sel);if(n){n.focus();n.setSelectionRange(pos,pos);}},300);}});
 const tip=document.createElement('div');tip.className='ftip hide';document.body.appendChild(tip);
 P.addEventListener('mousemove',e=>{const t=e.target.closest('[data-tip]');if(!t){tip.classList.add('hide');return;}tip.innerHTML=t.dataset.tip;tip.classList.remove('hide');const w=tip.offsetWidth,h=tip.offsetHeight;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;tip.style.left=x+'px';tip.style.top=y+'px';});
 P.addEventListener('mouseleave',()=>tip.classList.add('hide'));P.addEventListener('scroll',()=>tip.classList.add('hide'));})();



// ----- Arquivos novos no Drive: uma rotina do Google confere as pastas a cada 15 minutos e avisa aqui
let DRV={com:{},fin:{}},drvOn={},DRVSYNC=null;
const DRV_PASTA={com:'5. MKT e Comercial / 8. Propostas Comerciais',fin:'6. Financeiro (Restrito) / 2. Notas Fiscais'};
function drvLoad(a){if(drvOn[a]){drvRender(a);return;}loadAcc().then(()=>{if(!adb||drvOn[a])return;drvOn[a]=true;
 adb.collection('drive_'+a).onSnapshot(sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());DRV[a]=n;drvRender(a);},()=>{});
 if(!drvLoad.cfg){drvLoad.cfg=true;adb.doc('config/drive_sync').onSnapshot(x=>{DRVSYNC=(x&&x.exists&&x.data())||null;drvRender('com');drvRender('fin');},()=>{});}});}
function drvPend(a){const recs=a==='com'?Object.values(PROP||{}):Object.values(NFS||{});const links=recs.map(r=>String(r.link||'')).join(' ');
 return Object.entries(DRV[a]||{}).map(([id,x])=>Object.assign({id},x)).filter(x=>x.status!=='ignorado'&&!links.includes(x.id)).sort((p,r)=>String(r.criadoNoDrive||'').localeCompare(String(p.criadoNoDrive||'')));}
function drvRender(a){const pt=$(a==='com'?'#ptCom':'#ptFin');if(!pt||pt.classList.contains('hide'))return;const anchor=$(a==='com'?'#cProp':'#finBody');if(!anchor)return;
 let box=document.getElementById('drv_'+a);if(!box){box=document.createElement('div');box.id='drv_'+a;anchor.parentNode.insertBefore(box,anchor);}
 if(a==='com'&&$('#cProp').classList.contains('hide')){box.innerHTML='';return;}
 const L=drvPend(a);const ult=DRVSYNC&&DRVSYNC.em?new Date(DRVSYNC.em):null;
 const quando=ult?`Última conferência do Drive: ${ult.toLocaleDateString('pt-BR')} às ${ult.toTimeString().slice(0,5)}. A rotina confere a cada 15 minutos.`:'A rotina confere o Drive a cada 15 minutos.';
 if(!L.length){box.innerHTML=`<p class="pt-s" style="margin:0 0 10px;font-size:12px;opacity:.7">${esc(quando)}</p>`;return;}
 box.innerHTML=`<div class="adm-box" style="border-color:rgba(201,154,46,.45);margin-bottom:14px"><h3 style="margin:0 0 4px;font-size:15px">${a==='com'?'Propostas novas no Drive':'Notas fiscais novas no Drive'} (${L.length})</h3><p class="pt-s" style="margin:0 0 10px">Arquivos que entraram na pasta ${esc(DRV_PASTA[a])} e ainda não estão cadastrados aqui. ${esc(quando)}</p>
 <div style="display:flex;flex-direction:column;gap:6px">${L.slice(0,20).map(x=>`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)"><div style="flex:1;min-width:220px"><b style="font-size:13.5px">${esc(x.nome)}</b><br><small style="opacity:.7">${esc(x.pasta||'')}${x.criadoNoDrive?' · '+esc(fmt(String(x.criadoNoDrive).slice(0,10))):''}</small></div><a class="ab" href="${esc(x.link)}" target="_blank" rel="noopener">Abrir</a><button class="ab solid" type="button" data-drvc="${a}|${esc(x.id)}">${a==='com'?'Cadastrar proposta':'Cadastrar nota'}</button><button class="ab" type="button" data-drvi="${a}|${esc(x.id)}" title="Não precisa entrar no portal">Ignorar</button></div>`).join('')}</div></div>`;}
document.addEventListener('click',async e=>{let b;
 if(b=e.target.closest('[data-drvc]')){const [a,id]=b.dataset.drvc.split('|');const x=DRV[a][id];if(!x)return;const nome=String(x.nome||'').replace(/\.[a-z0-9]{2,5}$/i,'');
  if(a==='com')propModal(null,{titulo:nome,link:x.link,obs:'Arquivo do Drive: '+x.nome});else nfModal(null,{link:x.link,obs:x.nome});return;}
 if(b=e.target.closest('[data-drvi]')){const [a,id]=b.dataset.drvi.split('|');const x=DRV[a][id];if(!x)return;if(!confirm('Ignorar "'+x.nome+'"? Ele sai desta lista e continua no Drive.'))return;
  try{await adb.doc('drive_'+a+'/'+id).set(Object.assign({},x,{status:'ignorado',ignoradoPor:LOGIN?LOGIN.nome:'',ignoradoEm:new Date().toISOString()}));toast('Arquivo ignorado.');}catch(err){toast('Não foi possível ignorar agora.');}return;}});

// ----- Manuais e Treinamentos: biblioteca de POPs e manuais (arquivos ficam no Drive da KC)
const MAN_SUBS=['Pessoas','Comercial','Financeiro','Marketing e site','Assessoria executiva','Ferramentas'];
const MAN_COR={'Pessoas':'#d9a441','Comercial':'#4f9dde','Financeiro':'#3fb98a','Marketing e site':'#c46fd6','Assessoria executiva':'#e07b5f','Ferramentas':'#8a9bb5'};
const MAN_SEED={
 'onboarding':{titulo:'Onboarding de novos colaboradores',assunto:'Pessoas',tipo:'Apresentação',versao:'',desc:'Boas-vindas à KC: quem somos, quem lidera, como trabalhamos e o que esperar dos primeiros dias.',drive:'1Ho1Vt_gLgH6QrUizc47NPOQJxZOUb7Kk',ordem:1},
 'integracao':{titulo:'Checklist de integração do colaborador',assunto:'Pessoas',tipo:'POP',versao:'v2',desc:'Do boas-vindas ao primeiro dia: dados, contrato, e-mail corporativo, acessos, kit e pasta no Drive.',drive:'11vjMp3Q21jNmKaHJhE1O1UsQhUe_zSwh',ordem:2},
 'desligamento':{titulo:'Checklist de desligamento de colaborador',assunto:'Pessoas',tipo:'POP',versao:'v1',desc:'Transição, organização dos documentos e revogação de acessos quando alguém sai da KC.',drive:'1OIApyZswMgU19GBJJimBJLBpZUPwudcT',ordem:3},
 'prospeccao-linkedin':{titulo:'Prospecção de leads no LinkedIn',assunto:'Comercial',tipo:'POP',versao:'v1',desc:'Como achar empresas com vagas de gestão, chegar ao decisor e abrir uma conversa consultiva.',drive:'1TWKGdcDT7ICk0poVYh3V5fUM9-688zO1',ordem:1},
 'whatsapp-leads':{titulo:'Atendimento inicial de leads pelo WhatsApp Business',assunto:'Comercial',tipo:'POP',versao:'v1',desc:'Como receber, responder e qualificar o primeiro contato de um lead.',drive:'1yo7Ie7Pz0JGtSKP0EY36qhW6heBDRsw9',ordem:2},
 'notas-fiscais':{titulo:'Emissão de notas fiscais',assunto:'Financeiro',tipo:'POP',versao:'',desc:'Passo a passo para emitir e enviar as notas fiscais da KC.',drive:'1Rvl3bn16j8RsTeN9YoTJiwIS6hg9VY464ToIuf9LUQA',gdoc:true,area:'fin',ordem:1},
 'contentful':{titulo:'Guia de publicação no Contentful',assunto:'Marketing e site',tipo:'Guia',versao:'',desc:'Como publicar artigos no blog da KC: acesso, campos obrigatórios, imagem de capa e revisão.',drive:'1lr0RimLl_o19khc97X5AF7AQukxp7LWo',ordem:1}};
let MAN={},manOn=false,manSub='',manOpen=null;
function manPrev(x){return x.gdoc?'https://docs.google.com/document/d/'+x.drive+'/preview':'https://drive.google.com/file/d/'+x.drive+'/preview';}
function manView(x){return x.gdoc?'https://docs.google.com/document/d/'+x.drive+'/edit':'https://drive.google.com/file/d/'+x.drive+'/view';}
function driveId(t){t=String(t||'').trim();const m=t.match(/\/d\/([\w-]{20,})/)||t.match(/[?&]id=([\w-]{20,})/)||t.match(/^([\w-]{20,})$/);return m?m[1]:'';}
function loadMan(){if(!document.getElementById('manCss')){const st=document.createElement('style');st.id='manCss';st.textContent=`
#ptMan .man-hero{background:linear-gradient(135deg,rgba(201,154,46,.16),rgba(79,157,222,.08));border:1px solid rgba(201,154,46,.25);border-radius:18px;padding:22px 24px;margin-bottom:22px}
#ptMan .man-hero h2{margin:0 0 4px;font-size:19px}#ptMan .man-hero p{margin:0 0 14px;opacity:.8;font-size:13.5px}
#ptMan .man-q{width:100%;max-width:560px;padding:12px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-size:14.5px}
#ptMan .man-shelf{margin:0 0 26px}#ptMan .man-shelf h3{font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.7;margin:0 0 10px;display:flex;align-items:center;gap:8px}
#ptMan .man-shelf h3 i{width:10px;height:10px;border-radius:2px;display:inline-block}
#ptMan .man-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
#ptMan .man-book{position:relative;text-align:left;cursor:pointer;border:1px solid rgba(255,255,255,.1);border-radius:6px 12px 12px 6px;background:rgba(255,255,255,.04);padding:16px 16px 14px 24px;color:inherit;font:inherit;min-height:150px;display:flex;flex-direction:column;gap:6px;transition:transform .15s,background .15s}
#ptMan .man-book:hover{transform:translateY(-3px);background:rgba(255,255,255,.07)}
#ptMan .man-book::before{content:"";position:absolute;left:0;top:0;bottom:0;width:8px;border-radius:6px 0 0 6px;background:var(--c)}
#ptMan .man-book small{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65}
#ptMan .man-book b{font-size:15px;line-height:1.3}#ptMan .man-book span{font-size:12.5px;opacity:.78;line-height:1.45;flex:1}
#ptMan .man-book em{font-style:normal;font-size:12px;color:var(--c);font-weight:600}
#ptMan .man-ed{position:absolute;top:8px;right:8px;background:none;border:0;color:inherit;opacity:.5;cursor:pointer;font-size:12px}#ptMan .man-ed:hover{opacity:1}
#ptMan .man-read{border:1px solid rgba(255,255,255,.12);border-radius:14px;overflow:hidden;background:rgba(0,0,0,.2)}
#ptMan .man-rh{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.1)}
#ptMan .man-rh h2{margin:0;font-size:17px;flex:1;min-width:200px}#ptMan .man-rh a,#ptMan .man-rh button{font-size:13px}
#ptMan .man-read iframe{width:100%;height:calc(100vh - 230px);min-height:480px;border:0;background:#fff}
#ptMan .man-empty{opacity:.7;padding:30px 0}
#manSubs{display:flex;flex-direction:column}`;document.head.appendChild(st);}
 const s=document.getElementById('manSubs');if(s)s.classList.remove('sb-i');$('#manNovo').classList.toggle('hide',!isAdmin());
 renderMan();if(manOn)return;loadAcc().then(()=>{if(!adb||manOn)return;manOn=true;adb.collection('manuais').onSnapshot(async sn=>{const n={};sn.docs.forEach(x=>n[x.id]=x.data());MAN=n;
  if(!sn.docs.length&&isAdmin()&&!loadMan.seeded){loadMan.seeded=true;for(const [id,x] of Object.entries(MAN_SEED)){try{await adb.doc('manuais/'+id).set(Object.assign({},x,{criadoEm:new Date().toISOString(),criadoPor:LOGIN?LOGIN.nome:''}));}catch(e){}}}
  renderMan();},()=>{});});}
function manList(){return Object.entries(MAN).map(([id,x])=>Object.assign({id},x)).filter(x=>!x.inativo&&(!x.area||isAdmin()||temArea(x.area)));}
function renderMan(){const P=$('#ptMan');if(!P||P.classList.contains('hide'))return;const L=manList();const subs=[...new Set(MAN_SUBS.filter(a=>L.some(x=>x.assunto===a)).concat(L.map(x=>x.assunto).filter(Boolean)))];
 const S=$('#manSubs');if(S)S.innerHTML=`<button type="button" class="sb-i ${!manSub?'solid':''}" data-msub="">Todos os assuntos (${L.length})</button>`+subs.map(a=>`<button type="button" class="sb-i ${manSub===a?'solid':''}" data-msub="${esc(a)}">${esc(a)} (${L.filter(x=>x.assunto===a).length})</button>`).join('');
 const B=$('#manBody');
 if(manOpen&&MAN[manOpen]&&manList().some(m=>m.id===manOpen)){const x=Object.assign({id:manOpen},MAN[manOpen]);B.innerHTML=`<div class="man-read"><div class="man-rh"><button class="ab" type="button" data-mback>← Voltar à biblioteca</button><h2>${esc(x.titulo)}</h2><small style="opacity:.7">${esc([x.assunto,x.tipo,x.versao].filter(Boolean).join(' · '))}</small><a class="ab" href="${esc(manView(x))}" target="_blank" rel="noopener">Abrir no Drive</a></div><iframe src="${esc(manPrev(x))}" title="${esc(x.titulo)}" allow="autoplay"></iframe></div><p class="pt-s" style="margin-top:8px">Se o arquivo não abrir aqui, use "Abrir no Drive". É preciso estar com o e-mail da KC conectado no Google.</p>`;return;}
 const q=norm(($('#manQ')||{}).value||'');const F=L.filter(x=>(!manSub||x.assunto===manSub)&&(!q||norm([x.titulo,x.desc,x.assunto,x.tipo].join(' ')).includes(q)));
 const grupos=(manSub?[manSub]:subs).map(a=>[a,F.filter(x=>x.assunto===a).sort((p,r)=>(p.ordem||99)-(r.ordem||99)||String(p.titulo).localeCompare(String(r.titulo)))]).filter(g=>g[1].length);
 const qv=($('#manQ')||{}).value||'';
 B.innerHTML=`<div class="man-hero"><h2>O que você quer aprender hoje?</h2><p>Busque pelo nome do procedimento ou escolha um assunto no menu ao lado. Clique em um manual para ler aqui mesmo.</p><input class="man-q" id="manQ" placeholder="Buscar manual, POP ou checklist" value="${esc(qv)}"></div>`+
  (grupos.length?grupos.map(([a,G])=>`<section class="man-shelf"><h3><i style="background:${MAN_COR[a]||'#8a9bb5'}"></i>${esc(a)}</h3><div class="man-grid">${G.map(x=>`<div class="man-book" role="button" tabindex="0" data-mopen="${esc(x.id)}" style="--c:${MAN_COR[x.assunto]||'#8a9bb5'}">${isAdmin()?`<button class="man-ed" type="button" data-medit="${esc(x.id)}" title="Editar">Editar</button>`:''}<small>${esc([x.tipo,x.versao].filter(Boolean).join(' · '))}</small><b>${esc(x.titulo)}</b><span>${esc(x.desc||'')}</span><em>Ler →</em></div>`).join('')}</div></section>`).join(''):`<p class="man-empty">${L.length?'Nenhum manual encontrado com essa busca.':'Carregando a biblioteca…'}</p>`);}
function manModal(id){const x=id?MAN[id]:{titulo:'',assunto:manSub||'Pessoas',tipo:'POP',versao:'',desc:'',drive:''};
 modal(`<h3>${id?'Editar manual':'Novo manual'}</h3>${fld('mT','Título *',x.titulo)}<div class="g2f">${fld('mA','Assunto *',x.assunto,'text','list="dlMA"')}${fld('mTp','Tipo',x.tipo,'text','list="dlMT"')}</div><datalist id="dlMA">${MAN_SUBS.map(a=>`<option value="${esc(a)}">`).join('')}</datalist><datalist id="dlMT"><option value="POP"><option value="Checklist"><option value="Guia"><option value="Apresentação"><option value="Treinamento"><option value="Vídeo"></datalist>
 <div class="g2f">${fld('mV','Versão',x.versao,'text','placeholder="v1"')}${fld('mD','Link do arquivo no Drive *',x.drive?manView(x):'','text','placeholder="Cole o link de compartilhamento"')}</div>
 <div class="fld"><label for="mDs">Descrição curta</label><textarea id="mDs" rows="2">${esc(x.desc||'')}</textarea></div>${id?'<label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="mIn"> Tirar da biblioteca (inativar)</label>':''}`,
 async f=>{const g=s=>f.querySelector(s).value.trim();const t=g('#mT'),a=g('#mA'),link=g('#mD');if(!t||!a)return 'Informe o título e o assunto.';const did=driveId(link);if(!did)return 'Cole o link do arquivo no Drive.';
  const nid=id||norm(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)+'-'+Date.now().toString(36).slice(-4);
  const d=Object.assign({},x,{titulo:t,assunto:a,tipo:g('#mTp'),versao:g('#mV'),desc:g('#mDs'),drive:did,gdoc:/docs\.google\.com\/document/.test(link),inativo:id?f.querySelector('#mIn').checked:false,editadoEm:new Date().toISOString(),editadoPor:LOGIN?LOGIN.nome:''});
  await adb.doc('manuais/'+nid).set(d);toast(id?'Manual atualizado.':'Manual incluído.');},false,{wide:true});}
document.addEventListener('click',e=>{const P=e.target.closest('#ptMan');if(!P)return;let b;
 if(b=e.target.closest('[data-msub]')){manSub=b.dataset.msub;manOpen=null;renderMan();return;}
 if(b=e.target.closest('[data-medit]')){e.stopPropagation();manModal(b.dataset.medit);return;}
 if(b=e.target.closest('[data-mopen]')){manOpen=b.dataset.mopen;renderMan();window.scrollTo(0,0);if(LOGIN)logEv('man','Abriu manual',MAN[manOpen]?MAN[manOpen].titulo:'','');return;}
 if(e.target.closest('[data-mback]')){manOpen=null;renderMan();return;}
 if(e.target.closest('#manNovo')){manModal(null);return;}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'){const b=e.target.closest&&e.target.closest('#ptMan [data-mopen]');if(b)b.click();}});
let manQT;document.addEventListener('input',e=>{if(e.target.id!=='manQ')return;clearTimeout(manQT);manQT=setTimeout(()=>{const pos=e.target.selectionStart;renderMan();const n=$('#manQ');if(n){n.focus();n.setSelectionRange(pos,pos);}},250);});

// ----- Barra lateral esquerda em todas as áreas do portal
const SB_AREAS=[['crm','CRM','#ptCRM',()=>true],['com','Comercial','#ptComCard',()=>temArea('com')],['jur','Jurídico','#ptJurCard',()=>temArea('jur')],['fin','Financeiro','#ptFinCard',()=>temArea('fin')],['bsc','Planejamento Estratégico','#ptBscCard',()=>temArea('bsc')],['pap','Minhas responsabilidades','#ptPapCard',()=>true],['bib','Biblioteca KC','#ptBibCard',()=>true],['man','Manuais e Treinamentos','#ptManCard',()=>true],['adm','Administração','#ptAdmCard',()=>isAdmin()]];
const SB_PT={ptMan:'man',ptAdm:'adm',ptPap:'pap',ptBsc:'bsc',ptCom:'com',ptBib:'bib',ptJur:'jur',ptFin:'fin'};
function sbInit(){Object.entries(SB_PT).forEach(([pid,key])=>{const pt=document.getElementById(pid);if(!pt||pt.querySelector(':scope>.sb'))return;const wrap=pt.querySelector('.pt-wrap');const hdr=wrap.firstElementChild;const grp=hdr&&hdr.children[1];const tabs=wrap.querySelector(':scope>.pe-tabs');
 const nome=(SB_AREAS.find(a=>a[0]===key)||[])[1]||'';const as=document.createElement('aside');as.className='sb';as.setAttribute('aria-label','Menu da área');
 as.innerHTML=`<div class="sb-brand"><img src="logo_kc_rev.png" alt="KC Consultoria em Gestão"><small>${esc(nome)}</small></div><div class="sb-nav"></div><div class="sb-lb">Outras áreas</div><div class="sb-ar"></div><div class="sb-sp"></div><div class="sb-tools"></div><div class="sb-who"><b data-sb-who></b><br><button type="button" data-senha>Trocar senha</button> · <button type="button" data-sair>Sair</button></div>`;
 const nav=as.querySelector('.sb-nav'),tools=as.querySelector('.sb-tools');
 const home=grp&&grp.querySelector('[data-home2]');if(home){home.className='sb-i home';home.textContent='← Início';nav.appendChild(home);}
 if(tabs){const lb=document.createElement('div');lb.className='sb-lb';lb.textContent='Nesta área';nav.appendChild(lb);[...tabs.children].forEach(b=>{b.classList.remove('ab');b.classList.add('sb-i');nav.appendChild(b);});tabs.remove();}
 if(grp){['#peCmdBt','[data-log]','[data-tut]'].forEach(s=>{const b=grp.querySelector(s);if(b){b.classList.remove('ab','solid');b.classList.add('sb-i','tl');tools.appendChild(b);}});}
 pt.classList.add('sbx');pt.prepend(as);});sbAreas();}
function sbAreas(){document.querySelectorAll('.pt>.sb').forEach(as=>{const key=SB_PT[as.parentElement.id];const box=as.querySelector('.sb-ar');if(!box)return;box.innerHTML=LOGIN?SB_AREAS.filter(a=>a[0]!==key&&a[3]()).map(a=>`<button type="button" class="sb-i ar" data-sb-go="${a[2]}">${esc(a[1])}</button>`).join(''):'';const w=as.querySelector('[data-sb-who]');if(w)w.textContent=LOGIN?LOGIN.nome:'';});}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sb-go]');if(!b)return;const c=document.querySelector(b.dataset.sbGo);if(c)c.click();});

sbInit();
const TUT={
portal:['Como funciona o portal',`<p>O portal reúne as áreas da KC num só lugar. Cada pessoa entra com o próprio usuário (primeiro nome) e senha, e vê só as áreas liberadas para ela.</p><h4>Acessos</h4><ul><li>CRM e Manuais: toda a equipe.</li><li>Comercial, Financeiro e BSC: Katelline e Pedro.</li><li>Jurídico: Katelline, Pedro e Stefany.</li><li>Biblioteca KC: toda a equipe.</li><li>Minhas responsabilidades: toda a equipe; cada pessoa vê só o próprio papel e as próprias ações.</li><li>Administração: só a Katelline, que libera ou tira o acesso de cada pessoa.</li></ul><h4>Menu lateral</h4><p>Todas as áreas têm o menu na barra lateral esquerda: Início, as abas da área, atalhos para as outras áreas liberadas para você e, no fim, Caixa de comandos (onde houver), Registro de alterações e Como funciona.</p><h4>Registro de alterações e acessos</h4><p>Tudo o que qualquer pessoa da KC altera, cada aceite de "Estou ciente" e cada entrada nas áreas fica registrado com nome, data e hora. O botão "Registro de alterações" aparece só para a Katelline e o Pedro.</p><h4>Senha</h4><ul><li>Use "Trocar senha" no rodapé da home ou no menu do CRM. Mínimo de 8 caracteres.</li><li>O olhinho mostra o que você digitou.</li><li>Quando a Katelline redefine sua senha, você cria uma nova no próximo acesso.</li></ul>`],
fin:['Como funciona o Financeiro',`<p>Controle financeiro da KC: fechamentos mensais, DRE, painel de indicadores e notas fiscais. Acesso: Katelline e Pedro.</p><h4>De onde vêm os números</h4><ul><li>Fonte oficial: as planilhas da pasta 6. Financeiro (Restrito) > 1. Fechamentos mensais, no Drive.</li><li>Cada mês guarda os lançamentos da aba Controle, a DRE da aba DRE (ou Dashboard, em 2025), o caixa, as retiradas dos sócios e os apontamentos.</li><li>Quando a planilha tem DRE, ela é a oficial. O portal confere se a DRE bate com a soma dos lançamentos e mostra "Planilha conferida" ou "DRE ≠ lançamentos" em Fechamentos.</li><li><b>Regra da última planilha:</b> para cada ano vale somente a última versão da planilha de fechamento, que já traz todos os meses atualizados. Ao importar uma planilha nova, todos os meses daquele ano são refeitos só com os dados dela, e os das planilhas anteriores são desconsiderados.</li></ul><h4>Abas</h4><ul><li><b>Painel (BI)</b>: indicadores do período com comparação com o ano anterior, receita, gastos e resultado por mês, margens, caixa, para onde vai o dinheiro, maiores gastos e receita por cliente. Clique num mês, numa subcategoria, num gasto ou num cliente para filtrar tudo; clique de novo para tirar o filtro.</li><li><b>DRE</b>: visão mensal, trimestral ou comparando anos, com análise vertical (AV %), margens, caixa e retiradas. Exporta CSV.</li><li><b>Lançamentos</b>: todos os lançamentos do filtro, com total e exportação CSV.</li><li><b>Fechamentos</b>: um cartão por mês com receita, resultado, margem, caixa, apontamentos e o arquivo de origem.</li><li><b>Notas fiscais</b>: período de referência (mês e ano), cliente, número, emissão, valor e link da nota no Drive. A conferência lista as receitas sem nota cadastrada.</li></ul><h4>Indicadores</h4><ul><li>Margens bruta, operacional (EBIT), EBITDA e líquida: sempre sobre a receita líquida, como na planilha.</li><li>Fôlego de caixa: caixa do fim do período dividido pelo gasto médio mensal (custos, despesas e impostos). É um cálculo do portal, não da planilha.</li><li>Recorrentes e fixos: parte dos gastos classificada como Despesa Recorrente ou Custo Fixo.</li></ul><h4>Novo fechamento (Pedro)</h4><ol><li>Salve a planilha do mês na pasta 1. Fechamentos mensais, no padrão das anteriores (abas Controle, DRE e Apontamentos).</li><li>No portal, clique em Importar fechamento e escolha o arquivo .xlsx.</li><li>Confira a prévia: cada mês aparece como Novo, Muda o que está no portal ou Sem mudança. Cole o link do arquivo no Drive.</li><li>Clique em Gravar meses marcados. Um mês gravado substitui o que havia no portal.</li></ol><h4>Regras</h4><ul><li>Nenhum documento é enviado ao portal: notas fiscais e planilhas ficam no Drive e o portal guarda só o link.</li><li>Toda importação, nota cadastrada ou editada e exportação fica no Registro de alterações.</li></ul>`],
crm:['Como funciona o CRM',`<p>Base de relacionamento da KC: todas as pessoas, em todos os projetos, com histórico de e-mails, disparos, reuniões, propostas e contratos.</p><h4>Regras de uso (planejamento 2027)</h4><ul><li>Toda reunião comercial é registrada no CRM em até 24 horas por quem participou.</li><li>Toda proposta vira registro no Comercial com valor e próxima ação.</li><li>Disparo só a partir do CRM, com retornos marcados em até 5 dias úteis.</li><li>Segunda de manhã a Stefany atualiza o CRM e a Katelline revisa o pipeline.</li><li>Todo mês o relatório do CRM entra na reunião de resultados.</li><li>A cada trimestre, limpeza da base e revisão da situação dos contatos.</li></ul><h4>Regras da equipe</h4><ul><li>Todos consultam, cadastram, sobem planilhas, registram disparos e mensagens, editam e inativam contatos.</li><li>Nome: só correção de grafia ou complemento, nunca troca por outro nome.</li><li>Excluir: só o que você mesmo cadastrou, nos primeiros 15 minutos. Depois, use Inativar.</li><li>Toda alteração fica registrada com usuário, data e hora, no "Registro de alterações" (visível só para a Katelline e o Pedro).</li></ul><h4>Ligações automáticas</h4><ul><li>Proposta enviada no Comercial: o contato ganha o registro no histórico e, se era Lead frio, Contato ou Ex-cliente, vira Prospect.</li><li>Contrato assinado no Jurídico: o contato vira Cliente ativo, Fornecedor, Colaborador ou Parceiro, conforme o tipo do contrato.</li><li>Contrato de cliente encerrado: o contato vira Ex-cliente.</li></ul><h4>Assistente</h4><p>A lupa dourada no canto inferior esquerdo busca contatos e recebe comandos por texto, voz, fotos ou planilha. O manual completo está em Caixa de comandos.</p>`],
com:['Como funciona o Comercial',`<p>Propostas comerciais e pitches comerciais da KC. Acesso: Katelline e Pedro.</p><h4>Abas</h4><ul><li><b>Propostas comerciais</b>: cada proposta ligada à empresa e aos contatos do CRM.</li><li><b>Pitches comerciais</b>: as apresentações institucionais por serviço, no Canva. Não são modelos de proposta.</li></ul><h4>Propostas vindas do Canva</h4><ul><li>O link é o do Canva (ou do Drive). Nenhum arquivo é guardado no portal.</li><li>Quando a proposta não é dirigida a uma pessoa, ela fica só com a empresa e com a pendência "Vincular contato do CRM". Ao escolher o contato em Editar, a pendência sai sozinha.</li><li>Status "A definir" gera a pendência "Definir status" até alguém escolher o status real.</li><li>A coluna Envio mostra também a data da última alteração no Canva, para dar o norte de atualização. O Canva não mostra a data de criação.</li><li>Use o filtro "Com pendência" para ver o que falta completar.</li></ul><h4>Pitches</h4><p>Clique em "Abrir no Canva", leia o alerta e marque "Estou ciente: vou duplicar o design antes de editar". Só então o link abre. Para um cliente, sempre duplique e edite a cópia.</p><h4>Nova proposta</h4><ol><li>Clique em "Nova proposta".</li><li>Informe título, empresa e projeto.</li><li>Busque e selecione os contatos do CRM. Ao digitar a empresa, aparece o botão para incluir todos os contatos dela.</li><li>Escolha o status, valor, data de envio, validade e o link da proposta (Drive ou Canva).</li><li>Salve. Os contatos recebem o registro no histórico do CRM.</li></ol><h4>Status</h4><p>A definir, Em elaboração, Enviada, Em negociação, Aguardando retorno, Aceita, Recusada, Perdida / sem retorno. Cada mudança fica no histórico da proposta e do contato.</p><h4>Proposta aceita</h4><p>Aparece o botão "Enviar para o jurídico", que abre o contrato já preenchido com empresa, contatos e valor. Depois, a proposta mostra o status do contrato.</p><h4>Importar propostas já enviadas</h4><ol><li>Monte uma planilha com colunas como Empresa, Contato (e-mail), Proposta, Data, Valor, Status e Link.</li><li>Clique em "Importar planilha", escolha o arquivo e o projeto do lote.</li><li>E-mails que ainda não estão no CRM são cadastrados como Prospect.</li></ol>`],
jur:['Como funciona o Jurídico',`<p>Contratos da KC, da minuta à assinatura. Acesso: Katelline, Pedro e Stefany.</p><h4>Regra de ouro</h4><p>Nenhum documento é guardado no portal. Tudo fica no Drive da KC (pasta 7. Jurídico) e o portal guarda só o link.</p><h4>Aba Modelos de contrato</h4><ol><li>Escolha o modelo e clique em "Baixar minuta".</li><li>Leia o alerta: o link é da versão original, que não deve ser editada.</li><li>Marque "Estou ciente". Só então os botões de download e de cópia no Drive ficam ativos.</li><li>Edite a sua cópia (no computador ou no Google Docs), nunca o original.</li></ol><p>Cada "Estou ciente" e cada download ficam no Registro de alterações, com nome, data e hora.</p><p>Modelos que vieram da pasta "Em construção" trazem um aviso para revisar a minuta antes de usar. Só a Katelline inclui, edita ou retira modelos.</p><h4>Aba Gestão de contratos</h4><ul><li>Entrada pelo Comercial (proposta aceita e "Enviar para o jurídico") ou direto em "Novo contrato".</li><li>Todo contrato é vinculado a pessoas do CRM. Busque pelo nome, e-mail ou empresa. Se a pessoa não existir, use "Cadastrar no CRM e vincular".</li><li>Registre empresa, serviço, quem assinou, data da assinatura, vigência, valor, prazo de aviso prévio e os links do Drive.</li></ul><h4>Status</h4><p>Aguardando minuta, Minuta em elaboração, Em revisão da minuta, Em alteração da minuta, Enviado para assinatura, Pendente: anexar contrato assinado, Assinado, Encerrado, Cancelado.</p><h4>Assinado</h4><ul><li>É obrigatório colar o link do Drive do contrato assinado.</li><li>O tipo do contrato atualiza o CRM: Cliente vira Cliente ativo; Fornecedor, Colaborador e Parceiro, idem. Contrato de cliente Encerrado vira Ex-cliente.</li><li>Termos aditivos e anexos entram em "Outros documentos", cada um com o seu link.</li></ul><h4>Alertas de renovação</h4><p>O calendário mostra o prazo para avisar se a KC renova (aviso prévio) e o fim da vigência ou da fidelidade. O que vence em até 60 dias fica em destaque, e o que já passou aparece em vermelho.</p>`],
bsc:['Como funciona o Planejamento Estratégico',`<p>Plano estratégico da KC e Balanced Scorecard (BSC) ao vivo. Acesso e edição: Katelline e Pedro.</p><h4>Abas</h4><ul><li><b>Balanced Scorecard</b>: painel para acompanhar o ano escolhido. Mostra o atingimento por perspectiva, os indicadores com farol, o status de projetos, ações e KRs e as entregas por responsável.</li><li><b>2026 a 2030</b>: o plano detalhado de cada ano: diretrizes, balanço do ano (quando houver), decisões dos sócios, objetivos e metas, projetos e ações, OKRs por trimestre e caixa de ideias.</li><li><b>Setores e rotina</b>: maturidade por setor, os 11 setores da KC (missão, o que existe, lacunas, sugestões, indicadores e ações), rituais de gestão e papéis de cada pessoa.</li></ul><h4>Decisões dos sócios</h4><p>Cada tópico da pauta guarda por que importa, insumos, perguntas, a decisão e os próximos passos, com os projetos e ações ligados e o status atual. O tópico passa por A discutir, Em discussão e Decidido.</p><h4>Projetos e ações</h4><ul><li>Além do status, cada item tem prioridade, aprovação dos sócios (Proposta, Aprovada ou Descartada), setor e observação.</li><li>O que já foi realizado é marcado como Concluído (regra da Katelline, 16/12/2026).</li><li>Ações que tocam outras áreas continuam aqui, que é a fonte oficial do plano, e ganham um espelho na área correspondente (CRM, Comercial, Jurídico, Biblioteca) quando a Katelline valida, uma a uma.</li></ul><h4>Papéis e Minhas responsabilidades</h4><p>Os papéis são editados aqui pelos sócios. Cada pessoa vê só o próprio papel, as ações em seu nome e os rituais de que participa, no card Minhas responsabilidades da home (regra da Katelline, 16/12/2026).</p><h4>Filtro cruzado</h4><p>No painel, clique em uma perspectiva, em um status ou em um responsável para filtrar todo o painel. Clique de novo, ou em Limpar filtros, para voltar.</p><h4>Farol dos indicadores</h4><ul><li>Indicadores pontuais (ex.: ticket médio, headcount): verde quando atingem a meta, amarelo a partir de 70% e vermelho abaixo disso.</li><li>Indicadores acumulados (ex.: novas prefeituras): o farol compara com o ritmo esperado até hoje. Em junho, metade da meta já conta como no ritmo.</li><li>Entregas (marcos): Concluído conta 100%, Em andamento conta 50%.</li><li>Sem medição: o indicador ainda não tem resultado registrado no ano.</li></ul><h4>Como editar</h4><ol><li>Resultado: no painel, clique em Atualizar ao lado do indicador. Cada registro fica no histórico com data e autor.</li><li>Status de projetos, ações e KRs: mude direto na lista.</li><li>Objetivos, metas, projetos e OKRs: use os botões Novo e Editar em cada aba de ano.</li><li>Caixa de comandos: escreva, dite ou anexe planilha, texto, Word ou foto. O assistente propõe as alterações e só grava quando você clica em Confirmar.</li></ol><h4>Origem dos dados</h4><p>Carga inicial a partir da planilha BSC 2026-2028 (abas BSC e OKRs do 2º trimestre de 2026), feita em 16/12/2026. Em 16/12/2026 entrou todo o conteúdo do antigo painel Planejamento KC 2027 (reunião dos sócios de 11/12): balanço de 2026, pauta e decisões, 40 iniciativas, ideias, setores, rituais, papéis, diagnóstico do CRM e o BSC com responsável, frequência e realizado de 2026.</p>`],
pap:['Como funciona Minhas responsabilidades',`<p>Cada pessoa da KC vê aqui só o que é dela: o papel, os projetos e ações em seu nome, os resultados-chave (OKRs) e os rituais de que participa.</p><ul><li>Quem define e atualiza os papéis e os status são a Katelline e o Pedro, no Planejamento Estratégico (aba Setores e rotina).</li><li>Se algo estiver errado ou faltando, avise a Katelline ou o Pedro.</li></ul>`],
bib:['Como funciona a Biblioteca KC',`<p>Modelos e materiais da KC no Canva, para toda a equipe. O portal guarda só o link; o arquivo continua no Canva.</p><h4>Seções</h4><ul><li><b>Vagas</b>: modelos de divulgação de vaga (resumido, secretária, consultoria).</li><li><b>Posts</b>: posts das redes, com a rede (LinkedIn, Instagram ou outra) e o assunto.</li><li><b>Mensagens KC</b>: boas-vindas de colaborador, fim de ano, mensagens para cliente.</li><li><b>Blog</b>: conteúdos do blog, por assunto.</li><li><b>Outros</b>: checklist de viagem, onboarding de colaboradores e etiqueta personalizável.</li></ul><h4>Regra de ouro: duplique antes de editar</h4><ol><li>Clique em "Abrir no Canva".</li><li>Leia o alerta: o link abre o design original, que não deve ser editado.</li><li>Marque "Estou ciente: vou duplicar o design antes de editar". Só então o botão libera.</li><li>No Canva, use Arquivo &gt; Fazer uma cópia e trabalhe só na cópia, com o nome da nova vaga, post ou mensagem.</li></ol><p>O aceite fica no Registro de alterações, com nome, data e hora.</p><h4>Incluir ou editar</h4><ul><li>Toda a equipe inclui e edita materiais: nome, seção, link do Canva, rede, assunto, tipo e data da última alteração.</li><li>Retirar um material da biblioteca: só a Katelline.</li><li>Propostas e pitches comerciais não ficam aqui: estão no Comercial, com acesso só da Katelline e do Pedro.</li></ul>`],
adm:['Como funciona a Administração',`<p>Área exclusiva da Katelline.</p><ul><li>Perfil: Equipe ou Administradora.</li><li>Áreas restritas: libere ou tire Comercial, Financeiro, Jurídico e BSC de cada pessoa.</li><li>Redefinir senha: a pessoa cria a própria senha no próximo acesso.</li><li>Incluir pessoa: o usuário é o primeiro nome, com senha provisória.</li><li>Desativar: a pessoa perde o acesso na hora, sem apagar o que ela registrou.</li><li>Últimas alterações: as 20 mudanças mais recentes no CRM, com quem fez e quando.</li><li>Registro de alterações: o histórico completo de todas as áreas (alterações, aceites e acessos), com filtro por área, pessoa e tipo. Também fica disponível para o Pedro.</li></ul>`]};
function tutModal(k){const t=TUT[k];if(!t)return;modal(`<h3>${t[0]}</h3><div class="tut">${t[1]}</div>`,async()=>{},false,{wide:true,noOk:true});}

// ---------- Tela de administração
function fdt(t){if(!t)return '';const d=new Date(t);return fmt(t.slice(0,10))+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function renderAdm(){if(!isAdmin())return;const L=userList();
 $('#admUsers').innerHTML='<tr><th>Nome</th><th>Usuário</th><th>Perfil</th><th>Áreas restritas</th><th>Situação</th><th>Senha</th><th></th></tr>'+L.map(u=>{const eu=u.id===LOGIN.id;const a=ACC[u.id]||{};return `<tr><td><b>${esc(u.nome)}</b>${eu?' <small>(você)</small>':''}</td><td>${esc(u.nome)}</td>
  <td>${eu?'Administradora':`<select data-papel="${esc(u.id)}"><option value="equipe" ${u.papel!=='admin'?'selected':''}>Equipe</option><option value="admin" ${u.papel==='admin'?'selected':''}>Administradora</option></select>`}</td>
  <td>${eu?'<small>todas</small>':AREAS.map(([k,l])=>`<label style="display:inline-flex;gap:5px;align-items:center;cursor:pointer;margin-right:10px"><input type="checkbox" data-area="${k}" data-uid="${esc(u.id)}" ${u[k]?'checked':''}><small>${l}</small></label>`).join('')}</td><td><span class="tg ${u.ativo===false?'off':'on'}">${u.ativo===false?'Desativado':'Ativo'}</span></td>
  <td><small>${a.h2?'alterada em '+esc(fdt(a.senhaEm))+(a.senhaPor?' por '+esc(a.senhaPor):''):'senha inicial'}${a.trocar?' · troca pendente':''}</small></td>
  <td style="white-space:nowrap"><button class="ab" type="button" data-reset="${esc(u.id)}">Redefinir senha</button>${eu?'':`<button class="ab" type="button" data-ativo="${esc(u.id)}">${u.ativo===false?'Reativar':'Desativar'}</button>`}</td></tr>`;}).join('');
 $('#admNote').textContent=adb?'As senhas ficam guardadas com proteção (hash com sal), nunca em texto. Ao redefinir, a pessoa precisa criar uma senha própria no próximo acesso.':'Sem conexão com a base: entre na sua conta Claude para alterar usuários.';
 const R=Object.entries(REG).filter(([,r])=>r.updatedAt).sort((a,b)=>b[1].updatedAt.localeCompare(a[1].updatedAt)).slice(0,20);
 $('#admLog').innerHTML='<tr><th>Quando</th><th>Quem</th><th>Contato</th><th>O que mudou</th></tr>'+(R.length?R.map(([id,r])=>{const c=byId[id];const k=Object.keys(r).filter(x=>!['updatedAt','updatedBy','updatedLogin','historico','novo','criadoLogin','criadoEm'].includes(x)).slice(0,5).join(', ');return `<tr><td><small>${esc(fdt(r.updatedAt))}</small></td><td>${esc(r.updatedLogin||names[r.updatedBy]||'equipe')}</td><td>${esc(c?(c.nome||c.email):(r.nome||r.email||id))}${r.excluido?' <span class="tg off">excluído</span>':''}</td><td><small>${esc(k)}</small></td></tr>`;}).join(''):'<tr><td colspan="4"><small>Nenhuma alteração registrada ainda.</small></td></tr>');}
document.addEventListener('change',async e=>{const fb=e.target.closest('[data-area]');if(fb&&isAdmin()){const k=fb.dataset.area,l=(AREAS.find(a=>a[0]===k)||[])[1];try{await setAcc(fb.dataset.uid,{[k]:fb.checked});toast('Acesso a '+l+(fb.checked?' liberado.':' removido.'));}catch(x){toast(x.message);}renderAdm();return;}const s=e.target.closest('[data-papel]');if(!s||!isAdmin())return;try{await setAcc(s.dataset.papel,{papel:s.value});toast('Perfil atualizado.');}catch(x){toast(x.message);}renderAdm();});
document.addEventListener('click',async e=>{if(!isAdmin())return;
 const r=e.target.closest('[data-reset]');if(r){const id=r.dataset.reset,u=getUser(id),eu=id===LOGIN.id;
  modal(`<h3>Redefinir senha de ${esc(u.nome)}</h3><p>${eu?'Sua nova senha vale a partir do próximo acesso.':'Defina uma senha provisória e envie para a pessoa. No primeiro acesso ela cria a própria senha.'}</p>`+pwField('rNova',eu?'Nova senha':'Senha provisória')+pwField('rConf','Confirme'),
   async f=>{const n=f.querySelector('#rNova').value,c=f.querySelector('#rConf').value;const v=novaOk(n,c);if(v)return v;await setPass(id,n,{trocar:!eu});toast('Senha de '+u.nome+' redefinida.');renderAdm();});return;}
 const a=e.target.closest('[data-ativo]');if(a){const id=a.dataset.ativo,u=getUser(id);const on=u.ativo===false;if(!confirm((on?'Reativar':'Desativar')+' o acesso de '+u.nome+'?'))return;try{await setAcc(id,{ativo:on});toast('Acesso de '+u.nome+(on?' reativado.':' desativado.'));}catch(x){toast(x.message);}renderAdm();return;}
 if(e.target.closest('#admNovo')){modal('<h3>Incluir pessoa</h3><p>O usuário é o primeiro nome. Defina uma senha provisória; no primeiro acesso a pessoa cria a própria.</p><label for="nNome">Primeiro nome</label><div class="pw"><input id="nNome" required></div><label for="nPapel">Perfil</label><div class="pw"><select id="nPapel"><option value="equipe">Equipe</option><option value="admin">Administradora</option></select></div>'+pwField('nSenha','Senha provisória')+pwField('nConf','Confirme'),
   async f=>{const nome=f.querySelector('#nNome').value.trim().split(/\s+/)[0];if(!nome)return 'Informe o primeiro nome.';const id=norm(nome).replace(/[^a-z0-9]/g,'');if(!id)return 'Nome inválido.';if(getUser(id)||ALIAS[id])return 'Já existe um usuário com esse nome.';
    const n=f.querySelector('#nSenha').value,c=f.querySelector('#nConf').value;const v=novaOk(n,c);if(v)return v;const nm=nome.charAt(0).toUpperCase()+nome.slice(1);
    await setPass(id,n,{nome:nm,papel:f.querySelector('#nPapel').value,ativo:true,trocar:true,criadoEm:new Date().toISOString(),criadoPor:LOGIN.nome});toast(nm+' incluído(a). Usuário: '+nm+'.');renderAdm();});}});

(function(){enterAs(window.__KC_ID);showPortal('home');loadAcc();})();


function defaultSit(b){if(b.situacao)return b.situacao;const t=b.tags||[];if(t.includes('colaborador'))return 'Colaborador';if(t.includes('lead frio'))return 'Lead frio';if(t.includes('patrocinador KCEA')||t.includes('parceria'))return 'Parceiro';if(t.includes('fornecedor'))return 'Fornecedor';if(t.includes('cliente'))return 'Cliente a confirmar';if(t.includes('lead')||t.includes('proposta comercial'))return 'Prospect';return 'Contato';}

function build(){
 C=[];byId={};byEmail={};byPhone={};
 const all=BASE.slice();
 for(const [id,r] of Object.entries(REG)){if(r&&r.novo&&!BASE.find(b=>b.id===id))all.push(Object.assign({id},r));}
 const dispList=Object.entries(DISP).map(([id,d])=>Object.assign({id},d));
 const recv={},resp={},prog={};
 for(const d of dispList){const tgt=d.status==='programado'?prog:recv;for(const i of d.destinatarios||[])(tgt[i]=tgt[i]||[]).push(d);for(const i of d.retornos||[])(resp[i]=resp[i]||[]).push(d);}
 for(const b of all){
  const r=REG[b.id]||{};if(r.excluido)continue;
  const c={id:b.id,nome:r.nome??b.nome??'',email:(r.email??b.email??'').trim(),telefone:r.telefone??b.telefone??'',empresa:r.empresa??b.empresa??'',cargo:r.cargo??b.cargo??'',
   projetos:r.projetos??b.projetos??[],tags:r.tags??b.tags??[],lista:b.lista||'Novos contatos',origem:b.origem||'',obs:b.obs||'',dados:r.dados?Object.assign({},b.dados||{},r.dados):(b.dados||null),nota:r.nota||'',
   situacao:r.situacao||defaultSit(b),sitManual:!!r.situacao,invalido:!!r.invalido,conferir:!!b.conferir,r};
  const ev=[];
  if(b.ultimoEnvio)ev.push({data:b.ultimoEnvio,tipo:'E-mail',assunto:b.assuntoRef||'',de:deFromOrigem(b.origem),resp:!!b.respondeu,hist:true});
  if(b.ultimaReuniao)ev.push({data:b.ultimaReuniao,tipo:'Reunião',assunto:b.reuniaoRef||'',de:'Agenda',n:b.nReunioes});
  for(const d of recv[b.id]||[])ev.push({data:d.data,tipo:'Disparo',assunto:d.assunto,de:d.de,canal:d.canal,resp:(d.retornos||[]).includes(b.id),ent:(d.entrega||{})[b.id]||null,disp:d.id});
  for(const d of prog[b.id]||[])ev.push({data:d.data,tipo:'Disparo programado',assunto:d.assunto,de:d.de,canal:d.canal,prog:true,disp:d.id});
  for(const h of r.historico||[])ev.push({data:h.data,tipo:h.tipo||'Contato',assunto:h.texto||h.assunto||'',de:h.de||'',resp:!!h.resp,por:h.por,porLogin:h.porLogin});
  ev.sort((a,b)=>(b.data||'').localeCompare(a.data||''));
  c.ev=ev;c.nDisp=(recv[b.id]||[]).length;
  c.respondeu=!!(r.respondeu??b.respondeu)||!!(resp[b.id]||[]).length||ev.some(e=>e.resp);
  const tIso=iso(TODAY);const last=ev.find(e=>!e.prog&&(e.data||'')<=tIso);c.prox=ev.filter(e=>e.prog||(e.data||'')>tIso).pop()||null;
  c.ult=last?last.data:'';c.ultDe=last?last.de:'';c.ultTipo=last?last.tipo:'';
  C.push(c);byId[c.id]=c;if(c.email)(byEmail[c.email.toLowerCase()]=byEmail[c.email.toLowerCase()]||[]).push(c);const pk=phoneKey(c.telefone);if(pk)(byPhone[pk]=byPhone[pk]||[]).push(c);
 }
 C.sort((a,b)=>(b.ult||'').localeCompare(a.ult||'')||a.nome.localeCompare(b.nome));
 render();
}

function phoneKey(t){const d=String(t||'').replace(/\D/g,'');return d.length>=8?d.slice(-8):'';}
function projList(){const s=new Set();C.forEach(c=>c.projetos.forEach(p=>s.add(p)));return [...s].sort();}
function fillSelects(){
 for(const sel of ['#fProj','#fProjP']){const e=$(sel);const v=e.value;e.innerHTML='<option value="">Todos os projetos</option>'+projList().map(p=>`<option>${esc(p)}</option>`).join('');e.value=v;}
 const s=$('#fSit');if(s.options.length<2)s.innerHTML+=SIT.map(x=>`<option>${esc(x)}</option>`).join('');
}

function render(){fillSelects();
 if(view==='painel')renderPainel();
 if(view==='contatos'||view==='clientes')renderContatos();
 if(view==='disparos')renderDisparos();
 if(selId&&(view==='contatos'||view==='clientes'))renderFicha(selId);
}

// ---------- Painel
let PF={sit:'',proj:'',mes:'',kpi:''},pfPage=0;
const KPIS=[['email','Com e-mail válido',c=>c.email&&!c.invalido],['disp','Receberam disparo',c=>c.nDisp>0],['resp','Já responderam',c=>c.respondeu],['cli','Clientes ativos',c=>c.situacao==='Cliente ativo'],['sem','Sem contato há 180+ dias',c=>daysAgo(c.ult)>180]];
const MN=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function pfApply(L,skip){const k=KPIS.find(x=>x[0]===PF.kpi);return L.filter(c=>(skip==='sit'||!PF.sit||c.situacao===PF.sit)&&(skip==='proj'||!PF.proj||c.projetos.includes(PF.proj))&&(skip==='mes'||!PF.mes||c.ev.some(e=>(e.data||'').slice(0,7)===PF.mes))&&(skip==='kpi'||!k||k[2](c)));}
function pfSet(k,v){PF[k]=PF[k]===v?'':v;if(k==='proj')$('#fProjP').value=PF.proj;pfPage=0;renderPainel();}
function renderPainel(){
 PF.proj=$('#fProjP').value;
 const L=pfApply(C);const LK=pfApply(C,'kpi');
 const disp=Object.entries(DISP).map(([id,d])=>Object.assign({id},d)).sort((a,b)=>(b.data||'').localeCompare(a.data||''));
 $('#k1').textContent=nfmt(LK.length);$('#k1d').textContent=nfmt(LK.filter(c=>c.email&&!c.invalido).length)+' com e-mail válido';
 const envd=disp.filter(d=>d.status!=='programado'),prg=disp.length-envd.length;$('#k2').textContent=nfmt(envd.length);$('#k2d').textContent=nfmt(LK.filter(c=>c.nDisp>0).length)+' contatos receberam'+(prg?' · '+prg+' programado(s)':'');
 const nr=LK.filter(c=>c.respondeu).length;$('#k3').textContent=nfmt(nr);$('#k3d').textContent=LK.length?(nr/LK.length*100).toFixed(1).replace('.',',')+'% da seleção':'';
 const ca=LK.filter(c=>c.situacao==='Cliente ativo').length;$('#k4').textContent=nfmt(ca);$('#k4d').textContent=nfmt(LK.filter(c=>c.situacao==='Cliente a confirmar').length)+' a confirmar';
 $('#k5').textContent=nfmt(LK.filter(c=>daysAgo(c.ult)>180).length);
 document.querySelectorAll('#v-painel .kpis .kpi').forEach((el,i)=>{const kid=KPIS[i][0];el.dataset.kpi=kid;el.classList.add('pf-click');el.classList.toggle('pf-on',PF.kpi===kid);el.title='Clique para filtrar';});
 // meses
 const LM=pfApply(C,'mes');
 const ms=[];for(let i=11;i>=0;i--){const d=new Date(TODAY.getFullYear(),TODAY.getMonth()-i,1);ms.push(d.toISOString().slice(0,7));}
 const al={},rp={};ms.forEach(m=>{al[m]=new Set();rp[m]=new Set();});
 for(const c of LM)for(const e of c.ev){const m=(e.data||'').slice(0,7);if(al[m]){al[m].add(c.id);if(e.resp)rp[m].add(c.id);}}
 const max=Math.max(1,...ms.map(m=>al[m].size));const W=560,H=190,x0=36,bw=(W-x0-10)/12;
 let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Contatos alcançados por mês">`;
 for(let i=0;i<=3;i++){const y=20+i*45;s+=`<line x1="${x0}" x2="${W-6}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${x0-6}" y="${y+4}" text-anchor="end">${nfmt(Math.round(max*(1-i/3)))}</text>`;}
 ms.forEach((m,i)=>{const v=al[m].size,r=rp[m].size,h=v/max*135,hr=r/max*135,x=x0+i*bw+bw*.18,w=bw*.64;const dim=PF.mes&&PF.mes!==m?' class="pf-dim"':'';
  s+=`<g data-pfmes="${m}" style="cursor:pointer"${dim}><rect x="${x0+i*bw}" y="15" width="${bw}" height="165" fill="transparent"/><rect x="${x}" y="${155-h}" width="${w}" height="${h}" rx="3" fill="${PF.mes===m?'var(--brass)':(i===11?'var(--brass)':'var(--navy-2)')}"><title>${MN[+m.slice(5)-1]}: ${v} alcançados, ${r} responderam. Clique para filtrar.</title></rect>`;
  if(r)s+=`<rect x="${x+w*.25}" y="${155-hr}" width="${w*.5}" height="${hr}" rx="2" fill="var(--ok)"/>`;
  s+=`<text x="${x+w/2}" y="174" text-anchor="middle">${MN[+m.slice(5)-1]}</text></g>`;});
 $('#chMes').innerHTML=s+'</svg>';
 // situacao donut
 const LS=pfApply(C,'sit');
 const cnt={};LS.forEach(c=>cnt[c.situacao]=(cnt[c.situacao]||0)+1);const tot=LS.length||1;let off=0,R=48,P=2*Math.PI*R;
 let d=`<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 140 150" style="width:150px;flex:none" role="img" aria-label="Situação da base"><g transform="translate(70 75)" fill="none" stroke-width="22"><circle r="${R}" stroke="var(--surface-2)"/>`;
 const order=SIT.filter(k=>cnt[k]);
 order.forEach(k=>{const len=cnt[k]/tot*P;d+=`<circle r="${R}" stroke="${SITCOL[k]}" stroke-dasharray="${len} ${P-len}" stroke-dashoffset="${-off}" transform="rotate(-90)" data-pfsit="${esc(k)}" style="cursor:pointer" ${PF.sit&&PF.sit!==k?'class="pf-dim"':''}><title>${esc(k)}: ${cnt[k]}. Clique para filtrar.</title></circle>`;off+=len;});
 const tc=PF.sit?(cnt[PF.sit]||0):LS.length;
 d+=`</g><text x="70" y="74" text-anchor="middle" style="font:600 18px Oswald;fill:var(--ink)">${nfmt(tc)}</text><text x="70" y="90" text-anchor="middle">${PF.sit?esc(PF.sit.toLowerCase()):'contatos'}</text>`;
 d+='</svg><div class="legend" style="flex-direction:column;gap:4px">'+order.map(k=>`<span class="pf-click ${PF.sit&&PF.sit!==k?'pf-dim':''} ${PF.sit===k?'pf-on':''}" data-pfsit="${esc(k)}"><i style="background:${SITCOL[k]}"></i>${esc(k)} · ${nfmt(cnt[k])}</span>`).join('')+'</div></div>';
 $('#chSit').innerHTML=d;
 // disparos
 $('#tbDisp').innerHTML=disp.length?dispTable(disp.slice(0,6),false):'<div class="muted">Nenhum disparo registrado ainda.</div>';
 // projetos
 const LP=pfApply(C,'proj');
 const pc={};LP.forEach(c=>c.projetos.forEach(p=>pc[p]=(pc[p]||0)+1));const pm=Math.max(1,...Object.values(pc));
 $('#chProj').innerHTML=Object.entries(pc).sort((a,b)=>b[1]-a[1]).map(([p,n])=>`<div class="row pf-click ${PF.proj&&PF.proj!==p?'pf-dim':''} ${PF.proj===p?'pf-on':''}" data-pfproj="${esc(p)}" title="Clique para filtrar"><span>${esc(p)}</span><div class="t"><b style="width:${n/pm*100}%"></b></div><span class="n">${nfmt(n)}</span></div>`).join('')||'<div class="muted">Nenhum contato com projeto nesta seleção.</div>';
 // chips
 const chips=[];if(PF.sit)chips.push(['sit','Situação',PF.sit]);if(PF.proj)chips.push(['proj','Projeto',PF.proj]);if(PF.mes)chips.push(['mes','Mês',MN[+PF.mes.slice(5)-1]+'/'+PF.mes.slice(0,4)]);if(PF.kpi)chips.push(['kpi','Indicador',(KPIS.find(x=>x[0]===PF.kpi)||[])[1]]);
 $('#pfBar').innerHTML=chips.length?'<small class="muted">Filtrando:</small>'+chips.map(([k,l,v])=>`<button class="pfchip" data-pfdel="${k}">${l}: <b>${esc(v)}</b> ✕</button>`).join('')+'<button class="pfclear" data-pfdel="all">Limpar filtros</button>':'';
 // lista
 const per=25,np=Math.max(1,Math.ceil(L.length/per));if(pfPage>=np)pfPage=np-1;const rows=L.slice(pfPage*per,pfPage*per+per);
 $('#pfList').innerHTML=`<div class="pfhead"><h3 style="margin:0">${chips.length?'Contatos do filtro':'Todos os contatos'} · ${nfmt(L.length)} ${HI('Clique em qualquer item do painel (situação, projeto, mês ou indicador) para filtrar esta lista, como num painel de BI. Clique de novo no mesmo item para tirar o filtro. Clique em uma pessoa para abrir a ficha.')}</h3><div style="display:flex;gap:6px"><button class="btn" id="pfOpen" type="button">Abrir em Contatos</button><button class="btn" id="pfExp" type="button">Exportar planilha</button></div></div>`+
  (rows.length?`<table><tr><th>Contato</th><th>Empresa</th><th>Último contato</th><th>Situação</th></tr>`+rows.map(c=>`<tr class="click" data-id="${esc(c.id)}"><td><b>${esc(c.nome||c.email||c.telefone||'(sem nome)')}</b><br><small>${esc(c.nome?(c.email||c.telefone):(c.email?c.telefone:''))}</small></td><td><small>${esc(c.empresa||'')}</small></td><td>${fmt(c.ult)||'<small>nunca</small>'}</td><td><span class="tag ${SITC[c.situacao]||''}">${esc(c.situacao)}</span></td></tr>`).join('')+'</table>'+
  `<div style="display:flex;justify-content:flex-end;gap:8px;align-items:center;margin-top:8px"><small class="muted">página ${pfPage+1} de ${np}</small><button class="btn" data-pp="-1" ${pfPage?'':'disabled'}>‹</button><button class="btn" data-pp="1" ${pfPage<np-1?'':'disabled'}>›</button></div>`:'<div class="muted">Nenhum contato com esses filtros.</div>');
 $('#pfOpen').onclick=()=>{document.querySelector('nav button[data-v=contatos]').click();$('#fSit').value=PF.sit;$('#fProj').value=PF.proj;$('#fUlt').value=PF.kpi==='sem'?'-180':'';$('#fResp').value=PF.kpi==='resp'?'s':'';page=0;renderContatos();if(PF.mes||(PF.kpi&&!['sem','resp','cli'].includes(PF.kpi)))toast('Filtros de mês e de alguns indicadores ficam só no painel. Use Exportar planilha para levar a lista exata.');};
 $('#pfExp').onclick=()=>{if(!L.length){toast('Nenhum contato com esses filtros.');return;}saveList(L,['painel',PF.sit,PF.proj,PF.mes].filter(Boolean).join(' '));};
}
function dispTable(list,click){return `<table><tr><th>Assunto</th><th>Data</th><th>De</th><th>Enviados</th><th>Retornos</th><th>Inválidos</th></tr>`+list.map(d=>`<tr class="${click?'click':''} ${selDisp===d.id?'sel':''}" data-d="${esc(d.id)}"><td>${esc(d.assunto)}${d.status==='programado'?' <span class="tag t-prog">programado</span>':''}<br><small>${esc(d.canal||'E-mail')}${d.projeto?' · '+esc(d.projeto):''}</small></td><td>${fmt(d.data)}</td><td>${esc(shortDe(d.de))}</td><td>${nfmt(d.total||(d.destinatarios||[]).length)}</td><td><span class="tag t-ok">${nfmt((d.retornos||[]).length)}</span></td><td><span class="tag t-no">${nfmt(d.invalidos||0)}</span></td></tr>`).join('')+'</table>';}
function shortDe(s){return (s||'').replace('@consultoriakc.com','@');}

// ---------- Contatos
function filtered(){
 const q=$('#q').value.trim().toLowerCase(),sit=view==='clientes'?'Cliente ativo':$('#fSit').value,pj=$('#fProj').value,u=$('#fUlt').value,rs=$('#fResp').value,em=$('#fMail').value;
 return C.filter(c=>{
  if(sit&&c.situacao!==sit)return false;if(pj&&!c.projetos.includes(pj))return false;
  if(rs==='s'&&!c.respondeu)return false;if(rs==='n'&&c.respondeu)return false;
  if(em==='s'&&(!c.email||c.invalido))return false;if(em==='n'&&c.email)return false;if(em==='i'&&!faltando(c).length)return false;
  if(u){const da=daysAgo(c.ult);if(u==='-0'){if(c.ult)return false;}else if(u[0]==='-'){if(!(da>180&&c.ult))return false;}else if(!(da<=+u))return false;}
  if(q&&!(c.nome+' '+c.email+' '+c.empresa+' '+c.telefone).toLowerCase().includes(q))return false;return true;});
}
function renderContatos(){
 $('#ctTitle').textContent=view==='clientes'?'Clientes ativos':'Contatos';
 $('#ctSub').textContent=view==='clientes'?'Quem está com contrato vigente. Mude a situação na ficha do contato.':'Busca, filtros e histórico completo de cada pessoa';
 $('#fSit').classList.toggle('hide',view==='clientes');
 const L=filtered(),per=50,pages=Math.max(1,Math.ceil(L.length/per));if(page>=pages)page=0;
 const rows=L.slice(page*per,page*per+per);
 $('#tbCont').innerHTML=rows.length?`<table><tr><th>Contato</th><th>Disparos</th><th>Último contato</th><th>Situação</th></tr>`+rows.map(c=>`<tr class="click ${selId===c.id?'sel':''}" data-id="${esc(c.id)}"><td><b>${esc(c.nome||c.email||'(sem nome)')}</b><br><small>${c.nome?esc(c.email||c.telefone||'sem e-mail'):esc(c.telefone)}${c.empresa&&!(c.email||'').endsWith('@'+c.empresa)?' · '+esc(c.empresa):''}${c.invalido?' · inválido':''}</small></td><td>${c.nDisp}</td><td>${fmt(c.ult)||'<small>nunca</small>'}<br><small>${esc(shortDe(c.ultDe))}</small></td><td><span class="tag ${SITC[c.situacao]}">${esc(c.situacao)}</span>${c.respondeu?' <span class="tag t-ok">respondeu</span>':''}</td></tr>`).join('')+'</table>':'<div class="muted">Nenhum contato com esses filtros.</div>';
 $('#pager').innerHTML=`${nfmt(L.length)} contatos · página ${page+1} de ${pages} <button class="btn q" data-p="-1" ${page?'':'disabled'}>‹</button><button class="btn q" data-p="1" ${page<pages-1?'':'disabled'}>›</button>`;
}
function renderFicha(id){
 const c=byId[id];const F=$('#ficha');if(!c){F.innerHTML='<div class="muted">Selecione um contato para ver a ficha.</div>';return;}
 const opt=SIT.map(s=>`<option ${s===c.situacao?'selected':''}>${esc(s)}</option>`).join('');
 const fl=faltando(c);F.innerHTML=`<h2>${esc(c.nome||c.email||'(sem nome)')}</h2><div class="sub">${esc(c.empresa)}${c.empresa&&c.lista?' · ':''}${esc(c.lista)}</div>${fl.length?`<div style="margin:8px 0;padding:6px 10px;border-radius:8px;border:1px solid var(--warn);font-size:12.5px">Dados incompletos: falta ${esc(fl.join(', '))}. Clique em Editar dados para completar.</div>`:''}
 <dl><dt>E-mail</dt><dd>${esc(c.email)||'<span class="muted">não informado</span>'}${c.invalido?' <span class="tag t-no">inválido</span>':''}</dd>
 <dt>Telefone</dt><dd>${esc(c.telefone)||'<span class="muted">não informado</span>'}</dd>${c.cargo?`<dt>Cargo</dt><dd>${esc(c.cargo)}</dd>`:''}
 <dt>Situação ${HI('Escolha a situação atual e clique em Salvar. Cliente ativo: contrato vigente. Cliente a confirmar: veio de etiqueta antiga, precisa de revisão. Prospect: em negociação. Colaborador: equipe da KC. Lead frio: contato de lista ou evento, sem relacionamento ainda.')}</dt><dd><select id="eSit">${opt}</select></dd>
 <dt>Projetos ${HI(PROJ_HINT)}</dt><dd>${esc(c.projetos.join(', '))||'<span class="muted">nenhum</span>'}</dd>
 <dt>Disparos recebidos</dt><dd>${c.nDisp}${c.respondeu?' · já respondeu':''}</dd>
 <dt>Último contato</dt><dd>${c.ult?fmt(c.ult)+', '+esc(c.ultTipo)+(c.ultDe?' por '+esc(c.ultDe):''):'nunca'}</dd>${c.prox?`<dt>Próximo</dt><dd>${fmt(c.prox.data)}, ${esc(c.prox.tipo)}: ${esc(c.prox.assunto)}</dd>`:''}
 ${c.tags.length?`<dt>Assuntos</dt><dd>${esc(c.tags.join(', '))}</dd>`:''}
 ${c.obs?`<dt>Observações</dt><dd>${esc(c.obs)}</dd>`:''}${c.dados?`<dt>Dados internos ${HI('Controle interno do administrativo: nascimento, endereço, CPF/CNPJ e dados bancários, vindos da planilha CRM do Drive.')}</dt><dd>${[['nascimento','Nascimento'],['endereco','Endereço'],['cpfCnpj','CPF/CNPJ'],['pix','Pix'],['banco','Banco'],['agencia','Agência'],['conta','Conta']].filter(([k])=>c.dados[k]).map(([k,l])=>`<small>${l}:</small> ${esc(c.dados[k])}`).join('<br>')}</dd>`:''}${negFicha(c.id)}</dl>
 <label class="sub">Nota interna ${HI('Anotação livre visível para toda a equipe. Clique em Salvar para gravar.')}</label><textarea id="eNota" style="width:100%;min-height:56px;margin:4px 0 8px">${esc(c.nota)}</textarea>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn f" id="eSave">Salvar</button><button class="btn q" id="eEdit">Editar dados</button><button class="btn q" id="eContato">Registrar contato</button>${c.situacao!=='Inativo'?'<button class="btn q" id="eInat">Inativar</button>':''}${podeExcluir(c.id)?`<button class="btn q" id="eDel" style="color:var(--warn)">Excluir${isAdmin()?'':' (até '+prazoExcluir(c.id)+')'}</button>`:''}</div>
 <div class="sub" style="margin:16px 0 4px">Histórico ${HI('Tudo o que aconteceu com esta pessoa, do mais recente ao mais antigo: e-mails, disparos, reuniões e contatos registrados. Bolinha verde: houve resposta.')}</div>
 <div class="tl">${c.ev.length?c.ev.slice(0,30).map(e=>`<div class="${e.resp?'r':''}">${esc(e.tipo)}${e.assunto?': “'+esc(e.assunto)+'”':''}<small>${fmt(e.data)}${e.de?' · '+esc(e.de):''}${e.canal&&e.canal!=='E-mail'?' · '+esc(e.canal):''}${e.resp?' · respondeu':''}${e.ent?' · '+esc(entTxt(e.ent)):''}${e.n>1?' · '+e.n+' reuniões no total':''}${e.porLogin||e.por?' · registrado por '+esc(e.porLogin||names[e.por]||'equipe'):''}</small></div>`).join(''):'<div>Nenhum registro ainda.</div>'}</div>
 ${c.r.updatedBy||c.r.updatedLogin?`<p class="sub">Última alteração por ${esc(c.r.updatedLogin||names[c.r.updatedBy]||'equipe')} em ${fmt((c.r.updatedAt||'').slice(0,10))} às ${esc((c.r.updatedAt?new Date(c.r.updatedAt).toTimeString().slice(0,5):''))}</p>`:''}${c.r.criadoLogin?`<p class="sub">Cadastrado por ${esc(c.r.criadoLogin==='katelline'?'Katelline':(USERS[c.r.criadoLogin]||{}).nome||'equipe')}</p>`:''}`;
 $('#eSave').onclick=async()=>{await writeReg(c.id,{situacao:$('#eSit').value,nota:$('#eNota').value});toast('Contato salvo.');};
 $('#eEdit').onclick=()=>editDialog(c);
 $('#eContato').onclick=()=>contatoDialog(c);
 if($('#eInat'))$('#eInat').onclick=async()=>{const m=prompt('Motivo da inativação (fica no histórico):','');if(m===null)return;await applyOps([{op:'inativar_contato',ids:[c.id],motivo:m}]);toast('Contato inativado. Ele continua na base com a situação Inativo.');};
 if($('#eDel'))$('#eDel').onclick=async()=>{if(!confirm('Excluir '+(c.nome||c.email)+' da base?'))return;await applyOps([{op:'excluir_contato',ids:[c.id]}]);selId=null;renderFicha(null);toast('Contato excluído.');};
}

// ---------- Disparos
const ENT={dkim:'voltou, não entregue (bloqueio do Yahoo)',inexistente:'voltou, endereço inexistente',recusado:'voltou, recusado pelo destinatário',cheia:'voltou, caixa cheia',atraso:'entrega atrasada'};
function entTxt(x){return ENT[x.s]||'não entregue';}
let entF='';
function entLista(d,dest){
 const ent=d.entrega||{},ret=d.retornos||[];
 const L=dest.map(c=>({id:c.id,nome:c.nome||c.email,email:c.email,e:ent[c.id]||null,r:ret.includes(c.id)})).concat((d.foraDaBase||[]).map(f=>({id:'',nome:f.email,email:f.excluido?'excluído da base':'fora da base',e:f.s?f:null,r:false})));
 const NE=(d.naoEnviados||[]).map(i=>byId[i]).filter(Boolean).map(c=>({id:c.id,nome:c.nome||c.email,email:c.email,ne:true})).concat((d.naoEnviadosFora||[]).map(e=>({id:'',nome:e,email:'fora da base',ne:true})));
 const volt=x=>x.e&&x.e.s!=='atraso';
 const G=[['','Todos',L.slice().sort((a,b)=>(b.e?1:0)-(a.e?1:0))],['v','Voltaram',L.filter(volt)],['a','Atrasados',L.filter(x=>x.e&&x.e.s==='atraso')],['s','Sem devolução',L.filter(x=>!x.e)],['r','Responderam',L.filter(x=>x.r)],['n','Não enviados',NE]].filter(g=>!g[0]||g[2].length);
 const g=G.find(x=>x[0]===entF)||G[0];
 return `<div class="sub">Situação de cada destinatário. Abertura: não medida, porque o envio saiu pelo Gmail comum.</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${G.map(x=>`<button class="btn ${x[0]===g[0]?'f':'q'}" data-entf="${x[0]}">${x[1]} (${nfmt(x[2].length)})</button>`).join('')}</div><div style="max-height:520px;overflow:auto"><table>${g[2].map(x=>`<tr ${x.id?`class="click" data-id="${esc(x.id)}"`:''}><td>${esc(x.nome)}<br><small>${esc(x.email)}</small><div style="margin-top:4px;white-space:normal">${x.r?'<span class="tag t-ok">respondeu</span> ':''}${x.ne?'<span class="tag t-no">não enviado</span>':x.e?`<span class="tag ${x.e.s==='atraso'?'t-prog':'t-no'}">${esc(entTxt(x.e))}</span><br><small>${esc(x.e.m||'')}</small>`:'<span class="tag">sem devolução</span>'}</div></td></tr>`).join('')}</table></div>`;
}
function renderDisparos(){
 const disp=Object.entries(DISP).map(([id,d])=>Object.assign({id},d)).sort((a,b)=>(b.data||'').localeCompare(a.data||''));
 $('#tbDisp2').innerHTML=disp.length?dispTable(disp,true):'<div class="muted">Nenhum disparo registrado ainda.</div>';
 const d=selDisp&&DISP[selDisp];const E=$('#dispDet');
 if(!d){E.innerHTML='<div class="muted">Selecione um disparo para ver os detalhes.</div>';return;}
 const dest=(d.destinatarios||[]).map(i=>byId[i]).filter(Boolean);
 const isP=d.status==='programado';
 E.innerHTML=`<h2>${esc(d.assunto)}</h2><div class="sub">${isP?'<span class="tag t-prog">programado</span> para ':''}${fmt(d.data)}${d.hora?' às '+esc(d.hora):''} · ${esc(d.canal||'E-mail')} · ${esc(d.de)}</div>
 <dl class="det" style="display:grid;grid-template-columns:130px 1fr;gap:6px 10px;font-size:12.5px;margin:12px 0"><dt class="muted">Destinatários</dt><dd style="margin:0">${d.total?nfmt(d.total)+' no envio, ':''}${nfmt(dest.length)} na base</dd><dt class="muted">Retornos</dt><dd style="margin:0">${nfmt((d.retornos||[]).length)}</dd><dt class="muted">${d.entrega?'Endereços inexistentes':'Inválidos removidos'}</dt><dd style="margin:0">${nfmt(d.invalidos||0)}</dd>${d.projeto?`<dt class="muted">Projeto</dt><dd style="margin:0">${esc(d.projeto)}</dd>`:''}${d.obs?`<dt class="muted">Observações</dt><dd style="margin:0">${esc(d.obs)}</dd>`:''}</dl>
 <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">${isP?'<button class="btn f" id="dSent">Marcar como enviado</button>':''}${d.html?'<button class="btn q" id="dView">Ver e-mail</button><button class="btn q" id="dCopyMail">Copiar e-mail formatado</button>':''}<button class="btn q" id="dLotes">Lotes de Cco</button>${isP?'':'<button class="btn q" id="dRet">Marcar retornos</button>'}</div><div id="dLotesBox"></div>
 ${d.entrega?entLista(d,dest):`<div class="sub">Primeiros destinatários</div><table>${dest.slice(0,40).map(c=>`<tr class="click" data-id="${esc(c.id)}"><td>${esc(c.nome||c.email)}<br><small>${esc(c.email)}</small></td><td>${(d.retornos||[]).includes(c.id)?'<span class="tag t-ok">respondeu</span>':''}</td></tr>`).join('')}</table>`}`;
 E.querySelectorAll('[data-entf]').forEach(b=>b.onclick=()=>{entF=b.dataset.entf;renderDisparos();});
 const em=dest.filter(c=>c.email&&!c.invalido).map(c=>c.email);
 $('#dLotes').onclick=()=>lotes(em,$('#dLotesBox'));
 if(d.html){$('#dView').onclick=()=>showMail(d.html);$('#dCopyMail').onclick=()=>copyHtml(d.html);}
 if(isP)$('#dSent').onclick=async()=>{const dt=prompt('Data em que foi enviado (AAAA-MM-DD):',d.data||iso(TODAY));if(!dt)return;const nd=Object.assign({},d,{status:'enviado',data:dt,enviadoEm:new Date().toISOString(),enviadoPor:me||null});DISP[selDisp]=nd;build();await db.doc('disparos/'+selDisp).set(nd);toast('Disparo marcado como enviado.');};
 if(!isP)$('#dRet').onclick=()=>{const t=prompt('Cole os e-mails de quem respondeu (separados por vírgula ou linha):');if(!t)return;const em=parseEmails(t);const ids=em.flatMap(e=>(byEmail[e]||[]).map(c=>c.id)).filter(i=>(d.destinatarios||[]).includes(i));applyOps([{op:'marcar_retorno',disparo:selDisp,emails:em}]).then(()=>toast(ids.length+' retornos marcados.'));};
}

// ---------- writes
function stamp(){return {updatedAt:new Date().toISOString(),updatedBy:me||null,updatedLogin:LOGIN?LOGIN.nome:null};}
async function writeReg(id,data){
 if(!db){toast('Sem conexão com a base. Nada foi gravado.');return;}
 const ref=db.doc('registros/'+id);const cur=REG[id]||{};const nd=Object.assign({},cur,data,stamp());
 REG[id]=nd;if(!quiet)build();await ref.set(nd);logCRM(id,data);
}
async function addHist(id,h){const cur=REG[id]||{};const hist=(cur.historico||[]).concat([Object.assign({por:me||null,porLogin:LOGIN?LOGIN.nome:null,em:new Date().toISOString()},h)]).slice(-200);await writeReg(id,{historico:hist});}
function parseEmails(t){return [...new Set((String(t).toLowerCase().match(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/g)||[]))];}
function copy(t,n){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast(nfmt(n)+' e-mails copiados.'),()=>{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('E-mails copiados.');}catch(e){toast('Não foi possível copiar.');}a.remove();});}

function selectBy(f){const L=C.filter(c=>{if(f.projeto&&!c.projetos.includes(f.projeto))return false;if(f.situacao&&c.situacao!==f.situacao)return false;if(f.lista&&c.lista!==f.lista)return false;if(f.tag&&!c.tags.includes(f.tag))return false;if(f.comEmail!==false&&(!c.email||c.invalido))return false;return true;});return L;}
function resolveTargets(o){let ids=[];if(o.ids)ids=ids.concat(o.ids.filter(i=>byId[i]));if(o.emails)for(const e of parseEmails(o.emails.join(' ')))ids=ids.concat((byEmail[e]||[]).map(c=>c.id));if(o.filtro)ids=ids.concat(selectBy(o.filtro).map(c=>c.id));return [...new Set(ids)];}
function unknownEmails(o){return o.emails?parseEmails(o.emails.join(' ')).filter(e=>!byEmail[e]):[];}

function matchExisting(o){const e=String(o.email||'').trim().toLowerCase();if(e&&byEmail[e]&&byId[byEmail[e][0].id])return byId[byEmail[e][0].id];const pk=phoneKey(o.telefone);if(pk&&byPhone[pk])return byPhone[pk][0];return null;}
function describe(o){
 switch(o.op){
  case 'atualizar_contato':{const c=byId[o.id];const bad=c&&o.campos&&o.campos.nome!==undefined&&!nomeOk(c.nome,o.campos.nome);return `Atualizar ${c?c.nome||c.email:o.id}: ${Object.entries(o.campos||{}).map(([k,v])=>k+' = '+(Array.isArray(v)?v.join(', '):v)).join('; ')}`+(bad?' (a troca de nome não será gravada: só correção de grafia)':'');}
  case 'novo_contato':{const m=matchExisting(o);const info=[o.nome,o.email,o.telefone,o.empresa,o.cargo].filter(Boolean).join(' · ');return m?`Completar a ficha de ${m.nome||m.email} (já existe): ${info}`:`Criar contato ${info}`+(o.projetos&&o.projetos.length?' em '+o.projetos.join(', '):'');}
  case 'registrar_disparo':{const n=resolveTargets(o).length,u=unknownEmails(o).length;return `${o.status==='programado'?'Programar':'Registrar'} disparo “${o.assunto}” em ${fmt(o.data||iso(TODAY))}, de ${o.de||'?'}, para ${n} contatos${u?' (+'+u+' e-mails novos serão criados)':''}`;}
  case 'marcar_retorno':{const n=resolveTargets(o).length;return `Marcar ${n} contatos como “respondeu”${o.disparo&&DISP[o.disparo]?' no disparo “'+DISP[o.disparo].assunto+'”':''}`;}
  case 'marcar_invalidos':return `Marcar ${resolveTargets(o).length} e-mails como inválidos (saem dos próximos disparos)`;
  case 'registrar_contato':{const n=resolveTargets(o).length;return `Registrar contato (${o.canal||'contato'}) com ${n} pessoa(s): ${o.assunto||''}`;}
  case 'excluir_contato':{const t=resolveTargets(o);const ok=t.filter(podeExcluir).length;return `Excluir da base: ${ok} contato(s)`+(t.length>ok?` (${t.length-ok} sem permissão: só dá para inativar)`:'');}
  case 'inativar_contato':return `Inativar ${resolveTargets(o).length} contato(s) (continuam na base com a situação Inativo)`+(o.motivo?': '+o.motivo:'');
 }return 'Operação desconhecida';}

async function applyOps(ops){
 if(!db){toast('Sem conexão com a base. Nada foi gravado.');return;}
 const today=iso(TODAY);let n=0;quiet=true;const negados=[];
 try{for(const o of ops){
  if(o.op==='atualizar_contato'&&byId[o.id]){const c0=byId[o.id];const f={};for(const k of ['nome','email','telefone','empresa','cargo','situacao','nota','projetos','tags'])if(o.campos&&o.campos[k]!==undefined)f[k]=o.campos[k];
   if(f.nome!==undefined&&!nomeOk(c0.nome,f.nome)){negados.push('nome de '+(c0.nome||c0.email)+' (troca de nome)');delete f.nome;}
   if(!isAdmin()){if(Array.isArray(f.projetos))f.projetos=[...new Set(c0.projetos.concat(f.projetos))];if(Array.isArray(f.tags))f.tags=[...new Set(c0.tags.concat(f.tags))];}
   if(Object.keys(f).length){await writeReg(o.id,f);n++;}}
  if(o.op==='inativar_contato'){for(const i of resolveTargets(o)){const cur=REG[i]||{};const hist=(cur.historico||[]).concat([{data:today,tipo:'Inativação',texto:o.motivo||'',por:me||null,porLogin:LOGIN?LOGIN.nome:null,em:new Date().toISOString()}]).slice(-200);await writeReg(i,{situacao:'Inativo',inativo:true,historico:hist});n++;}}
  if(o.op==='novo_contato'){const m=matchExisting(o);
   if(m){const f={};for(const k of ['nome','email','telefone','empresa','cargo'])if(o[k]&&!m[k])f[k]=String(o[k]).trim();if(o.projetos&&o.projetos.length)f.projetos=[...new Set(m.projetos.concat(o.projetos))];if(o.nota)f.nota=(m.nota?m.nota+'\n':'')+o.nota;await writeReg(m.id,f);n++;continue;}
   const id='nov-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);await writeReg(id,{novo:true,nome:o.nome||'',email:(o.email||'').trim().toLowerCase(),telefone:o.telefone||'',empresa:o.empresa||'',cargo:o.cargo||'',projetos:o.projetos||[],tags:o.tags||[],situacao:o.situacao||'Contato',nota:o.nota||'',origem:o.origem||'Cadastro manual',entrada:today,criadoLogin:LOGIN?LOGIN.id:null,criadoEm:new Date().toISOString()});
   if(o.email)byEmail[String(o.email).trim().toLowerCase()]=[{id,nome:o.nome||'',email:o.email,projetos:o.projetos||[]}];n++;}
  if(o.op==='registrar_disparo'){
   for(const e of unknownEmails(o)){const id='nov-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);await writeReg(id,{novo:true,nome:'',email:e,projetos:o.projeto?[o.projeto]:[],tags:[],situacao:'Contato',origem:'Disparo '+(o.assunto||''),entrada:today,criadoLogin:LOGIN?LOGIN.id:null,criadoEm:new Date().toISOString()});}
   const ids=resolveTargets(o);const id='d-'+Date.now().toString(36);
   const d={assunto:o.assunto||'(sem assunto)',data:o.data||today,hora:o.hora||'',status:o.status==='programado'?'programado':'enviado',de:o.de||'',canal:o.canal||'E-mail',projeto:o.projeto||'',destinatarios:ids,retornos:[],invalidos:0,obs:o.obs||'',html:o.html||'',criadoPor:me||null,criadoLogin:LOGIN?LOGIN.id:null,criadoEm:new Date().toISOString()};
   DISP[id]=d;await db.doc('disparos/'+id).set(d);n++;}
  if(o.op==='marcar_retorno'){const ids=resolveTargets(o);if(o.disparo&&DISP[o.disparo]){const d=Object.assign({},DISP[o.disparo]);d.retornos=[...new Set((d.retornos||[]).concat(ids.filter(i=>(d.destinatarios||[]).includes(i))))];DISP[o.disparo]=d;await db.doc('disparos/'+o.disparo).set(d);for(const i of ids)if(!(d.destinatarios||[]).includes(i))await writeReg(i,{respondeu:true});}else for(const i of ids)await writeReg(i,{respondeu:true});n+=ids.length;}
  if(o.op==='marcar_invalidos'){for(const i of resolveTargets(o)){await writeReg(i,{invalido:true});n++;}}
  if(o.op==='registrar_contato'){for(const i of resolveTargets(o)){await addHist(i,{data:o.data||today,tipo:o.canal||'Contato',texto:o.assunto||'',de:o.de||'',resp:!!o.respondeu});n++;}}
  if(o.op==='excluir_contato'){for(const i of resolveTargets(o)){if(!podeExcluir(i)){const c0=byId[i];negados.push((c0&&(c0.nome||c0.email))||i);continue;}await writeReg(i,{excluido:true,excluidoEm:new Date().toISOString(),excluidoLogin:LOGIN?LOGIN.nome:null});n++;}}
  if(ops.length>20&&ops.indexOf(o)%25===0)status('Gravando '+(ops.indexOf(o)+1)+' de '+ops.length+'…');
 }}finally{quiet=false;status('');}
 build();if(negados.length){const t='Sem permissão, não gravado: '+negados.slice(0,6).join(', ')+(negados.length>6?' e mais '+(negados.length-6):'')+'. Para excluir, use Inativar. Para trocar nome, fale com a Katelline.';toast(t);addMsg('ai',t);}return n;
}

// ---------- dialogs (simples)
function editDialog(c){contactForm(c);}

// ---------- cadastro e edição de contato (formulário com validação)
const RX_MAIL=/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i;
function mailOk(e){e=String(e||'').trim();return !e||RX_MAIL.test(e);}
function normTel(t){t=String(t||'').trim();if(!t)return {ok:true,v:''};
 if(/[^\d\s+().\-]/.test(t))return {ok:false,msg:'Telefone: use só números (pode ter +, espaço, parênteses e hífen).'};
 let d=t.replace(/\D/g,'');const intl=/^\s*(\+|00)/.test(t);if(/^\s*00/.test(t))d=d.slice(2);
 if(!intl&&(d.length===10||d.length===11))d='55'+d;
 if(d.length<11||d.length>15)return {ok:false,msg:'Telefone: informe o código do país, o DDD e o número. Exemplo: +55 11 98765-4321.'};
 if(d.startsWith('55')&&(d.length===12||d.length===13)){const n=d.slice(4);return {ok:true,v:'+55 ('+d.slice(2,4)+') '+n.slice(0,n.length-4)+'-'+n.slice(-4)};}
 return {ok:true,v:'+'+d};}
function faltando(c){const f=[];if(!c.email)f.push('e-mail');if(!c.telefone)f.push('telefone');if(!c.empresa)f.push('empresa');if(!(c.projetos||[]).length)f.push('projeto');return f;}
const PROJ_HINT='Projeto é a frente da KC à qual a pessoa está ligada, como uma etiqueta. Serve para filtrar listas e disparos. Uma pessoa pode estar em mais de um.';
function projChecks(sel){const L=[...new Set(projList().concat(sel||[]))].sort();
 return `<div class="fld"><label>Projetos <small style="font-weight:400;opacity:.75">(${PROJ_HINT})</small></label><div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin:4px 0 6px">${L.map(p=>`<label style="display:inline-flex;align-items:center;gap:5px;font-weight:400;margin:0;width:auto;white-space:nowrap"><input type="checkbox" data-pj value="${esc(p)}" ${(sel||[]).includes(p)?'checked':''}${!isAdmin()&&(sel||[]).includes(p)?' disabled':''}> ${esc(p)}</label>`).join('')}</div><input id="cfProjN" placeholder="Outro projeto (opcional). Exemplo: Treinamentos"></div>`;}
function contactForm(c){const novo=!c;c=c||{nome:'',email:'',telefone:'',empresa:'',cargo:'',projetos:['KC Assessoria']};
 const emps=[...new Set(C.map(x=>x.empresa).filter(Boolean))].sort().slice(0,800);
 modal(`<h3>${novo?'Novo contato':'Editar dados de '+esc(c.nome||c.email)}</h3>
 ${fld('cfNome','Nome completo *',c.nome,'text',isAdmin()||novo?'':'title="Só correção de grafia ou complemento"')}
 <div class="g2f">${fld('cfMail','E-mail',c.email,'email','placeholder="nome@empresa.com.br"')}${fld('cfTel','Telefone (com código do país e DDD)',c.telefone,'tel','placeholder="+55 11 98765-4321" inputmode="tel"')}</div>
 <div class="g2f">${fld('cfEmp','Empresa',c.empresa,'text','list="dlCfEmp"')}${fld('cfCargo','Cargo',c.cargo||'')}</div>
 <datalist id="dlCfEmp">${emps.map(e=>`<option value="${esc(e)}">`).join('')}</datalist>
 ${projChecks(c.projetos)}
 <p class="pt-s" style="margin:4px 0 0">Sem e-mail ou telefone, o contato é salvo e fica marcado como "dados incompletos".</p>`,
 async f=>{const g=s=>f.querySelector(s).value.trim();const nome=g('#cfNome').replace(/\s+/g,' ');const email=g('#cfMail').toLowerCase();
  if(!nome)return 'Informe o nome.';
  if(!novo&&!nomeOk(c.nome,nome))return 'Troca de nome não permitida. Você pode corrigir a grafia ou completar o nome. Para trocar, fale com a Katelline.';
  if(!mailOk(email))return 'E-mail inválido. Use o formato nome@empresa.com.br.';
  const t=normTel(g('#cfTel'));if(!t.ok)return t.msg;
  if(email&&byEmail[email]&&byEmail[email].some(x=>x.id!==c.id)){const o=byEmail[email][0];return 'Este e-mail já está na ficha de '+(o.nome||o.email)+'. Abra essa ficha para completar os dados.';}
  const pk=phoneKey(t.v);if(pk&&byPhone[pk]&&byPhone[pk].some(x=>x.id!==c.id)&&phoneKey(c.telefone)!==pk){const o=byPhone[pk][0];return 'Este telefone já está na ficha de '+(o.nome||o.email)+'.';}
  let pj=[...f.querySelectorAll('[data-pj]:checked')].map(x=>x.value);const pn=g('#cfProjN');if(pn)pn.split(',').map(x=>x.trim()).filter(Boolean).forEach(x=>{if(!pj.includes(x))pj.push(x);});
  if(!isAdmin()&&!novo)pj=[...new Set((c.projetos||[]).concat(pj))];
  const d={nome,email,telefone:t.v,empresa:g('#cfEmp'),cargo:g('#cfCargo'),projetos:pj};
  if(novo){if(!db)return 'Sem conexão com a base. Nada foi gravado.';const id='nov-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
   await writeReg(id,Object.assign(d,{novo:true,tags:[],situacao:'Contato',nota:'',origem:'Cadastro manual',entrada:iso(TODAY),criadoLogin:LOGIN?LOGIN.id:null,criadoEm:new Date().toISOString()}));
   selId=id;$('#q').value=nome;['#fSit','#fProj','#fUlt','#fResp','#fMail'].forEach(x=>{$(x).value='';});page=0;renderContatos();renderFicha(id);
   const fl=faltando(d);toast('Contato criado.'+(fl.length?' Falta: '+fl.join(', ')+'.':''));}
  else{await writeReg(c.id,d);toast('Dados atualizados.');}
 },false,{wide:true});}

// ---------- importar planilha (só acrescenta: não troca dados de quem já existe)
const ICOLS={nome:/^(nome|name|contato|nome completo|full name)$/i,email:/e-?mail/i,telefone:/tel|fone|celular|whats|phone/i,empresa:/empresa|company|organiza/i,cargo:/cargo|fun[cç][aã]o|title|position/i,projeto:/projeto/i};
async function importarContatos(file){let rows;try{rows=await readSheet(file);}catch(e){toast('Não consegui ler a planilha.');return;}
 rows=(rows||[]).filter(r=>r&&r.some(v=>String(v||'').trim()));if(rows.length<2){toast('A planilha está vazia.');return;}
 const H=rows[0].map(h=>String(h||'').trim());const col={};for(const k in ICOLS){let i=H.findIndex(h=>ICOLS[k].test(h));if(k==='nome'&&i<0)i=H.findIndex(h=>/nome|name/i.test(h)&&!/empresa|company/i.test(h));col[k]=i;}
 if(col.email<0&&col.nome<0&&col.telefone<0){toast('Não achei as colunas. A primeira linha precisa ter títulos como Nome, E-mail, Telefone, Empresa, Cargo, Projeto.');return;}
 const v=(r,k)=>col[k]>=0?String(r[col[k]]==null?'':r[col[k]]).trim():'';
 const ok=[],ruins=[],vistos=new Set();
 rows.slice(1).forEach((r,ix)=>{const ln=ix+2;const o={op:'novo_contato',nome:v(r,'nome').replace(/\s+/g,' '),email:v(r,'email').toLowerCase(),empresa:v(r,'empresa'),cargo:v(r,'cargo'),projetos:v(r,'projeto')?v(r,'projeto').split(/[,;]/).map(x=>x.trim()).filter(Boolean):[]};
  if(!o.nome&&!o.email&&!v(r,'telefone')){ruins.push('linha '+ln+': sem nome, e-mail ou telefone');return;}
  if(!mailOk(o.email)){ruins.push('linha '+ln+': e-mail inválido ('+o.email+')');return;}
  const t=normTel(v(r,'telefone'));if(!t.ok){ruins.push('linha '+ln+': telefone inválido ('+v(r,'telefone')+')');return;}o.telefone=t.v;
  const k=o.email||phoneKey(o.telefone)||norm(o.nome);if(vistos.has(k)){ruins.push('linha '+ln+': repetida na planilha');return;}vistos.add(k);ok.push(o);});
 const exist=ok.filter(o=>matchExisting(o)),novos=ok.length-exist.length;
 modal(`<h3>Importar contatos</h3><p class="pt-s">Arquivo: ${esc(file.name)}</p>
 <ul style="margin:8px 0 10px 18px;line-height:1.6"><li><b>${nfmt(novos)}</b> contatos novos serão cadastrados.</li><li><b>${nfmt(exist.length)}</b> já estão na base: só completo os campos vazios e acrescento o projeto, sem trocar nada do que já existe.</li><li><b>${nfmt(ruins.length)}</b> linhas com problema não entram${ruins.length?':':'.'}</li></ul>
 ${ruins.length?`<div style="max-height:130px;overflow:auto;font-size:12px;border:1px solid rgba(127,127,127,.3);border-radius:8px;padding:6px 8px;margin-bottom:10px">${ruins.slice(0,200).map(esc).join('<br>')}</div>`:''}
 ${fld('ipCtProj','Projeto para todos (opcional)','','text','list="dlCfProj" placeholder="Exemplo: KC Assessoria"')}<datalist id="dlCfProj">${projList().map(p=>`<option value="${esc(p)}">`).join('')}</datalist>
 <p class="pt-s">${PROJ_HINT}</p>`,
 async f=>{if(!ok.length)return 'Nenhuma linha válida para importar.';const pj=f.querySelector('#ipCtProj').value.trim();
  const ops=ok.map(o=>Object.assign({},o,{projetos:pj&&!o.projetos.includes(pj)?o.projetos.concat([pj]):o.projetos,origem:'Planilha '+file.name}));
  const n=await applyOps(ops);toast(nfmt(n)+' contatos importados ('+nfmt(novos)+' novos).');},false,{ok:'Importar',wide:true});}
function alertNome(a,b){toast('Troca de nome não permitida: "'+a+'" para "'+b+'". Você pode corrigir a grafia ou completar o nome. Para trocar, fale com a Katelline.');}
function contatoDialog(c){const a=prompt('Assunto do contato:');if(!a)return;const canal=prompt('Canal (E-mail, WhatsApp, Ligação, Reunião):','E-mail')||'Contato';const de=prompt('Por qual conta ou pessoa?','Gmail KC')||'';const dt=prompt('Data (AAAA-MM-DD):',iso(TODAY))||iso(TODAY);
 addHist(c.id,{data:dt,tipo:canal,texto:a,de}).then(()=>toast('Contato registrado.'));}


// ---------- Exportar
function exportFilter(i){const q=String(i.texto||'').toLowerCase();return C.filter(c=>(!q||(c.nome+' '+c.email+' '+c.empresa+' '+c.telefone).toLowerCase().includes(q))&&(!i.projeto||c.projetos.includes(String(i.projeto)))&&(!i.situacao||c.situacao===i.situacao)&&(!i.lista||c.lista===i.lista)&&(!i.tag||c.tags.includes(String(i.tag)))&&(i.semContatoHaDias==null||daysAgo(c.ult)>Number(i.semContatoHaDias))&&(i.respondeu==null||c.respondeu===!!i.respondeu)&&(!i.comEmail||(c.email&&!c.invalido))&&(!i.disparo||(DISP[i.disparo]&&(DISP[i.disparo].destinatarios||[]).includes(c.id))));}
function toCSV(L){const H=['Nome','E-mail','Telefone','Empresa','Cargo','Situação','Projetos','Assuntos (tags)','Lista','Último contato','Contato feito por','Disparos recebidos','Respondeu','E-mail inválido','Nota'];
 const q=v=>{v=String(v==null?'':v);if(/^[=+\-@]/.test(v))v="'"+v;return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
 const rows=L.map(c=>[c.nome,c.email,c.telefone,c.empresa,c.cargo,c.situacao,c.projetos.join(', '),c.tags.join(', '),c.lista,fmt(c.ult),c.ultDe,c.nDisp,c.respondeu?'sim':'não',c.invalido?'sim':'',c.nota]);
 return '﻿'+[H].concat(rows).map(r=>r.map(q).join(';')).join('\r\n');}
async function saveList(L,name){const fn=(String(name||'contatos').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 _-]+/g,'').trim().replace(/\s+/g,'-')||'contatos')+'-'+iso(TODAY)+'.csv';const data=toCSV(L);
 if(dl){try{const r=await dl.save({filename:fn,data:new Blob([data],{type:'text/csv;charset=utf-8'})});toast('Arquivo '+fn+' salvo.');return;}catch(e){if(e&&e.code==='declined'){toast('Download cancelado.');return;}if(e&&e.code==='rate_limited'){toast('Já existe um download aguardando confirmação.');return;}}}
 try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));a.download=fn;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);}catch(e){toast('Não foi possível baixar. Use "Copiar e-mails filtrados".');}}
let pendingExport=null;
// ---------- Caixa de comandos
const EXS=['Exporta uma planilha com todos os contatos da tag patrocinador KCEA','Cria um e-mail marketing convidando os clientes ativos da KC Assessoria para um café executivo no dia 10/12','Cadastra os contatos das fotos anexadas no projeto Vitalis, como prospect','Quantos clientes ativos temos e em quais projetos?','Registra que hoje mandei o e-mail "Convite Vitalis" para todos os contatos do projeto Vitalis, pela conta Gmail KC','Marca como inválidos estes e-mails: ','A Mariana Alves virou cliente ativa. Contrato de PMO.','Quem do projeto KC Assessoria não recebe nada há mais de 6 meses?','Adiciona estes contatos ao projeto Bold Sports: '];
const CONTAS=['Gmail ADM','Gmail KC','Gmail pessoal'];
let hist=[];let pending=[];let draft=null;let att=[];
function addMsg(cls,text){const m=document.createElement('div');m.className='msg '+cls;m.textContent=text;$('#msgs').appendChild(m);$('#msgs').scrollTop=1e9;return m;}
function summary(){const cnt={};C.forEach(c=>cnt[c.situacao]=(cnt[c.situacao]||0)+1);const pc={};C.forEach(c=>c.projetos.forEach(p=>pc[p]=(pc[p]||0)+1));return {hoje:iso(TODAY),contatos:C.length,comEmailValido:C.filter(c=>c.email&&!c.invalido).length,situacoes:cnt,projetos:pc,listas:[...new Set(C.map(c=>c.lista))],disparos:Object.entries(DISP).map(([id,d])=>({id,assunto:d.assunto,data:d.data,de:d.de,status:d.status||'enviado',enviados:(d.destinatarios||[]).length,retornos:(d.retornos||[]).length}))};}
const safeUrl=u=>/^https:\/\/[^\s"'<>]+$/i.test(String(u||''))?String(u):'';
function mailHtml(m){
 const logo=safeUrl(CFG.logoUrl);
 const head=logo?`<img src="${esc(logo)}" alt="KC Consultoria em Gestão" width="200" style="display:block;border:0;max-width:200px;height:auto">`
  :`<span style="font:bold 34px Georgia,serif;color:#C88D1E;vertical-align:middle">KC</span>&nbsp;<span style="font:bold 15px Arial,Helvetica,sans-serif;letter-spacing:2px;color:#ffffff;vertical-align:middle">CONSULTORIA <i style="font:italic 16px Georgia,serif;color:#C88D1E;letter-spacing:0">em</i> GESTÃO</span>`;
 const ps=(m.paragrafos||[]).map(p=>`<p style="margin:0 0 16px;font:15px/1.6 Arial,Helvetica,sans-serif;color:#33404F">${esc(p).replace(/\n/g,'<br>')}</p>`).join('');
 const link=safeUrl(m.cta_link);
 const cta=m.cta_texto&&link?`<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:#C88D1E;border-radius:6px"><a href="${esc(link)}" style="display:inline-block;padding:13px 26px;font:bold 14px Arial,Helvetica,sans-serif;color:#ffffff;text-decoration:none;letter-spacing:.5px">${esc(m.cta_texto)}</a></td></tr></table>`:'';
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(m.assunto)}</title></head><body style="margin:0;padding:0;background:#F6F3EE">`+
 `<div style="display:none;max-height:0;overflow:hidden">${esc(m.preheader||'')}</div>`+
 `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F3EE"><tr><td align="center" style="padding:24px 12px">`+
 `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden">`+
 `<tr><td style="background:#152B40;padding:22px 32px;border-bottom:4px solid #C88D1E">${head}</td></tr>`+
 `<tr><td style="padding:32px 32px 8px"><h1 style="margin:0 0 18px;font:bold 24px/1.25 Arial,Helvetica,sans-serif;color:#152B40;text-transform:uppercase;letter-spacing:.5px">${esc(m.titulo||m.assunto)}</h1>${ps}${cta}</td></tr>`+
 `<tr><td style="padding:0 32px 28px;font:14px/1.5 Arial,Helvetica,sans-serif;color:#33404F">${esc(m.assinatura||'Katelline Curvelo').replace(/\n/g,'<br>')}</td></tr>`+
 `<tr><td style="background:#F1ECE3;padding:16px 32px;font:12px/1.5 Arial,Helvetica,sans-serif;color:#7E8594">KC Consultoria em Gestão · consultoriakc.com<br>Se não quiser mais receber nossos e-mails, responda com "remover".</td></tr>`+
 `</table></td></tr></table></body></html>`;}
function copyHtml(h){try{const item=new ClipboardItem({'text/html':new Blob([h],{type:'text/html'}),'text/plain':new Blob([h.replace(/<[^>]+>/g,' ')],{type:'text/plain'})});navigator.clipboard.write([item]).then(()=>toast('E-mail copiado. Cole no corpo de um e-mail novo no Gmail.'),()=>copyHtmlFallback(h));}catch(e){copyHtmlFallback(h);}}
function copyHtmlFallback(h){const d=document.createElement('div');d.contentEditable='true';d.style.cssText='position:fixed;left:-9999px';d.innerHTML=h.replace(/^[\s\S]*<body[^>]*>/,'').replace(/<\/body>[\s\S]*$/,'');document.body.appendChild(d);const r=document.createRange();r.selectNodeContents(d);const sl=getSelection();sl.removeAllRanges();sl.addRange(r);try{document.execCommand('copy');toast('E-mail copiado. Cole no corpo de um e-mail novo no Gmail.');}catch(e){toast('Não foi possível copiar.');}sl.removeAllRanges();d.remove();}
function copyText(t,msg){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast(msg),()=>{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast(msg);}catch(e){toast('Não foi possível copiar.');}a.remove();});}
function lotes(em,box){const N=450;box.innerHTML='';if(!em.length){box.textContent='Nenhum e-mail válido neste público.';return;}
 const w=document.createElement('div');w.className='row';w.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:6px 0';
 for(let i=0;i<em.length;i+=N){const b=document.createElement('button');b.className='btn q';const k=i/N+1,part=em.slice(i,i+N);b.textContent='Lote '+k+' ('+part.length+')';b.onclick=()=>{copyText(part.join(', '),'Lote '+k+' copiado: '+part.length+' e-mails. Cole no Cco.');b.classList.add('f');};w.appendChild(b);}
 box.appendChild(w);const p=document.createElement('div');p.className='sub';p.textContent='Cada lote vai no Cco de um envio separado, para respeitar o limite do Gmail.';box.appendChild(p);}
function showMail(h){const m=document.createElement('div');m.className='modal';m.innerHTML='<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3>Prévia do e-mail</h3><button class="btn q">Fechar</button></div><iframe sandbox="" style="width:100%;height:70vh;border:1px solid var(--line);border-radius:8px;background:#fff"></iframe></div>';m.querySelector('iframe').srcdoc=h;m.onclick=e=>{if(e.target===m||e.target.tagName==='BUTTON')m.remove();};document.body.appendChild(m);}
function mailCard(out,m){
 const h=mailHtml(m);const tg=resolveTargets(Object.assign({},m.publico&&m.publico.emails?{emails:m.publico.emails}:{},m.publico&&(m.publico.projeto||m.publico.situacao||m.publico.lista||m.publico.tag)?{filtro:m.publico}:{}));
 const em=[...new Set(tg.map(i=>byId[i]).filter(c=>c&&c.email&&!c.invalido).map(c=>c.email.toLowerCase()))];
 const box=document.createElement('div');box.className='mail';
 box.innerHTML=`<b>Assunto:</b> ${esc(m.assunto)}<br><span class="muted">${esc(m.preheader||'')}</span><br><b>Público:</b> ${nfmt(em.length)} contatos com e-mail válido${m.publico&&m.publico.descricao?' ('+esc(m.publico.descricao)+')':''}<iframe sandbox=""></iframe>
 <div class="row"><button class="btn f" data-a="copy">Copiar e-mail formatado</button><button class="btn q" data-a="code">Copiar código HTML</button><button class="btn q" data-a="lotes">Lotes de Cco</button><button class="btn" data-a="prog">Registrar como programado</button></div><div class="lb"></div><div class="pf"></div>
 <div class="sub" style="margin-top:6px">${CFG.logoUrl?'':'O cabeçalho usa o nome da KC em texto.'+(isAdmin()?' Para usar a imagem do logo, informe um link público da imagem: ':'')}${isAdmin()?`<a href="#" data-a="logo">${CFG.logoUrl?'trocar link do logo':'informar link'}</a>`:''}</div>`;
 box.querySelector('iframe').srcdoc=h;out.appendChild(box);
 box.onclick=async e=>{const a=e.target.closest('[data-a]');if(!a)return;e.preventDefault();const act=a.dataset.a;
  if(act==='copy')copyHtml(h);
  if(act==='code')copyText(h,'Código HTML copiado.');
  if(act==='lotes')lotes(em,box.querySelector('.lb'));
  if(act==='logo'){if(!isAdmin()){toast('Só a Katelline altera as configurações.');return;}const u=prompt('Link público (https) da imagem do logo para os e-mails:',CFG.logoUrl||'');if(u===null)return;if(u&&!safeUrl(u)){toast('O link precisa começar com https://');return;}CFG=Object.assign({},CFG,{logoUrl:u});if(db)await db.doc('config/geral').set(Object.assign({},CFG,stamp()));box.remove();mailCard(out,m);}
  if(act==='prog'){const pf=box.querySelector('.pf');pf.innerHTML=`<div class="mini"><span>Data</span><input type="date" value="${iso(new Date(TODAY.getTime()+864e5))}"><span>Hora</span><input type="time" value="09:00"><span>Conta</span><select>${CONTAS.map(c=>`<option>${esc(c)}</option>`).join('')}</select><span>Projeto</span><input value="${esc(m.projeto||(m.publico&&m.publico.projeto)||'')}"></div><div class="row"><button class="btn f">Confirmar programação</button></div>`;
   const [dt,hr,ct,pj]=pf.querySelectorAll('input,select');pf.querySelector('button').onclick=async()=>{const n=await applyOps([{op:'registrar_disparo',status:'programado',assunto:m.assunto,data:dt.value||iso(TODAY),hora:hr.value,de:ct.value,canal:'E-mail (Cco)',projeto:pj.value,ids:tg,html:h}]);pf.innerHTML='<b>Disparo programado registrado.</b> Depois do envio, abra em Disparos e clique em Marcar como enviado.';};}
 };}
const TOOLS=[
 {name:'buscar_contatos',description:'Busca contatos na base. Retorna até 30 resultados (id, nome, email, telefone, empresa, situacao, projetos, ultimoContato, disparos, respondeu) e o total encontrado. Use antes de alterar um contato para obter o id.',
  inputSchema:{type:'object',properties:{texto:{type:'string',description:'trecho de nome, e-mail, empresa ou telefone'},projeto:{type:'string'},situacao:{type:'string',enum:SIT},lista:{type:'string'},tag:{type:'string'},semContatoHaDias:{type:'number'},respondeu:{type:'boolean'}}},
  execute(i){const q=String(i.texto||'').toLowerCase();const L=C.filter(c=>(!q||(c.nome+' '+c.email+' '+c.empresa+' '+c.telefone).toLowerCase().includes(q))&&(!i.projeto||c.projetos.includes(String(i.projeto)))&&(!i.situacao||c.situacao===i.situacao)&&(!i.lista||c.lista===i.lista)&&(!i.tag||c.tags.includes(String(i.tag)))&&(i.semContatoHaDias==null||daysAgo(c.ult)>Number(i.semContatoHaDias))&&(i.respondeu==null||c.respondeu===!!i.respondeu));
   return {total:L.length,resultados:L.slice(0,30).map(c=>({id:c.id,nome:c.nome,email:c.email,telefone:c.telefone,empresa:c.empresa,situacao:c.situacao,projetos:c.projetos,ultimoContato:c.ult,disparos:c.nDisp,respondeu:c.respondeu}))};}},
 {name:'propor_alteracoes',description:'Propõe alterações na base. NADA é gravado agora: a pessoa vê a lista e confirma. Chame UMA vez com todas as operações. Tipos de op: atualizar_contato {id, campos:{nome,email,telefone,empresa,cargo,situacao,nota,projetos[],tags[]}}; novo_contato {nome,email,telefone,empresa,cargo,projetos[],situacao,nota} (se já existir alguém com o mesmo e-mail ou telefone, a ficha é completada automaticamente); registrar_disparo {assunto,data AAAA-MM-DD,de (conta de origem),canal,projeto, e destinatários por filtro {projeto,situacao,lista,tag} e/ou emails[] e/ou ids[]}; marcar_retorno {disparo (id), emails[] ou ids[]}; marcar_invalidos {emails[]}; inativar_contato {ids[] ou emails[], motivo}; registrar_contato {ids[] ou emails[], data, canal, de, assunto, respondeu}; excluir_contato {ids[] ou emails[]}. Retorna o resumo do que será mostrado.',
  inputSchema:{type:'object',properties:{operacoes:{type:'array',items:{type:'object'}}},required:['operacoes']},
  execute(i){const ops=Array.isArray(i.operacoes)?i.operacoes:[];if(!ops.length)throw new Error('nenhuma operação');pending=pending.concat(ops);return {aguardandoConfirmacao:ops.map(describe)};}},
 {name:'exportar_lista',description:'Prepara uma planilha (CSV que abre no Excel) com os contatos que atendem aos filtros, para a pessoa baixar clicando no botão que aparece abaixo da resposta. Colunas: nome, e-mail, telefone, empresa, cargo, situação, projetos, tags, lista, último contato, quem contactou, disparos, respondeu, inválido, nota. Use para pedidos de exportar, baixar, extrair ou gerar planilha de uma lista.',
  inputSchema:{type:'object',properties:{texto:{type:'string'},projeto:{type:'string'},situacao:{type:'string',enum:SIT},lista:{type:'string'},tag:{type:'string'},semContatoHaDias:{type:'number'},respondeu:{type:'boolean'},comEmail:{type:'boolean',description:'só quem tem e-mail válido'},disparo:{type:'string',description:'id do disparo, para exportar os destinatários dele'},nomeArquivo:{type:'string',description:'nome curto, ex.: clientes-vitalis'}}},
  execute(i){const L=exportFilter(i);pendingExport={L,nome:i.nomeArquivo||'contatos'};return {contatosNaPlanilha:L.length};}},
 {name:'propor_email',description:'Cria ou refaz um e-mail marketing na identidade visual da KC Consultoria em Gestão. A página monta o HTML a partir destes campos e mostra a prévia; nada é enviado. Escreva em português, tom executivo, sem travessões, parágrafos curtos. Chame de novo com o texto ajustado quando a pessoa pedir mudanças.',
  inputSchema:{type:'object',properties:{assunto:{type:'string'},preheader:{type:'string',description:'texto curto que aparece ao lado do assunto na caixa de entrada'},titulo:{type:'string'},paragrafos:{type:'array',items:{type:'string'}},cta_texto:{type:'string',description:'texto do botão, se houver link'},cta_link:{type:'string',description:'link https do botão, somente se a pessoa informou'},assinatura:{type:'string'},projeto:{type:'string'},publico:{type:'object',description:'quem recebe: filtro {projeto,situacao,lista,tag} e/ou emails[], e descricao curta',properties:{projeto:{type:'string'},situacao:{type:'string',enum:SIT},lista:{type:'string'},tag:{type:'string'},emails:{type:'array',items:{type:'string'}},descricao:{type:'string'}}}},required:['assunto','paragrafos']},
  execute(i){draft=i;const p=i.publico||{};const n=resolveTargets(Object.assign({},p.emails?{emails:p.emails}:{},(p.projeto||p.situacao||p.lista||p.tag)?{filtro:p}:{})).length;return {ok:true,destinatariosEncontrados:n};}}
];
function confirmBox(out,ops,label){const box=document.createElement('div');box.className='ops';const shown=ops.slice(0,40);box.innerHTML='<b>'+(label||'Para confirmar:')+'</b><ul>'+shown.map(o=>'<li>'+esc(describe(o))+'</li>').join('')+(ops.length>40?'<li>… e mais '+(ops.length-40)+'</li>':'')+'</ul>';
 const ok=document.createElement('button');ok.className='btn f';ok.textContent='Confirmar';const no=document.createElement('button');no.className='btn q';no.textContent='Cancelar';no.style.marginLeft='6px';
 ok.onclick=async()=>{ok.disabled=no.disabled=true;ok.textContent='Gravando…';try{const n=await applyOps(ops);box.innerHTML='<b>Gravado.</b> '+nfmt(n)+' alteração(ões) aplicada(s).';hist.push({role:'assistant',content:'(alterações confirmadas e gravadas)'});}catch(e){box.innerHTML='<b>Não foi possível gravar.</b> '+esc(e&&e.message||'');}};
 no.onclick=()=>{box.innerHTML='<span class="muted">Cancelado. Nada foi gravado.</span>';hist.push({role:'assistant',content:'(alterações canceladas)'});};
 box.append(ok,no);out.appendChild(box);}
function renderAtt(){const a=$('#att');a.classList.toggle('hide',!att.length);a.innerHTML=att.map((f,i)=>`<span>${esc(f.name)} <button data-rm="${i}" aria-label="Remover">×</button></span>`).join('');}
const SYS=()=>'Você é o assistente do CRM da KC Consultoria em Gestão (Katelline Curvelo e equipe). Quem está usando agora: '+(LOGIN?LOGIN.nome+(isAdmin()?' (administradora)':' (equipe)'):'desconhecido')+'. Regras de permissão: '+(isAdmin()?'a administradora pode tudo.':'esta pessoa pode consultar, cadastrar, atualizar e inativar (op inativar_contato). Não pode excluir o que já existe: se pedir exclusão, proponha inativar_contato e explique. Nome só pode ser corrigido na grafia ou completado, nunca trocado por outro nome. Projetos e tags só podem ser acrescentados. Não pode mudar configurações do sistema.')+' Responda em português, de forma curta e direta, sem travessões. Use buscar_contatos para consultar. Para QUALQUER alteração na base, chame propor_alteracoes uma única vez; nunca diga que gravou: diga que aguarda confirmação no botão abaixo. Para exportar ou baixar uma lista, use exportar_lista e diga que o botão de download está abaixo. Tags existentes: '+[...new Set(C.flatMap(c=>c.tags))].slice(0,80).join(', ')+'. Para criar e-mail marketing, use propor_email (nunca escreva o HTML na resposta) e diga que a prévia está abaixo, com os botões para copiar e programar. Se um pedido for ambíguo (vários contatos com o mesmo nome), pergunte qual. Projetos existentes: '+projList().join(', ')+'. Resumo atual da base: '+JSON.stringify(summary());
async function send(text){
 const imgs=att.slice();if(!text.trim()&&!imgs.length)return;
 addMsg('me',(text||'')+(imgs.length?(text?'\n':'')+'['+imgs.length+' imagem(ns) anexada(s)]':''));$('#cmd').value='';att=[];renderAtt();
 if(!sample){addMsg('ai','A caixa de comandos não está disponível nesta visualização.');return;}
 pending=[];draft=null;pendingExport=null;const out=addMsg('ai','Analisando…');$('#btSend').disabled=true;
 try{
  if(imgs.length){
   const caps=await sample.limits().catch(()=>null);if(!caps||!caps.images){out.textContent='O envio de imagens não está disponível nesta visualização.';return;}
   const max=Math.max(1,caps.images.maxCount||1);const ok=imgs.filter(f=>caps.images.mediaTypes.includes(f.type)&&f.size<=caps.images.maxInputBytes);
   if(ok.length<imgs.length)addMsg('ai',(imgs.length-ok.length)+' arquivo(s) ignorado(s) por tipo ou tamanho não aceito.');
   let texts=[];
   for(let i=0;i<ok.length;i+=max){const part=ok.slice(i,i+max);out.textContent='Lendo imagens '+(i+1)+' a '+(i+part.length)+' de '+ok.length+'…';
    const prompt=SYS()+'\n\nAs imagens anexadas são de contatos (cartões de visita, prints de WhatsApp ou LinkedIn, assinaturas de e-mail ou listas). Extraia cada pessoa (nome, email, telefone, empresa, cargo) e chame propor_alteracoes UMA vez com uma operação novo_contato por pessoa. Não invente dados que não estejam legíveis. Aplique o contexto da pessoa usuária (projeto, situação, nota) a todos. Depois, responda com uma frase curta.\n\nPedido: '+(text||'Cadastre os contatos das imagens.');
    const r=await sample(prompt,{tools:TOOLS,images:part,cache:false});texts.push(r.text);}
   out.textContent=pending.length?('Encontrei '+pending.length+' contato(s) nas imagens. Confira abaixo antes de gravar.'):(texts.join('\n')||'Não encontrei contatos legíveis nas imagens.');
   hist.push({role:'user',content:(text||'')+' [imagens de contatos]'},{role:'assistant',content:out.textContent});
  }else{
   hist.push({role:'user',content:text});
   const msgs=[{role:'user',content:SYS()}].concat(hist.slice(-12));
   const r=await sample(msgs,{tools:TOOLS,cache:false,onText:({text})=>{out.textContent=text||'Analisando…';}});
   out.textContent=r.text;hist.push({role:'assistant',content:r.text+(draft?' [prévia do e-mail "'+draft.assunto+'" exibida; texto: '+JSON.stringify(draft).slice(0,3000)+']':'')});
  }
  if(draft){mailCard(out,draft);}
  if(pendingExport){const pe=pendingExport;pendingExport=null;const bx=document.createElement('div');bx.className='ops';const b=document.createElement('button');b.className='btn f';b.textContent='Baixar planilha ('+nfmt(pe.L.length)+' contatos)';b.disabled=!pe.L.length;b.onclick=()=>saveList(pe.L,pe.nome);bx.appendChild(b);out.appendChild(bx);}
  if(pending.length){confirmBox(out,pending);}
 }catch(e){out.textContent=e&&e.code==='not_granted'?'A caixa de comandos precisa da sua permissão para consultar o Claude.':e&&e.code==='rate_limited'?'Muitos pedidos seguidos. Tente de novo em instantes.':e&&e.code==='images_unavailable'?'O envio de imagens não está disponível nesta visualização.':'Não consegui concluir: '+(e&&e.message||'erro');}
 finally{$('#btSend').disabled=false;}
}
// ---------- Planilha
function loadXLSX(){if(window.XLSX)return Promise.resolve(window.XLSX);return new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>ok(window.XLSX);s.onerror=()=>ko(new Error('não foi possível carregar o leitor de Excel. Salve a planilha como CSV e tente de novo.'));document.head.appendChild(s);});}
function parseCSV(t){const sep=(t.split('\n')[0].match(/;/g)||[]).length>(t.split('\n')[0].match(/,/g)||[]).length?';':',';const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=ch;}else if(ch==='"')q=true;else if(ch===sep){row.push(f);f='';}else if(ch==='\n'){row.push(f.replace(/\r$/,''));rows.push(row);row=[];f='';}else f+=ch;}if(f||row.length){row.push(f);rows.push(row);}return rows;}
async function readSheet(file){const name=file.name.toLowerCase();if(name.endsWith('.csv')){let t=await file.text();t=t.replace(/^﻿/,'');return parseCSV(t);}
 const X=await loadXLSX();const wb=X.read(await file.arrayBuffer(),{type:'array'});return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});}
const COLS={nome:/^(nome( completo)?|name|full ?name|contato|primeiro nome|first ?name)$/i,sobrenome:/^(sobrenome|last ?name|surname)$/i,email:/e-?mail/i,telefone:/(telefone|celular|whats|fone|phone|mobile|tel\b)/i,empresa:/(empresa|company|organiza|institui)/i,cargo:/(cargo|fun[cç][aã]o|title|posi[cç][aã]o|job)/i};
async function importSheet(file){
 const out=addMsg('ai','Lendo a planilha '+file.name+'…');
 try{const rows=(await readSheet(file)).filter(r=>r&&r.some(x=>String(x).trim()));if(rows.length<2){out.textContent='A planilha está vazia ou sem linha de títulos.';return;}
  const hdr=rows[0].map(x=>String(x).trim());const map={};for(const [k,re] of Object.entries(COLS)){const i=hdr.findIndex((h,j)=>re.test(h)&&!Object.values(map).includes(j));if(i>=0)map[k]=i;}
  if(map.email==null&&map.telefone==null){out.textContent='Não encontrei coluna de e-mail nem de telefone. Títulos lidos: '+hdr.join(', ');return;}
  const seen=new Set();const recs=[];let semId=0,dup=0;
  for(const r of rows.slice(1)){const g=k=>map[k]!=null?String(r[map[k]]||'').trim():'';const email=(g('email').match(/[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}/i)||[''])[0].toLowerCase();const o={nome:[g('nome'),g('sobrenome')].filter(Boolean).join(' '),email,telefone:g('telefone'),empresa:g('empresa'),cargo:g('cargo')};
   if(!o.email&&!phoneKey(o.telefone)){semId++;continue;}const key=o.email||phoneKey(o.telefone);if(seen.has(key)){dup++;continue;}seen.add(key);recs.push(o);}
  const ex=recs.filter(o=>matchExisting(o)).length;
  out.textContent=`Planilha ${file.name}: ${nfmt(recs.length)} contatos lidos. ${nfmt(recs.length-ex)} novos e ${nfmt(ex)} que já existem (a ficha deles será completada, sem duplicar).`+(semId?` ${semId} linha(s) sem e-mail nem telefone foram ignoradas.`:'')+(dup?` ${dup} repetida(s) dentro da planilha.`:'')+'\nColunas reconhecidas: '+Object.entries(map).map(([k,i])=>k+' = "'+hdr[i]+'"').join(', ');
  const f=document.createElement('div');f.className='ops';f.innerHTML=`<div class="mini"><span>Projeto</span><input list="dlProj" placeholder="ex.: KC Assessoria"><span>Situação</span><select>${SIT.map(x=>`<option ${x==='Contato'?'selected':''}>${esc(x)}</option>`).join('')}</select><span>Nota</span><input placeholder="opcional, ex.: lista do evento ABBT 2026"></div><datalist id="dlProj">${projList().map(p=>`<option value="${esc(p)}">`).join('')}</datalist><div class="row" style="display:flex;gap:6px;margin-top:8px"><button class="btn f">Confirmar ${nfmt(recs.length)} contatos</button><button class="btn q">Cancelar</button></div>`;
  out.appendChild(f);const [pj,st,nt]=f.querySelectorAll('input,select');const [ok,no]=f.querySelectorAll('button');
  no.onclick=()=>{f.innerHTML='<span class="muted">Cancelado. Nada foi gravado.</span>';};
  ok.onclick=async()=>{ok.disabled=no.disabled=true;ok.textContent='Gravando…';const P=pj.value.trim();const ops=recs.map(o=>Object.assign({op:'novo_contato',projetos:P?[P]:[],situacao:st.value,nota:nt.value.trim(),origem:'Planilha '+file.name},o));
   try{const n=await applyOps(ops);f.innerHTML='<b>Gravado.</b> '+nfmt(n)+' contato(s) cadastrados ou completados.';}catch(e){f.innerHTML='<b>Não foi possível gravar.</b> '+esc(e&&e.message||'');}};
 }catch(e){out.textContent='Não consegui ler a planilha: '+(e&&e.message||'erro');}
}

// ---------- events
document.querySelectorAll('nav button[data-v]').forEach(b=>b.onclick=()=>{view=b.dataset.v;document.querySelectorAll('nav button[data-v]').forEach(x=>{x.classList.toggle('on',x===b);x.textContent=(x===b?'◆ ':'◇ ')+x.textContent.slice(2);});
 for(const s of ['painel','contatos','disparos','comandos'])$('#v-'+s).classList.toggle('hide',!(s===view||(s==='contatos'&&view==='clientes')));page=0;render();});
['#q','#fSit','#fProj','#fUlt','#fResp','#fMail'].forEach(s=>$(s).addEventListener('input',()=>{page=0;renderContatos();}));
$('#fProjP').onchange=()=>{pfPage=0;renderPainel();};
document.addEventListener('click',e=>{
 const pe=e.target.closest('[data-pfsit],[data-pfproj],[data-pfmes],[data-pfdel],[data-pp]');
 if(pe&&view==='painel'){if(pe.dataset.pfsit!=null)pfSet('sit',pe.dataset.pfsit);else if(pe.dataset.pfproj!=null)pfSet('proj',pe.dataset.pfproj);else if(pe.dataset.pfmes!=null)pfSet('mes',pe.dataset.pfmes);else if(pe.dataset.pp){pfPage+=+pe.dataset.pp;renderPainel();}else{const k=pe.dataset.pfdel;if(k==='all'){PF={sit:'',proj:'',mes:'',kpi:''};$('#fProjP').value='';}else{PF[k]='';if(k==='proj')$('#fProjP').value='';}pfPage=0;renderPainel();}return;}
 const kp=e.target.closest('#v-painel .kpi[data-kpi]');if(kp&&!e.target.closest('.hi')&&view==='painel'){pfSet('kpi',kp.dataset.kpi);return;}
 if(view==='painel'){const tp=e.target.closest('#pfList tr[data-id]');if(tp){selId=tp.dataset.id;document.querySelector('nav button[data-v=contatos]').click();renderFicha(selId);return;}}
 const p=e.target.closest('[data-p]');if(p){page+=+p.dataset.p;renderContatos();return;}
 const tr=e.target.closest('tr[data-id]');if(tr){selId=tr.dataset.id;if(view==='disparos'){view='contatos';document.querySelector('nav button[data-v=contatos]').click();}renderContatos();renderFicha(selId);return;}
 const td=e.target.closest('tr[data-d]');if(td){selDisp=td.dataset.d;if(view!=='disparos')document.querySelector('nav button[data-v=disparos]').click();else renderDisparos();}});
$('#btExp').onclick=()=>{const L=filtered();if(!L.length){toast('Nenhum contato com esses filtros.');return;}const nm=[view==='clientes'?'clientes-ativos':'contatos',$('#fProj').value,$('#fSit').value].filter(Boolean).join(' ');saveList(L,nm);};
$('#btCopy').onclick=()=>{const L=filtered().filter(c=>c.email&&!c.invalido);copy(L.map(c=>c.email).join(', '),L.length);};
$('#btNovo').onclick=()=>contactForm(null);
$('#btImp').onclick=()=>$('#fImp').click();
$('#fImp').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importarContatos(f);};
$('#btNovoDisp').onclick=()=>{const assunto=prompt('Assunto do disparo:');if(!assunto)return;const data=prompt('Data (AAAA-MM-DD):',iso(TODAY))||iso(TODAY);const de=prompt('Conta de origem:','Gmail ADM')||'';const canal=prompt('Canal:','E-mail')||'E-mail';
 const alvo=prompt('Cole os e-mails dos destinatários, ou escreva o nome de um projeto ('+projList().join(', ')+'):');if(!alvo)return;
 const op={op:'registrar_disparo',assunto,data,de,canal};if(parseEmails(alvo).length)op.emails=[alvo];else{op.filtro={projeto:alvo.trim()};op.projeto=alvo.trim();}
 if(confirm(describe(op)+'?'))applyOps([op]).then(()=>toast('Disparo registrado.'));};
$('#btSend').onclick=()=>send($('#cmd').value);
$('#btFoto').onclick=()=>$('#inFoto').click();$('#btPlan').onclick=()=>$('#inPlan').click();
$('#inFoto').onchange=e=>{att=att.concat([...e.target.files]);e.target.value='';renderAtt();$('#cmd').focus();};
$('#inPlan').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f){addMsg('me','[planilha] '+f.name);importSheet(f);}};
$('#att').onclick=e=>{const b=e.target.closest('[data-rm]');if(b){att.splice(+b.dataset.rm,1);renderAtt();}};
// ajuda (tooltips)
(function(){const tip=$('#tip');let cur=null;
 function show(b){cur=b;tip.textContent=b.dataset.h;tip.classList.remove('hide');const r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;let x=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8),y=r.bottom+8;if(y+h>innerHeight-8)y=r.top-h-8;tip.style.left=x+'px';tip.style.top=Math.max(8,y)+'px';}
 function hide(){cur=null;tip.classList.add('hide');}
 document.addEventListener('mouseover',e=>{const b=e.target.closest('.hi');if(b)show(b);else if(cur&&!e.target.closest('#tip'))hide();});
 document.addEventListener('focusin',e=>{const b=e.target.closest('.hi');if(b)show(b);});
 document.addEventListener('focusout',e=>{if(e.target.closest('.hi'))hide();});
 document.addEventListener('click',e=>{const b=e.target.closest('.hi');if(b){e.preventDefault();e.stopPropagation();cur===b?hide():show(b);}else if(cur)hide();},true);
 addEventListener('scroll',hide,true);document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});})();
$('#cmd').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send($('#cmd').value);}});
$('#exs').innerHTML=EXS.map((x,i)=>`<button data-x="${i}">${esc(x)}</button>`).join('');


// ---------- Assistente flutuante (lupa)
function openDrw(focusCmd){$('#drw').classList.remove('hide');setTimeout(()=>(focusCmd?$('#cmd'):$('#qs')).focus(),30);}
$('#fab').onclick=()=>{$('#drw').classList.contains('hide')?openDrw():$('#drw').classList.add('hide');};
$('#drwX').onclick=()=>$('#drw').classList.add('hide');
$('#btOpenAst').onclick=()=>openDrw(true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#drw').classList.contains('hide'))$('#drw').classList.add('hide');});
$('#qs').addEventListener('input',()=>{const q=norm($('#qs').value);const R=$('#qsr');if(q.length<2){R.innerHTML='';return;}const dq=q.replace(/\D/g,'');
 const L=C.filter(c=>norm(c.nome+' '+c.email+' '+c.empresa).includes(q)||(dq.length>=4&&String(c.telefone||'').replace(/\D/g,'').includes(dq))).slice(0,10);
 R.innerHTML=L.length?L.map(c=>`<button type="button" data-qs="${esc(c.id)}"><b>${esc(c.nome||c.email||'(sem nome)')}</b> <small>${esc(c.situacao)}</small><br><small>${esc([c.empresa,c.email,c.telefone].filter(Boolean).join(' · '))}</small></button>`).join(''):'<div class="perm" style="padding:6px">Nada encontrado. Pergunte ao assistente abaixo.</div>';});
$('#qsr').onclick=e=>{const b=e.target.closest('[data-qs]');if(!b)return;selId=b.dataset.qs;document.querySelector('nav button[data-v=contatos]').click();renderFicha(selId);$('#drw').classList.add('hide');};
$('#exs').onclick=e=>{const b=e.target.closest('[data-x]');if(b){$('#cmd').value=EXS[+b.dataset.x];openDrw(true);}};
let dict=null,dictOn=false,dictBase='',dictTa='#cmd',dictBt='#btMic';
function micState(on){dictOn=on;const b=$(dictBt);b.classList.toggle('on',on);b.setAttribute('aria-label',on?'Parar de ouvir':'Falar o comando');if(dictBt==='#peMic')b.textContent=on?'Parar':'Ditar';}
function micToggle(ta,bt){if(!dict)return;if(dictOn){dict.stop().catch(()=>{});return;}dictTa=ta;dictBt=bt;dictBase=$(ta).value?$(ta).value.replace(/\s*$/,' '):'';dict.start().then(()=>micState(true)).catch(e=>{micState(false);if(e&&e.code==='not_granted'){$(bt).classList.add('hide');toast('Microfone não autorizado. Continue digitando.');}else toast('Não foi possível ouvir agora.');});}
$('#btMic').onclick=()=>micToggle('#cmd','#btMic');

// ---------- load
async function resolveNames(){if(!user)return;const ids=new Set();Object.values(REG).forEach(r=>{if(r.updatedBy)ids.add(r.updatedBy);(r.historico||[]).forEach(h=>h.por&&ids.add(h.por));});Object.values(DISP).forEach(d=>d.criadoPor&&ids.add(d.criadoPor));
 const L=[...ids].filter(i=>!names[i]);if(!L.length)return;try{const ps=await user.profiles(L);for(const i of L)names[i]=(ps[i]&&ps[i].name)||'equipe';}catch(e){}}
async function init(){
 try{BASE=await window.__kcContatos();}catch(e){status('Não foi possível carregar a base de contatos.');}
 build();
 const cl=window.claude;if(!cl||!cl.use){$('#who').textContent='Modo leitura';status('Modo leitura: alterações não ficam salvas nesta visualização.');return;}
 const [d,u,s,w,dc]=await Promise.all([cl.use('db'),cl.use('user'),cl.use('sample'),cl.use('downloads'),cl.use('dictation').catch(()=>null)]);db=d;user=u;sample=s;dl=w;dict=dc;
 if(dict){$('#btMic').classList.remove('hide');$('#peMic').classList.remove('hide');dict.onPartial(({text})=>{$(dictTa).value=dictBase+text;});dict.onFinal(({text})=>{dictBase+=text+' ';$(dictTa).value=dictBase;});dict.onState(({state})=>micState(state==='listening'));}
 if(!sample){$('#noAI').classList.remove('hide');$('#btFoto').classList.add('hide');}
 else{sample.limits().then(c=>{if(!c||!c.images)$('#btFoto').classList.add('hide');}).catch(()=>$('#btFoto').classList.add('hide'));}
 if(user){try{me=await user.id();const v=await user.me();$('#who').textContent=(v&&v.name?v.name:'Conectado')+' · '+nfmt(BASE.length)+' contatos na base';}catch(e){}}
 if(!db){$('#who').textContent='Modo leitura';status('Modo leitura: entre na sua conta Claude para salvar alterações.');return;}
 if(user){try{const w=await user.can('data.write');if(w===false){status('Você tem acesso só de leitura. Para alterar a base, peça à Katelline acesso de edição.');}}catch(e){}}
 db.doc('config/geral').onSnapshot(x=>{CFG=(x&&x.exists&&x.data())||{};},()=>{});
 let got=0;const timer=setTimeout(()=>{if(got<2)status('A base de alterações ainda não respondeu. Os dados exibidos podem estar desatualizados.');},10000);
 const done=()=>{got++;if(got>=2){clearTimeout(timer);status('');}};
 db.collection('registros').onSnapshot(snap=>{const n={};snap.docs.forEach(x=>n[x.id]=x.data());REG=n;if(!snap.metadata||!snap.metadata.fromCache)done();resolveNames().then(build);},e=>{status('Erro ao ler alterações: '+(e&&e.message||''));});
 db.collection('disparos').onSnapshot(snap=>{const n={};snap.docs.forEach(x=>n[x.id]=x.data());DISP=n;if(!snap.metadata||!snap.metadata.fromCache)done();resolveNames().then(build);},e=>{status('Erro ao ler disparos: '+(e&&e.message||''));});
}
init();

// ---------- ocultar valores (olhinho): esconde valores em dinheiro, percentuais, contagens e nomes de clientes
(function(){let on=false;try{on=localStorage.getItem('kcOculto')==='1';}catch(e){}
 const st=document.createElement('style');st.textContent='body.kc-oculto .kc-sens{filter:blur(7px);-webkit-user-select:none;user-select:none}body.kc-oculto text.kc-sens,body.kc-oculto tspan.kc-sens{opacity:0}.kc-eye{position:fixed;top:12px;right:16px;z-index:9000;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(20,35,60,.75);border:1px solid rgba(201,154,46,.55);color:#e7b84a;cursor:pointer;padding:0;box-shadow:0 2px 8px rgba(0,0,0,.25)}.kc-eye svg{width:19px;height:19px}.kc-eye:hover{background:rgba(20,35,60,.95)}.kc-eye::after{content:attr(data-tip);position:absolute;right:44px;top:50%;transform:translateY(-50%);white-space:nowrap;background:#14233c;color:#fff;font:500 12px/1.2 inherit;font-family:inherit;padding:6px 9px;border-radius:6px;opacity:0;pointer-events:none;transition:opacity .15s}.kc-eye:hover::after,.kc-eye:focus-visible::after{opacity:1}';document.head.appendChild(st);
 const EYE_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.9 9.9 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
 const MONEY=/-?R\$\s?-?[\d.,]+(?:\s?(?:mil|mi|bi|k))?|[-+]?\d+(?:[.,]\d+)?\s?%/g;
 const NAMECOL=/cliente|empresa|contato|nome|descri[cç][aã]o|observa|t[ií]tulo|contratante|contratada|tomador|parte|destinat|respons[aá]vel pelo cliente/i;
 const NUMCOL=/valor|receita|despesa|total|saldo|resultado|lucro|custo|pre[cç]o|enviados|retornos|inv[aá]lidos|disparos|qtd|quantidade|n[ºo°]\.?\s|parcela|imposto|margem/i;
 const KPI='.fk b,.fk span,.fk em,.kpi .v,.kp4 b,.fhb-v,.fin-nt b,td.n';
 function mark(el){if(el&&el.classList&&!el.closest('.kc-eye,.pwm,input,textarea,select,button.kc-eye'))el.classList.add('kc-sens');}
 function scan(){const root=document.body;
  root.querySelectorAll(KPI).forEach(mark);
  root.querySelectorAll('svg text').forEach(t=>{if(/\d/.test(t.textContent))mark(t);});
  root.querySelectorAll('table').forEach(tb=>{const hs=[...tb.querySelectorAll('tr:first-child th, thead th')];if(!hs.length)return;
   hs.forEach((h,i)=>{const tx=h.textContent.trim();if((NAMECOL.test(tx)&&!/data|[úu]ltimo|situa|status/i.test(tx))||NUMCOL.test(tx)){tb.querySelectorAll('tr').forEach(r=>{const c=r.children[i];if(c&&c.tagName==='TD')mark(c);});}});});
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;if(!p||p.closest('script,style,.kc-sens,.kc-eye,textarea,input,select,svg'))return NodeFilter.FILTER_REJECT;MONEY.lastIndex=0;return MONEY.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
  const L=[];while(w.nextNode())L.push(w.currentNode);
  L.forEach(n=>{const p=n.parentElement;const t=n.nodeValue;MONEY.lastIndex=0;const m=t.match(MONEY)||[];if(m.join('').length>=t.trim().length*0.6&&p.children.length===0){mark(p);return;}
   const fr=document.createDocumentFragment();let last=0;t.replace(MONEY,(x,off)=>{fr.appendChild(document.createTextNode(t.slice(last,off)));const sp=document.createElement('span');sp.className='kc-sens';sp.textContent=x;fr.appendChild(sp);last=off+x.length;return x;});fr.appendChild(document.createTextNode(t.slice(last)));p.replaceChild(fr,n);});}
 let tm=null,busy=false;const mo=new MutationObserver(()=>{if(!on||busy)return;clearTimeout(tm);tm=setTimeout(()=>{busy=true;try{scan();}finally{mo.takeRecords();busy=false;}},120);});
 function botoes(){let b=document.querySelector('.kc-eye');if(!b){b=document.createElement('button');b.type='button';b.className='kc-eye';document.body.appendChild(b);b.onclick=()=>set(!on);}const tx=on?'Mostrar valores':'Ocultar valores';b.innerHTML=on?EYE_OFF:EYEI;b.setAttribute('data-tip',tx);b.setAttribute('aria-label',tx);b.setAttribute('aria-pressed',on);}
 function set(v){on=v;try{localStorage.setItem('kcOculto',v?'1':'0');}catch(e){}document.body.classList.toggle('kc-oculto',on);if(on){busy=true;try{scan();}finally{mo.takeRecords();busy=false;}}botoes();}
 mo.observe(document.body,{childList:true,subtree:true,characterData:true});set(on);
})();
})();
