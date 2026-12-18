{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const CAMPOS = [['inssN','INSS novo'],['inssE','INSS entrante'],['port','INSS Port + Refin'],['refin','INSS Refin'],['clt','CLT'],['siape','SIAPE'],['exer','Exército'],['outros','Outros']];
const total = r => CAMPOS.reduce((t, [k]) => t + (r[k] || 0), 0);
const CATS = [
  {id:'mes',   nome:'Venda Total do Mês',         f:total, anual:false},
  {id:'inss',  nome:'Venda Mês INSS (Novo)',      f:r => r.inssN, anual:false},
  {id:'entr',  nome:'Venda Mês INSS (Entrante)',  f:r => r.inssE, anual:false},
  {id:'port',  nome:'Venda Mês INSS (Port + Refin)', f:r => r.port, anual:false},
  {id:'refin', nome:'Venda Mês INSS (Refin)',     f:r => r.refin, anual:false},
  {id:'clt',   nome:'Venda Mês CLT',              f:r => r.clt, anual:false},
  {id:'siape', nome:'Venda Mês SIAPE',            f:r => r.siape, anual:false},
  {id:'exer',  nome:'Venda Mês Exército',         f:r => r.exer, anual:false},
  {id:'anual', nome:'Total Vendas Anual',         f:total, anual:true}
];
CATS.forEach(c => c.curto = c.nome);
const BRL = v => v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const curto = v => v >= 1e6 ? 'R$ ' + (v/1e6).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' mi' : v >= 1e3 ? 'R$ ' + Math.round(v/1e3).toLocaleString('pt-BR') + ' mil' : BRL(v);
const chave = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'sem-nome';
let registro = {};
let equipe = null; /* Map chave -> {nome, papel:'gc'|'reg'|'sup', cargo} */
const PAPEL = {gc:'Gerente comercial', reg:'Gerente regional', sup:'Superintendente'};
const naEquipe = (n, papel) => !equipe || (equipe.get(chave(n)) || {}).papel === papel;
const papelDe = c => { c = normT(c); return c.includes('superintend') ? 'sup' : (c.includes('gestor') || c.includes('regional')) ? 'reg' : (c.includes('consultor') || c.includes('comercial')) ? 'gc' : null; };
const fotoUrl = n => { const r = registro[chave(n)]; if (r && typeof r.url === 'string' && /^dados\/fotos\/[a-z0-9-]+\.jpg$/.test(r.url)) return r.url; return r && /^[\w.-]+$/.test(r.foto || '') ? '/_blob/' + r.foto : ''; };
const rosto = (n, txt) => { const u = n && fotoUrl(n); return u ? `<img src="${esc(u)}" alt="" loading="lazy">` : esc(txt ?? ini(n || '?')); };
const ini = n => n.split(/\s+/).filter(Boolean).map(p => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();

/* ---------- dados de exemplo (fictícios) ---------- */
function exemplo(){
  const sup = ['Roberto Almeida','Luciana Torres','Fábio Carvalho'];
  const reg = [['Renato Farias',0],['Cláudia Viana',0],['Paulo Henrique Sá',1],['Márcia Lopes',1],['Sérgio Batista',2],['Vanessa Cunha',2]];
  const gc = ['Ana Ribeiro','Bruno Tavares','Carla Mendes','Eduardo Lima','Fernanda Rocha','Gustavo Pires','Helena Costa','Igor Nunes','Juliana Prado','Kleber Antunes','Larissa Moura','Marcelo Dias','Natália Freitas','Otávio Barros','Patrícia Gomes','Rafael Souza','Simone Araújo','Thiago Melo'];
  let s = 2026; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const perfil = gc.map(() => ({b: .85 + rnd() * .5, i: rnd(), c: rnd(), p: rnd()}));
  const out = [];
  for (let m = 1; m <= 11; m++) gc.forEach((g, k) => {
    const [rn, si] = reg[Math.floor(k / 3)], pf = perfil[k], f = pf.b * (.6 + rnd() * .8) * 1e6;
    out.push({mes:`2026-${String(m).padStart(2,'0')}`, gc:g, reg:rn, sup:sup[si],
      inssN: Math.round(f * (.35 + pf.i * .4)), inssE: Math.round(f * (.1 + pf.i * .25)),
      port: Math.round(f * (.05 + rnd() * .4)), refin: Math.round(f * (.03 + rnd() * .3)),
      clt: Math.round(f * (.05 + pf.c * .7)), siape: Math.round(f * (.03 + pf.p * .7)), exer: Math.round(f * (rnd() < .4 ? rnd() * .5 : 0)), outros: Math.round(f * .1 * rnd())});
  });
  return out;
}

let dados = exemplo(), origem = 'Dados de exemplo, com nomes e valores fictícios', db = null, dono = false;
const fmtData = iso => { try { return new Date(iso).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}); } catch(e) { return ''; } };
function limpa(l){ return (Array.isArray(l) ? l : []).filter(r => r && typeof r.mes === 'string' && /^\d{4}-\d{2}$/.test(r.mes) && r.gc).map(r => ({mes:r.mes, gc:String(r.gc), reg:String(r.reg || '—'), sup:String(r.sup || '—'), ...Object.fromEntries(CAMPOS.map(([k]) => [k, +r[k] || 0]))})); }
function aplicaDocs(docs){
  const meses = docs.filter(d => d.exists).map(d => d.data());
  if (!meses.length) { dados = exemplo(); origem = 'Dados de exemplo, com nomes e valores fictícios. O ranking real aparece assim que a primeira planilha for carregada'; }
  else {
    dados = meses.flatMap(m => limpa(m.linhas));
    const ult = meses.map(m => String(m.atualizadoEm || '')).sort().pop();
    origem = 'Atualizado em ' + fmtData(ult);
  }
  periodos(); tudo(); listaFotos();
}
/* site hospedado (Netlify): lê dados/indice.json e os arquivos de cada mês */
const COLS = ['gc','reg','sup','inssN','inssE','port','refin','clt','siape','exer','outros'];
const deLinha = (a, mes) => { const o = {mes}; COLS.forEach((k, i) => o[k] = a[i] ?? 0); return o; };
async function carregaSite(){
  try {
    const v = '?v=' + Date.now(), get = async u => { const r = await fetch(u + v, {cache:'no-store'}); if (!r.ok) throw new Error(u); return r.json(); };
    const ind = await get('dados/indice.json');
    const meses = await Promise.all((ind.meses || []).map(m => get('dados/' + m + '.json')));
    const acs = await Promise.all((ind.acumulados || []).map(a => get('dados/acumulado-' + a + '.json')));
    const eq = await get('dados/equipe.json');
    try { const fi = await get('dados/fotos/indice.json'); registro = {}; (fi.fotos || []).forEach(k => { if (/^[a-z0-9-]+$/.test(k)) registro[k] = {nome:k, foto:'', url:'dados/fotos/' + k + '.jpg'}; }); } catch(e) {}
    const acumulado = {}; acs.forEach(a => acumulado[a.ano] = {ate:a.ate, linhas:a.linhas.map(l => deLinha(l, a.ate))});
    return {atualizadoEm:ind.atualizadoEm, meses:meses.flatMap(m => m.linhas.map(l => deLinha(l, m.mes))), acumulado, equipe:eq.pessoas};
  } catch(e) { return null; }
}
async function conectar(){
  const c = window.claude;
  const [d, u, as] = c && c.use ? await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null), c.use('assets').catch(() => null)]) : [null, null, null];
  try { dono = (await u?.isOwner()) ?? false; } catch(e) {}
  $('#painel').hidden = !dono && !!d;
  if (!d) {
    const fx = await carregaSite();
    if (fx) {
      $('#painel').hidden = true; $('#fotos-painel').hidden = true;
      dados = limpa(fx.meses);
      acumulado = {}; Object.entries(fx.acumulado).forEach(([ano, v]) => { acumulado[ano] = {ate:v.ate, linhas:limpa(v.linhas.map(l => ({...l, mes:v.ate})))}; });
      equipe = new Map(); fx.equipe.forEach(x => equipe.set(chave(x.nome), {nome:x.nome, papel:x.papel, cargo:x.cargo}));
      origem = 'Atualizado em ' + fmtData(fx.atualizadoEm);
      periodos(); tudo(); return;
    }
  }
  if (!d) { try { const j = JSON.parse(localStorage.getItem('facta-ranking-dados') || 'null'); if (j && j.linhas && j.linhas.length) { dados = limpa(j.linhas); origem = 'Dados importados neste navegador em ' + j.quando; periodos(); tudo(); } } catch(e) {} return; }
  db = d;
  $('#exemplo').textContent = 'Remover o mês selecionado';
  $('#painel-nota').textContent = 'Somente você pode alimentar o ranking. Cada mês carregado substitui o mesmo mês já publicado, e todos que abrirem o link veem os números na hora.';
  const timer = setTimeout(() => { $('#status').textContent = 'Não foi possível buscar os dados agora. Mostrando a última versão disponível.'; }, 10000);
  db.collection('acumulado').onSnapshot(snap => {
    acumulado = {}; snap.docs.forEach(x => { if (!x.exists) return; const v = x.data(); if (typeof v.ate === 'string' && /^\d{4}-\d{2}$/.test(v.ate)) acumulado[x.id] = {ate:v.ate, linhas:limpa((v.linhas || []).map(l => ({...l, mes:v.ate})))}; });
    tudo();
  }, () => {});
  db.collection('meses').onSnapshot(snap => { if (!snap.metadata.fromCache) { clearTimeout(timer); $('#status').textContent = ''; } aplicaDocs(snap.docs); },
    e => { clearTimeout(timer); $('#status').textContent = 'Os dados compartilhados não estão disponíveis nesta visualização.'; });
  db.doc('config/equipe').onSnapshot(d => {
    const v = d.exists ? d.data() : null, l = v && Array.isArray(v.pessoas) ? v.pessoas : [];
    equipe = null;
    if (l.length) { equipe = new Map(); l.forEach(x => { const p = ['gc','reg','sup'].includes(x.papel) ? x.papel : null; if (p && x.nome) equipe.set(chave(x.nome), {nome:String(x.nome).replace(/\s+/g, ' ').trim(), papel:p, cargo:String(x.cargo || '')}); }); }
    $('#eq-info').textContent = equipe ? equipeResumo() + (v.atualizadoEm ? ' Atualizada em ' + fmtData(v.atualizadoEm) + '.' : '') : 'Nenhuma equipe cadastrada: todos os nomes da planilha participam.';
    tudo(); listaFotos();
  }, () => {});
  db.collection('pessoas').onSnapshot(snap => {
    registro = {}; snap.docs.forEach(x => { if (x.exists) { const v = x.data(); registro[x.id] = {nome:String(v.nome || ''), foto:String(v.foto || '')}; } });
    tudo(); listaFotos();
  }, () => {});
  if (dono && as) { assets = as; $('#fotos-painel').hidden = false; listaFotos(); }
}
let assets = null;
function pessoas(){
  if (equipe) {
    const ord = {sup:0, reg:1, gc:2};
    return [...equipe.values()].sort((a, b) => ord[a.papel] - ord[b.papel] || a.nome.localeCompare(b.nome)).map(e => ({nome:e.nome, papeis:new Set([PAPEL[e.papel] + ' · ' + e.cargo])}));
  }
  const m = new Map(), add = (n, p) => { if (!n || n === '—') return; const k = chave(n); const o = m.get(k) || {nome:n, papeis:new Set()}; o.papeis.add(p); m.set(k, o); };
  dados.forEach(r => { add(r.gc, 'Gerente comercial'); add(r.reg, 'Gerente regional'); add(r.sup, 'Superintendente'); });
  Object.entries(registro).forEach(([k, r]) => { if (!m.has(k)) m.set(k, {nome:r.nome, papeis:new Set(['Fora da planilha atual'])}); });
  const ordem = p => p.has('Superintendente') ? 0 : p.has('Gerente regional') ? 1 : p.has('Gerente comercial') ? 2 : 3;
  return [...m.values()].sort((a, b) => ordem(a.papeis) - ordem(b.papeis) || a.nome.localeCompare(b.nome));
}
function listaFotos(){
  if (!assets || $('#fotos-painel').hidden) return;
  const q = chave($('#f-busca').value || '');
  const l = pessoas().filter(p => !$('#f-busca').value.trim() || chave(p.nome).includes(q));
  const com = l.filter(p => fotoUrl(p.nome)).length;
  $('#f-lista').innerHTML = l.map(p => { const tem = !!fotoUrl(p.nome);
    return `<div class="fc"><span class="mini">${rosto(p.nome)}</span><div style="flex:1"><div style="font-weight:800">${esc(p.nome)}</div><div class="tm">${esc([...p.papeis].join(' · '))}</div>
      <div class="bt"><label class="btn lt" style="display:inline-flex;align-items:center">${tem ? 'Trocar foto' : 'Incluir foto'}<input type="file" accept="image/*" hidden data-nome="${esc(p.nome)}"></label>
      ${tem ? `<button class="btn lk" data-remover="${esc(p.nome)}">Remover</button>` : ''}</div></div></div>`; }).join('') || '<p class="note">Nenhum colaborador encontrado.</p>';
  $('#f-msg').textContent = $('#f-msg').dataset.fixo || `${com} de ${l.length} colaboradores com foto.`;
}
async function quadrado(file){
  const img = await new Promise((ok, erro) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); erro(new Error('Formato de imagem não suportado. Use JPG ou PNG.')); }; i.src = u; });
  const t = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 360;
  cv.getContext('2d').drawImage(img, (img.naturalWidth - t) / 2, (img.naturalHeight - t) / 2, t, t, 0, 0, 360, 360);
  return new Promise((ok, erro) => cv.toBlob(b => b ? ok(b) : erro(new Error('Não foi possível processar a imagem.')), 'image/jpeg', .86));
}
function avisa(t, fixo){ const m = $('#f-msg'); if (fixo) m.dataset.fixo = t; else delete m.dataset.fixo; m.textContent = t; }
async function enviaFoto(nome, file){
  nome = String(nome || '').trim(); if (!nome) { avisa('Digite o nome do colaborador.', true); return; }
  if (!file) return;
  const k = chave(nome), antigo = registro[k]?.foto;
  try {
    avisa('Enviando foto de ' + nome + '…', true);
    const a = await assets.upload(await quadrado(file));
    await db.doc('pessoas/' + k).set({nome, foto:a.id, atualizadoEm:new Date().toISOString()});
    if (antigo && antigo !== a.id) { try { await assets.delete(antigo); } catch(e) {} }
    avisa('Foto de ' + nome + ' salva no cadastro.', true);
  } catch(e) { avisa('Não foi possível salvar a foto: ' + (e && e.message || 'erro desconhecido') + '.', true); }
}
$('#f-lista').addEventListener('change', e => { const i = e.target.closest('input[data-nome]'); if (i) { enviaFoto(i.dataset.nome, i.files[0]); i.value = ''; } });
$('#f-lista').addEventListener('click', async e => {
  const b = e.target.closest('button[data-remover]'); if (!b) return;
  if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmar remoção'; return; }
  const nome = b.dataset.remover, k = chave(nome), antigo = registro[k]?.foto;
  try { await db.doc('pessoas/' + k).delete(); if (antigo) { try { await assets.delete(antigo); } catch(e) {} } avisa('Foto de ' + nome + ' removida.', true); }
  catch(e) { avisa('Não foi possível remover a foto.', true); }
});
$('#f-busca').addEventListener('input', () => { delete $('#f-msg').dataset.fixo; listaFotos(); });
$('#f-novo-arq').addEventListener('change', e => { enviaFoto($('#f-novo').value, e.target.files[0]); e.target.value = ''; $('#f-novo').value = ''; });
async function salvar(linhas, acum){
  if (!db) {
    dados = linhas; origem = 'Dados importados neste navegador em ' + new Date().toLocaleString('pt-BR');
    try { localStorage.setItem('facta-ranking-dados', JSON.stringify({linhas, quando:new Date().toLocaleString('pt-BR')})); } catch(e) {}
    periodos(); tudo(); return;
  }
  const porMes = {}; linhas.forEach(r => (porMes[r.mes] = porMes[r.mes] || []).push(r));
  const agora = new Date().toISOString();
  for (const m of Object.keys(porMes).sort()) await db.doc('meses/' + m).set({mes:m, linhas:porMes[m], atualizadoEm:agora, fonte:'página'});
  if (acum) await db.doc('acumulado/' + acum.ano).set({ano:acum.ano, ate:acum.ate, linhas:acum.linhas, atualizadoEm:agora, fonte:'página'});
}

/* ---------- ranking ---------- */
let papelMed = 'gc';
let acumulado = {}; /* ano -> {ate:'AAAA-MM', linhas} vindo da aba Acumulado no Ano */
function filtra(cat, ano, mes){
  const ref = `${ano}-${String(mes).padStart(2,'0')}`;
  const ac = acumulado[String(ano)];
  if (cat.anual && ac && ac.ate === ref) return ac.linhas;
  return dados.filter(r => cat.anual ? (r.mes.slice(0,4) === String(ano) && r.mes <= ref) : r.mes === ref);
}
function soma(linhas, cat, chave, extra){
  const m = new Map();
  for (const r of linhas) { const k = r[chave]; const o = m.get(k) || {nome:k, v:0, info:extra ? extra(r) : ''}; o.v += cat.f(r); m.set(k, o); }
  return [...m.values()].filter(o => o.v > 0).sort((a, b) => b.v - a.v);
}
function lista(cat, ano, mes, papel){
  if (mes < 1) return [];
  const l = filtra(cat, ano, mes), ex = {gc:r => r.reg, reg:r => r.sup, sup:null}[papel];
  return soma(l, cat, papel, ex).filter(o => naEquipe(o.nome, papel));
}
function ranking(cat, ano, mes){
  const l = filtra(cat, ano, mes);
  return {
    gc:  soma(l, cat, 'gc',  r => r.reg).filter(o => naEquipe(o.nome, 'gc')).slice(0, 3),
    reg: soma(l, cat, 'reg', r => r.sup).filter(o => naEquipe(o.nome, 'reg')).slice(0, 3),
    sup: soma(l, cat, 'sup').filter(o => naEquipe(o.nome, 'sup')).slice(0, 3)
  };
}

/* ---------- desenho ---------- */
let atual = 'mes';
const TROF = [['#E5B22F','#B8890F','Ouro'],['#C3CDD6','#8E9AA5','Prata'],['#D08C4F','#9C5F2B','Bronze']];
const trofeu = i => { const [c, d, t] = TROF[i]; return `<svg class="trophy" width="48" height="48" viewBox="0 0 64 64" role="img" aria-label="Troféu de ${t}"><path d="M18 8h28v14a14 14 0 0 1-28 0z" fill="${c}"/><path d="M18 12H8v4a10 10 0 0 0 10 10M46 12h10v4a10 10 0 0 1-10 10" fill="none" stroke="${d}" stroke-width="4"/><path d="M28 36h8v10h-8z" fill="${d}"/><rect x="20" y="46" width="24" height="8" rx="2" fill="#0081CA"/><path d="M24 12h6v12a6 6 0 0 1-6-6z" fill="#fff" opacity=".4"/></svg>`; };

function periodoTxt(cat, ano, mes){ return cat.anual ? `Acumulado de janeiro a ${MESES[mes-1].toLowerCase()} de ${ano}` : `${MESES[mes-1]} de ${ano}`; }

function palco(){
  const med = atual === 'medalhas';
  document.body.classList.toggle('v-med', med);
  document.querySelectorAll('#tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.id === atual));
  if (med) { $('#titulo').textContent = 'Quadro de medalhas'; return; }
  const cat = CATS.find(c => c.id === atual), ano = +$('#ano').value, mes = +$('#mes').value;
  const r = ranking(cat, ano, mes);
  const todos = lista(cat, ano, mes, 'gc'), antes = new Map(lista(cat, ano, mes - 1, 'gc').map((o, k) => [o.nome, k]));
  const mov = (nome, k) => { if (!antes.size) return ''; const a = antes.get(nome);
    if (a === undefined) return '<span class="mov novo" title="Não pontuou no mês anterior">novo</span>';
    const d = a - k; return d > 0 ? `<span class="mov up" title="Subiu ${d} posição(ões) em relação ao mês anterior">▲ ${d}</span>` : d < 0 ? `<span class="mov down" title="Caiu ${-d} posição(ões) em relação ao mês anterior">▼ ${-d}</span>` : '<span class="mov eq" title="Mesma posição do mês anterior">=</span>'; };
  const coroa = '<svg class="coroa" viewBox="0 0 64 40" aria-hidden="true"><path d="M4 34 8 8l14 14L32 4l10 18L56 8l4 26z" fill="#F5C542" stroke="#B8890F" stroke-width="2" stroke-linejoin="round"/><circle cx="8" cy="8" r="4" fill="#F5C542"/><circle cx="32" cy="4" r="4" fill="#F5C542"/><circle cx="56" cy="8" r="4" fill="#F5C542"/><rect x="4" y="32" width="56" height="6" rx="2" fill="#E0A82E"/></svg>';
  const pod = [0,1,2].map(i => { const g = r.gc[i];
    return `<div class="p p${i+1} ${g ? '' : 'vazio'}">${i === 0 && g ? coroa : ''}<div class="av">${g ? rosto(g.nome) : '?'}<b>${i+1}</b></div>
      <div class="nm">${g ? esc(g.nome) : 'Sem colocado'}</div><div class="tm">${g ? 'Regional ' + esc(g.info) : '&nbsp;'} ${g ? mov(g.nome, i) : ''}</div>
      <div class="val cnt" data-v="${g ? g.v : 0}" title="${g ? esc(BRL(g.v)) : ''}">${g ? esc(curto(g.v)) : '—'}</div><div class="step"><span>${i+1}º</span></div></div>`; }).join('');
  const terceiro = todos[2] ? todos[2].v : 0;
  const seq = todos.slice(3, 8).map((o, k) => `<li><span class="sq-pos">${k+4}º</span><span class="mini">${rosto(o.nome)}</span><span class="sq-n"><strong>${esc(o.nome)}</strong><span class="tm">Regional ${esc(o.info)}</span></span>
      <span class="sq-v"><strong title="${esc(BRL(o.v))}">${esc(curto(o.v))}</strong><span class="tm">faltam ${esc(curto(Math.max(0, terceiro - o.v)))} p/ o pódio</span></span>${mov(o.nome, k + 3)}</li>`).join('');
  /* indicadores */
  const lid = todos[0] && todos[1] && todos[1].v ? (todos[0].v - todos[1].v) / todos[1].v * 100 : null;
  /* liderança: meses seguidos em 1º até o mês escolhido + total de meses em 1º no ano */
  let seguidos = 0, noAno = 0, desde = mes; const mesesLid = [];
  if (todos[0]) {
    const lider = todos[0].nome; let corrente = true;
    for (let mm = mes; mm >= 1; mm--) {
      const l1 = mm === mes ? todos[0] : lista(cat, ano, mm, 'gc')[0];
      const eh = !!l1 && l1.nome === lider;
      if (eh) { noAno++; mesesLid.unshift(MESES[mm-1].slice(0,3).toLowerCase()); }
      if (corrente && eh) { seguidos++; desde = mm; } else corrente = false;
    }
  }
  const pct = v => (v > 0 ? '+' : '') + v.toLocaleString('pt-BR', {maximumFractionDigits:1}) + '%';
  const kpis = `<div class="kpis">
      <div class="kpi"><span class="k-l">Gerentes pontuando</span><span class="k-v">${todos.length}</span><span class="k-d">no critério e período</span></div>
      ${seguidos >= 2 ? `<div class="kpi"><span class="k-l">Líder há</span><span class="k-v">${seguidos} meses</span><span class="k-d">seguidos em 1º, desde ${MESES[desde-1].toLowerCase()}</span></div>` : ''}
      ${noAno ? `<div class="kpi" title="Meses em 1º: ${esc(mesesLid.join(', '))}"><span class="k-l">Vezes líder</span><span class="k-v">${noAno}${noAno > 1 ? ' vezes' : ' vez'}</span><span class="k-d">em 1º neste critério em ${ano}: ${esc(mesesLid.join(', '))}</span></div>` : ''}
      <div class="kpi"><span class="k-l">Vantagem do líder</span><span class="k-v">${lid === null ? '—' : esc(pct(lid))}</span><span class="k-d">${todos[1] ? 'sobre o 2º colocado' : ''}</span></div>
    </div>`;
  const dupla = (lista, sub) => { const topo = lista[0] ? lista[0].v : 1;
    return [0,1,2].map(i => { const g = lista[i], c = ['var(--ouro)','var(--prata)','var(--bronze)'][i];
      return `<div class="hl ${g ? '' : 'vazio'}" style="--c:${c}"><div class="av">${g ? rosto(g.nome) : '?'}<b>${i+1}</b></div>
        <div class="hl-t"><div class="hl-n">${g ? esc(g.nome) : 'Sem colocado'}</div>${sub && g && g.info ? `<div class="tm">${sub} ${esc(g.info)}</div>` : ''}
        <div class="hl-v cnt" data-v="${g ? g.v : 0}" title="${g ? esc(BRL(g.v)) : ''}">${g ? esc(curto(g.v)) : '—'}</div><div class="meter"><i style="width:${g ? (g.v/topo*100).toFixed(1) : 0}%"></i></div></div>${g ? trofeu(i) : ''}</div>`; }).join(''); };
  $('#palco').innerHTML = `
    <div class="arena">
      <div class="ar-head"><div><div class="cat-h"><h2>${esc(cat.nome)}</h2><span class="badge">${esc(periodoTxt(cat, ano, mes))}</span></div>
        <p class="note">Top 3 gerentes comerciais. ${esc(origem)}.</p></div>${kpis}</div>
      <div class="pod fx">${pod}</div>
      ${seq ? `<div class="seqbox"><h3>Na cola do pódio</h3><ol class="seq">${seq}</ol></div>` : ''}
    </div>
    <div class="duo">
      <div class="card"><h3>Top 3 gestores de negócios</h3>${dupla(r.reg, 'Superintendência')}</div>
      <div class="card"><h3>Top 3 superintendentes de negócios</h3>${dupla(r.sup, '')}</div>
    </div>
    <p class="note" style="margin-top:12px">Gestores e superintendentes são classificados pela soma da produção das suas equipes. Setas comparam a posição com o mês anterior.</p>`;
  contar();
  document.querySelectorAll('#quadro tbody tr').forEach(t => t.classList.toggle('atual', t.dataset.id === atual));
  $('#titulo').textContent = 'Campeões · ' + cat.curto;
  document.querySelectorAll('#tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.id === atual));
  const at = document.querySelector('#tabs a[aria-current=true]'); if (at && at.parentElement.scrollWidth > at.parentElement.clientWidth) at.parentElement.scrollLeft = at.offsetLeft - at.parentElement.offsetLeft - 16;
}

function quadros(){
  const ano = +$('#ano').value, mes = +$('#mes').value;
  const nome = g => g ? `${esc(g.nome)}<br><span class="tm">${esc(curto(g.v))}</span>` : '—';
  const rs = CATS.map(c => [c, ranking(c, ano, mes)]);
  $('#quadro-note').textContent = `${MESES[mes-1]} de ${ano}. O Total Vendas Anual soma de janeiro até o mês escolhido.`;
  $('#quadro').innerHTML = `<thead><tr><th>Critério</th><th>1º comercial</th><th>2º comercial</th><th>3º comercial</th><th>1º gestor</th><th>2º gestor</th><th>3º gestor</th><th>1º superintendente</th><th>2º superintendente</th><th>3º superintendente</th></tr></thead><tbody>` +
    rs.map(([c, r]) => `<tr data-id="${c.id}" class="${c.id === atual ? 'atual' : ''}"><td><strong>${esc(c.nome)}</strong></td><td>${nome(r.gc[0])}</td><td>${nome(r.gc[1])}</td><td>${nome(r.gc[2])}</td><td>${nome(r.reg[0])}</td><td>${nome(r.reg[1])}</td><td>${nome(r.reg[2])}</td><td>${nome(r.sup[0])}</td><td>${nome(r.sup[1])}</td><td>${nome(r.sup[2])}</td></tr>`).join('') + '</tbody>';
  /* medalhas acumuladas: cada mês (jan até o mês escolhido) de cada critério mensal + o anual uma vez */
  const ABR = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const rks = [];
  for (let mm = 1; mm <= mes; mm++) CATS.filter(c => !c.anual).forEach(c => rks.push([c, ABR[mm-1], mm === mes ? rs.find(([x]) => x === c)[1] : ranking(c, ano, mm)]));
  CATS.filter(c => c.anual).forEach(c => rks.push([c, 'acum. ' + ABR[mes-1], rs.find(([x]) => x === c)[1]]));
  const QM = {gc:{rot:'Gerente comercial', sub:'Regional', n:3}, reg:{rot:'Gestor de negócios', sub:'Superintendência', n:3}, sup:{rot:'Superintendente de negócios', sub:'', n:3}};
  const q = QM[papelMed], md = new Map();
  rks.forEach(([c, rot, r]) => r[papelMed].forEach((g, i) => { const o = md.get(g.nome) || {nome:g.nome, info:g.info || '', m:[0,0,0], det:[new Map(), new Map(), new Map()]}; o.m[i]++;
    const l = o.det[i].get(c.nome) || []; l.push(rot); o.det[i].set(c.nome, l); md.set(g.nome, o); }));
  const TIPO = ['Ouro','Prata','Bronze'];
  const dica = (o, k) => o.m[k] ? TIPO[k] + ' — ' + o.m[k] + (o.m[k] > 1 ? ' medalhas' : ' medalha') + '\n' + [...o.det[k]].map(([c, l]) => '• ' + c + ': ' + l.join(', ')).join('\n') : 'Nenhuma medalha de ' + TIPO[k].toLowerCase();
  const lista = [...md.values()].sort((a, b) => b.m[0]-a.m[0] || b.m[1]-a.m[1] || b.m[2]-a.m[2] || a.nome.localeCompare(b.nome));
  const ch = (n, c, tip) => `<span class="medn" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><span class="med" style="--c:${c}"></span>${n}</span>`;
  const cols = 4 + (q.sub ? 1 : 0) + q.n;
  $('#tb-medalhas').innerHTML = `<thead><tr><th>Posição</th><th>${q.rot}</th>${q.sub ? `<th>${q.sub}</th>` : ''}<th class="n">Ouro</th><th class="n">Prata</th>${q.n > 2 ? '<th class="n">Bronze</th>' : ''}<th class="n">Total</th></tr></thead><tbody>` +
    (lista.length ? lista.map((o, i) => `<tr class="${i < 3 ? 'lider l' + (i+1) : ''}"><td><span class="pos">${i+1}º</span></td><td><span class="pess"><span class="mini">${rosto(o.nome)}</span><span><strong>${esc(o.nome)}</strong></span></span></td>${q.sub ? `<td class="sub">${esc(o.info)}</td>` : ''}<td class="n">${ch(o.m[0],'var(--ouro)',dica(o,0))}</td><td class="n">${ch(o.m[1],'var(--prata)',dica(o,1))}</td>${q.n > 2 ? `<td class="n">${ch(o.m[2],'var(--bronze)',dica(o,2))}</td>` : ''}<td class="n tot"><strong>${o.m[0]+o.m[1]+o.m[2]}</strong></td></tr>`).join('')
      : `<tr><td colspan="${cols}">Sem dados para este período.</td></tr>`) + '</tbody>';
  document.querySelectorAll('#med-tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === papelMed));
  $('#med-per').textContent = `Janeiro a ${MESES[mes-1].toLowerCase()} de ${ano}`;
  $('#med-nota').textContent = 'Cada pódio distribui ouro, prata e bronze aos 3 primeiros do cargo.';
}

let escolheu = false; /* só mantém mês/ano quando a pessoa escolheu; senão abre no último mês com dados */
function periodos(){
  const meses = [...new Set(dados.map(r => r.mes))].sort();
  const anos = [...new Set(meses.map(m => m.slice(0,4)))];
  const ultimo = meses[meses.length - 1] || '2026-01';
  const anoSel = escolheu && anos.includes($('#ano').value) ? $('#ano').value : ultimo.slice(0,4);
  $('#ano').innerHTML = anos.map(a => `<option ${a === anoSel ? 'selected' : ''}>${esc(a)}</option>`).join('');
  const comDados = meses.filter(m => m.startsWith(anoSel)).map(m => +m.slice(5));
  const ateMes = comDados.length ? Math.max(...comDados) : 1;
  const mesesAno = Array.from({length: ateMes}, (_, i) => i + 1); /* de janeiro até o último mês com dados */
  const mesSel = escolheu && mesesAno.includes(+$('#mes').value) ? +$('#mes').value : mesesAno[mesesAno.length - 1];
  $('#mes').innerHTML = mesesAno.map(m => `<option value="${m}" ${m === mesSel ? 'selected' : ''}>${MESES[m-1]}${comDados.includes(m) ? '' : ' (sem dados)'}</option>`).join('');
}
function contar(){
  const els = document.querySelectorAll('#palco .cnt[data-v]');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), dur = 900;
  const passo = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    els.forEach(el => { const v = +el.dataset.v; if (v > 0) el.textContent = curto(v * e); }); if (k < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
}
function tudo(){ palco(); quadros(); }

/* ---------- importação ---------- */
function num(t){
  if (typeof t === 'number') return isFinite(t) ? t : NaN;
  t = String(t ?? '').replace(/R\$|\s| /g, '');
  if (!t || t === '-') return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const v = parseFloat(t); return isNaN(v) ? NaN : v;
}
const MES3 = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const ENG3 = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function mesDe(t){
  if (t instanceof Date && !isNaN(t)) return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}`;
  if (typeof t === 'number' && t > 20000 && t < 80000) { const d = new Date(Math.round((t - 25569) * 864e5)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`; }
  t = String(t ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ano = a => a.length === 2 ? '20' + a : a;
  let m = t.match(/^(\d{4})[-\/.](\d{1,2})(?:[-\/.]\d{1,2})?(?:[ t].*)?$/); if (m) return `${m[1]}-${m[2].padStart(2,'0')}`;
  m = t.match(/^(\d{1,2})[-\/.](\d{4}|\d{2})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return `${ano(m[2])}-${m[1].padStart(2,'0')}`;
  m = t.match(/^\d{1,2}[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})$/); if (m) return `${ano(m[2])}-${m[1].padStart(2,'0')}`;
  m = t.match(/^([a-z]{3})[a-z]*\.?[\s\/\-.]*(?:de\s+)?(\d{4}|\d{2})$/);
  if (m) { let i = MES3.indexOf(m[1]); if (i < 0) i = ENG3.indexOf(m[1]); if (i >= 0) return `${ano(m[2])}-${String(i+1).padStart(2,'0')}`; }
  return null;
}
const normT = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const SINON = {mes:['mes','competencia','mesref','mesreferencia','periodo','data'], gc:['gerentecomercial','gerentecomerical','comercial','gc'], reg:['gerenteregional','regional','gr'], sup:['superintendente','superintendencia','sup'],
  inssN:['inssnovo'], inssE:['inssentrante','entrante'], port:['inssportrefin','portrefin','inssportabilidaderefin','portabilidaderefin','inssportabilidade'], refin:['inssrefin','refin'],
  clt:['clt','creditodotrabalhador'], siape:['siape'], exer:['exercito','convenioespecial','especial','exercitoconvenioespecial','convenioespecialexercito'], outros:['outros','outro']};
function processa(rows){
  rows = rows.filter(r => r && r.some(c => String(c ?? '').trim() !== ''));
  if (!rows.length) throw new Error('Nada para importar.');
  const cab = rows[0].map(normT), pos = {};
  for (const [k, ns] of Object.entries(SINON)) { const i = cab.findIndex(c => ns.includes(c)); if (i >= 0) pos[k] = i; }
  const temCab = ['mes','gc','reg','sup'].every(k => k in pos);
  const ordem = ['mes','gc','reg','sup', ...CAMPOS.map(([k]) => k)];
  const col = k => temCab ? pos[k] : ordem.indexOf(k);
  const out = [], erros = [];
  rows.forEach((c, i) => {
    if (i === 0 && temCab) return;
    const mes = mesDe(c[col('mes')]);
    const txt = k => String(c[col(k)] ?? '').replace(/\s+/g, ' ').trim();
    if (!mes) { if (!(i === 0)) erros.push(i + 1); return; }
    const vals = CAMPOS.map(([k]) => col(k) === undefined || col(k) < 0 ? 0 : num(c[col(k)]));
    if (!txt('gc') || vals.some(isNaN)) { erros.push(i + 1); return; }
    if (/^total/.test(normT(txt('gc')))) return;
    out.push({mes, gc:txt('gc'), reg:txt('reg') || '—', sup:txt('sup') || '—', ...Object.fromEntries(CAMPOS.map(([k], n) => [k, Math.round(vals[n] * 100) / 100]))});
  });
  if (!out.length) throw new Error('Nenhuma linha válida. Confira se a primeira linha tem os títulos Mês, Gerente comercial, Gerente regional e Superintendente.');
  const faltam = temCab ? CAMPOS.filter(([k]) => !(k in pos)).map(([, n]) => n) : [];
  return {out, erros, faltam};
}
function ler(txt){
  const linhas = txt.split(/\r?\n/);
  const l0 = linhas.find(l => l.trim()) || '';
  const sep = l0.includes('\t') ? '\t' : l0.includes(';') ? ';' : ',';
  return processa(linhas.map(l => l.split(sep).map(x => x.replace(/^"|"$/g, '').trim())));
}
let xlsxLib = null;
function carregaXlsx(){
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return xlsxLib = xlsxLib || new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    sc.onload = () => window.XLSX ? ok(window.XLSX) : erro(new Error('Leitor de Excel indisponível.')); sc.onerror = () => { xlsxLib = null; erro(new Error('Não foi possível carregar o leitor de Excel. Verifique a conexão.')); }; document.head.appendChild(sc); });
}
async function lerArquivo(f){
  if (/\.(csv|txt|tsv)$/i.test(f.name)) return ler(await f.text());
  const X = await carregaXlsx();
  const wb = X.read(await f.arrayBuffer(), {type:'array', cellDates:true});
  const abas = wb.SheetNames.map(n => X.utils.sheet_to_json(wb.Sheets[n], {header:1, raw:true, defval:''}));
  const ok = abas.find(r => { const c = (r[0] || []).map(normT); return c.some(x => SINON.mes.includes(x)) && c.some(x => SINON.gc.includes(x)); }) || abas[0] || [];
  const res = processa(ok);
  const ac = abas.find(r => r !== ok && /\sa\s/i.test(String((r[0] || [])[0] || '')) && (r[0] || []).map(normT).some(x => SINON.gc.includes(x)));
  if (ac) {
    const fim = String(ac[0][0]).split(/\sa\s/i).pop().trim(), ate = mesDe(fim);
    if (ate) { const rows = ac.map((r, i) => i === 0 ? ['Mês', ...r.slice(1)] : [fim, ...r.slice(1)]); const p = processa(rows); res.acum = {ano:ate.slice(0,4), ate, linhas:p.out}; }
  }
  return res;
}
function equipeResumo(){
  const c = {gc:0, reg:0, sup:0}; equipe.forEach(e => c[e.papel]++);
  return `Equipe cadastrada: ${c.gc} gerentes comerciais, ${c.reg} gerentes regionais e ${c.sup} superintendentes. Só eles aparecem no ranking e nas fotos.`;
}
async function importarEquipe(f){
  try {
    $('#msg').textContent = 'Lendo equipe…';
    let rows;
    if (/\.(csv|txt|tsv)$/i.test(f.name)) { const t = await f.text(), l0 = t.split(/\r?\n/)[0] || '', sep = l0.includes('\t') ? '\t' : l0.includes(';') ? ';' : ','; rows = t.split(/\r?\n/).map(l => l.split(sep)); }
    else { const X = await carregaXlsx(), wb = X.read(await f.arrayBuffer(), {type:'array'}); rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, raw:false, defval:''}); }
    const cab = (rows[0] || []).map(normT), iN = cab.findIndex(c => c === 'nome' || c === 'colaborador'), iC = cab.findIndex(c => c === 'cargo' || c === 'funcao');
    if (iN < 0 || iC < 0) throw new Error('A primeira linha precisa ter as colunas NOME e CARGO.');
    const pessoas = [], semCargo = [], vistos = new Set();
    rows.slice(1).forEach(r => { const nome = String(r[iN] ?? '').replace(/\s+/g, ' ').trim(), cargo = String(r[iC] ?? '').replace(/\s+/g, ' ').trim(); if (!nome) return;
      const papel = papelDe(cargo); if (!papel) { semCargo.push(nome); return; } if (vistos.has(chave(nome))) return; vistos.add(chave(nome)); pessoas.push({nome, cargo, papel}); });
    if (!pessoas.length) throw new Error('Nenhum colaborador com cargo reconhecido (Consultor, Gestor ou Superintendente).');
    if (!db) throw new Error('A equipe só pode ser salva na página publicada.');
    await db.doc('config/equipe').set({pessoas, atualizadoEm:new Date().toISOString()});
    $('#msg').textContent = `Equipe salva: ${pessoas.length} colaboradores.` + (semCargo.length ? ` Sem cargo reconhecido, ficaram de fora: ${semCargo.join(', ')}.` : '');
  } catch(e) { $('#msg').textContent = (e && e.message) || 'Não foi possível ler a equipe.'; }
}
function importar(fonte){
  const p = typeof fonte === 'string' ? Promise.resolve().then(() => ler(fonte)) : lerArquivo(fonte);
  $('#msg').textContent = 'Lendo planilha…';
  p.then(({out, erros, faltam, acum}) => {
    $('#msg').textContent = 'Publicando…';
    return salvar(out, acum).then(() => {
      const meses = [...new Set(out.map(x => x.mes))].sort().map(m => m.slice(5) + '/' + m.slice(0,4));
      $('#msg').textContent = `${out.length} linhas publicadas (${meses.join(', ')}).` + (erros.length ? ` Linhas ignoradas: ${erros.slice(0,10).join(', ')}${erros.length > 10 ? '…' : ''}.` : '') + (faltam.length ? ` Colunas ausentes, consideradas zero: ${faltam.join(', ')}.` : '') + (acum ? ` Acumulado do ano até ${acum.ate.slice(5)}/${acum.ate.slice(0,4)}: ${acum.linhas.length} linhas.` : '');
    });
  }).catch(e => { $('#msg').textContent = (e && e.message) || 'Não foi possível ler a planilha.'; });
}
async function copiar(t, ok){ try { await navigator.clipboard.writeText(t); $('#msg').textContent = ok; } catch(e) { $('#cola').value = t; $('#msg').textContent = 'Não foi possível copiar. O conteúdo foi colocado na caixa acima.'; } }
const CAB = ['Mês','Gerente comercial','Gerente regional','Superintendente', ...CAMPOS.map(([, n]) => n)].join('\t');
const linhaTxt = r => [r.mes.slice(5) + '/' + r.mes.slice(0,4), r.gc, r.reg, r.sup, ...CAMPOS.map(([k]) => r[k])].join('\t');

/* ---------- eventos ---------- */
const VISTAS = [...CATS.map(c => c.id), 'medalhas'];
$('#tabs').innerHTML = CATS.map(c => `<a href="#${c.id}" data-id="${c.id}">${esc(c.curto)}</a>`).join('') + '<a href="#medalhas" data-id="medalhas">Quadro de medalhas</a>';
function rota(){ const h = location.hash.slice(1); atual = VISTAS.includes(h) ? h : 'mes'; palco(); }
window.addEventListener('hashchange', rota);
$('#ano').addEventListener('change', () => { escolheu = true; periodos(); tudo(); });
$('#mes').addEventListener('change', () => { escolheu = true; tudo(); });
$('#med-tabs').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b) return; papelMed = b.dataset.p; quadros(); });
$('#aplicar').addEventListener('click', () => importar($('#cola').value));
$('#eq-arq').addEventListener('change', e => { const f = e.target.files[0]; if (f) importarEquipe(f); e.target.value = ''; });
$('#arq').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; importar(f); e.target.value = ''; });
$('#modelo').addEventListener('click', () => copiar(CAB + '\n11/2026\tAna Ribeiro\tRenato Farias\tRoberto Almeida\t820000\t310000\t540000\t260000\t450000\t380000\t150000\t120000', 'Modelo copiado. Cole no Excel e preencha.'));
$('#exportar').addEventListener('click', () => copiar(CAB + '\n' + dados.map(linhaTxt).join('\n'), 'Dados copiados. Cole no Excel.'));
$('#exemplo').addEventListener('click', async () => {
  if (db) { const m = `${$('#ano').value}-${String($('#mes').value).padStart(2,'0')}`;
    if ($('#exemplo').dataset.ok !== m) { $('#exemplo').dataset.ok = m; $('#exemplo').textContent = 'Confirmar remoção de ' + m.slice(5) + '/' + m.slice(0,4); return; }
    delete $('#exemplo').dataset.ok; $('#exemplo').textContent = 'Remover o mês selecionado';
    try { await db.doc('meses/' + m).delete(); $('#msg').textContent = 'Mês removido.'; } catch(e) { $('#msg').textContent = 'Não foi possível remover o mês.'; } return; }
  try { localStorage.removeItem('facta-ranking-dados'); } catch(e) {} dados = exemplo(); origem = 'Dados de exemplo, com nomes e valores fictícios'; periodos(); tudo(); $('#msg').textContent = 'Dados de exemplo restaurados.'; });

/* ---------- rotação automática quando ociosa ---------- */
const INTERVALO = 30000;
let autoLigado = true, girando = false, modoTV = false, relogio = null;
try { autoLigado = localStorage.getItem('facta-ranking-auto') !== 'off'; } catch(e) {}
function proximo(){ const i = VISTAS.indexOf(atual); location.hash = VISTAS[(i + 1) % VISTAS.length]; if (window.scrollY > 0) window.scrollTo({top:0, behavior:'smooth'}); }
function barra(){ const b = $('#giro-i'); b.classList.remove('anda'); void b.offsetWidth; b.style.setProperty('--dur', INTERVALO + 'ms'); b.classList.add('anda'); }
function mostraGiro(){ $('#giro').hidden = !(girando || modoTV); $('#giro-msg').textContent = modoTV ? 'Modo TV: trocando de critério a cada 30 segundos' : 'Passando pelos critérios automaticamente'; document.querySelector('#giro .tm').hidden = modoTV; if (!$('#giro').hidden) barra(); }
function agenda(){
  clearTimeout(relogio);
  if (!autoLigado && !modoTV) return;
  relogio = setTimeout(() => { girando = true; proximo(); mostraGiro(); agenda(); }, INTERVALO);
}
let ultimoMov = 0;
function atividade(e){
  if (modoTV) return;
  if (e.type === 'pointermove') { const t = Date.now(); if (t - ultimoMov < 400) return; ultimoMov = t; }
  if (girando) { girando = false; mostraGiro(); }
  agenda();
}
['pointerdown','pointermove','keydown','wheel','touchstart','input'].forEach(ev => document.addEventListener(ev, atividade, {passive:true}));
function pintaAuto(){ $('#auto').textContent = 'Rotação: ' + (autoLigado ? 'ligada' : 'desligada'); $('#auto').setAttribute('aria-pressed', autoLigado); }
$('#auto').addEventListener('click', () => {
  autoLigado = !autoLigado; try { localStorage.setItem('facta-ranking-auto', autoLigado ? 'on' : 'off'); } catch(e) {}
  pintaAuto(); girando = false; mostraGiro(); agenda();
});
pintaAuto();
$('#tv').addEventListener('click', async () => {
  if (modoTV) { modoTV = false; document.body.classList.remove('tv'); $('#tv').textContent = 'Modo TV'; mostraGiro(); agenda(); try { if (document.fullscreenElement) await document.exitFullscreen(); } catch(e) {} return; }
  try { await document.documentElement.requestFullscreen(); } catch(e) {}
  modoTV = true; girando = false; document.body.classList.add('tv'); $('#tv').textContent = 'Sair do modo TV'; window.scrollTo({top:0});
  mostraGiro(); agenda();
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && modoTV) $('#tv').click(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && (girando || modoTV)) barra(); });
agenda();

periodos(); rota(); quadros(); conectar();
}
