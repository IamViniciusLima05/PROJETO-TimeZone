/* TimeZone — fusos via Intl (horário de verão incluso), simulação de horário e planejador de reunião */

const $ = (s) => document.querySelector(s);
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};
const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CIDADES = {
  'São Paulo': 'America/Sao_Paulo', 'Porto Alegre': 'America/Sao_Paulo', 'Rio de Janeiro': 'America/Sao_Paulo', 'Brasília': 'America/Sao_Paulo', 'Manaus': 'America/Manaus', 'Recife': 'America/Recife', 'Rio Branco': 'America/Rio_Branco', 'Fernando de Noronha': 'America/Noronha',
  'Buenos Aires': 'America/Argentina/Buenos_Aires', 'Montevidéu': 'America/Montevideo', 'Santiago': 'America/Santiago', 'Lima': 'America/Lima', 'Bogotá': 'America/Bogota', 'Cidade do México': 'America/Mexico_City',
  'Nova York': 'America/New_York', 'Miami': 'America/New_York', 'Chicago': 'America/Chicago', 'Denver': 'America/Denver', 'Los Angeles': 'America/Los_Angeles', 'São Francisco': 'America/Los_Angeles', 'Toronto': 'America/Toronto', 'Vancouver': 'America/Vancouver', 'Honolulu': 'Pacific/Honolulu',
  'Londres': 'Europe/London', 'Lisboa': 'Europe/Lisbon', 'Porto': 'Europe/Lisbon', 'Madri': 'Europe/Madrid', 'Paris': 'Europe/Paris', 'Berlim': 'Europe/Berlin', 'Roma': 'Europe/Rome', 'Amsterdã': 'Europe/Amsterdam', 'Zurique': 'Europe/Zurich', 'Atenas': 'Europe/Athens', 'Moscou': 'Europe/Moscow', 'Istambul': 'Europe/Istanbul',
  'Cairo': 'Africa/Cairo', 'Joanesburgo': 'Africa/Johannesburg', 'Luanda': 'Africa/Luanda', 'Maputo': 'Africa/Maputo', 'Lagos': 'Africa/Lagos',
  'Dubai': 'Asia/Dubai', 'Índia (Nova Délhi)': 'Asia/Kolkata', 'Bangkok': 'Asia/Bangkok', 'Singapura': 'Asia/Singapore', 'Hong Kong': 'Asia/Hong_Kong', 'Pequim': 'Asia/Shanghai', 'Xangai': 'Asia/Shanghai', 'Seul': 'Asia/Seoul', 'Tóquio': 'Asia/Tokyo',
  'Sydney': 'Australia/Sydney', 'Melbourne': 'Australia/Melbourne', 'Perth': 'Australia/Perth', 'Auckland': 'Pacific/Auckland', 'UTC': 'UTC'
};
const zonaLocal = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
const nomeLocal = Object.keys(CIDADES).find((n) => CIDADES[n] === zonaLocal) || zonaLocal.split('/').pop().replace(/_/g, ' ');
let lista = banco.ler('tz_lista', null) || [{ nome: nomeLocal, zona: zonaLocal }, { nome: 'Nova York', zona: 'America/New_York' }, { nome: 'Londres', zona: 'Europe/London' }, { nome: 'Tóquio', zona: 'Asia/Tokyo' }];
let h12 = banco.ler('tz_h12', false), desloc = 0, diasExtra = 0;
const salvar = () => banco.salvar('tz_lista', lista);

/* ---------- Matemática de fuso ---------- */
const cacheFmt = {};
function partes(zona, instante) {
  const f = cacheFmt[zona] ||= new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o = {}; f.formatToParts(instante).forEach((p) => { o[p.type] = +p.value; });
  return o;
}
function offsetMin(zona, instante) { // minutos em relação ao UTC
  const p = partes(zona, instante);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(instante / 60000) * 60000) / 60000);
}
const hstr = (h, m) => fmtHora(h, m).filter(Boolean).join(' ');
const fmtOffset = (m) => `UTC${m < 0 ? '−' : '+'}${String(Math.floor(Math.abs(m) / 60)).padStart(2, '0')}:${String(Math.abs(m) % 60).padStart(2, '0')}`;
function fmtHora(h, m) { if (!h12) return [`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, '']; return [`${(h % 12) || 12}:${String(m).padStart(2, '0')}`, h < 12 ? 'AM' : 'PM']; }
function difTexto(min) {
  if (!min) return 'Mesmo horário';
  const h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60;
  return `${h ? h + 'h' : ''}${m ? (h ? '' : '') + m + 'min' : ''} ${min > 0 ? 'à frente' : 'atrás'}`;
}
// cor do cartão pela hora do dia
function corDoDia(h) {
  if (h < 5) return ['#1b1f3b', '#2b2f5c', 1]; if (h < 7) return ['#ff9a8b', '#6c5ce7', 1];
  if (h < 10) return ['#fff6e0', '#ffe0b8', 0]; if (h < 17) return ['#e8f4ff', '#cfe6ff', 0];
  if (h < 19) return ['#ffd6a5', '#ff9e7a', 0]; if (h < 21) return ['#5b4b9a', '#2e3168', 1]; return ['#1b1f3b', '#2b2f5c', 1];
}
const icone = (h) => (h >= 6 && h < 18 ? '☀️' : h >= 18 && h < 20 ? '🌇' : '🌙');
const instanteSimulado = () => Date.now() + desloc * 60000 + diasExtra * 864e5;

/* ---------- Render ---------- */
function renderCartoes() {
  const t = instanteSimulado(), base = offsetMin(lista[0].zona, t);
  const pb = partes(lista[0].zona, t);
  $('#cidades').innerHTML = lista.map((c, i) => {
    const p = partes(c.zona, t), off = offsetMin(c.zona, t), [hh, ap] = fmtHora(p.hour, p.minute), [c1, c2, noite] = corDoDia(p.hour);
    const dataTxt = new Date(Date.UTC(p.year, p.month - 1, p.day)).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
    const diaDif = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(pb.year, pb.month - 1, pb.day)) / 864e5);
    return `<li class="cidade${i === 0 ? ' base' : ''}${noite ? ' noite' : ''}" style="--c1:${c1};--c2:${c2}">
      <div class="nome"><span class="icone">${icone(p.hour)}</span>${escapar(c.nome)}</div>
      <div class="fuso">${escapar(c.zona.replace(/_/g, ' '))} · ${fmtOffset(off)}</div>
      <div class="hora">${hh}${ap ? `<small>${ap}</small>` : ''}${desloc || diasExtra ? '' : `<span class="seg">${String(p.second).padStart(2, '0')}</span>`}</div>
      <div class="data">${dataTxt}${diaDif ? ` · <b>${diaDif > 0 ? 'amanhã' : 'ontem'}</b>` : ''}</div>
      <div class="dif">${i === 0 ? '📍 Referência' : difTexto(off - base)}</div>
      <div class="acoes">
        ${i ? `<button data-base="${i}" aria-label="Usar ${escapar(c.nome)} como referência" title="Usar como referência">📍</button>` : ''}
        ${lista.length > 1 ? `<button data-tirar="${i}" aria-label="Remover ${escapar(c.nome)}" title="Remover">✕</button>` : ''}
      </div>
    </li>`;
  }).join('');
  const sim = desloc || diasExtra;
  $('#agora').hidden = !sim;
  const sub = $('#sub'); sub.classList.toggle('simulando', !!sim);
  sub.textContent = sim ? `Simulando: ${hstr(pb.hour, pb.minute)} em ${lista[0].nome}` : 'Horário de agora em cada cidade';
}
function renderGrade() {
  // 24 colunas = horas do dia de hoje na cidade de referência
  const t = instanteSimulado(), pb = partes(lista[0].zona, t);
  const inicio = Date.UTC(pb.year, pb.month - 1, pb.day) - offsetMin(lista[0].zona, t) * 60000;
  const horas = Array.from({ length: 24 }, (_, h) => inicio + h * 3600e3);
  const tipo = (h) => (h >= 9 && h < 18 ? 'com' : (h >= 7 && h < 9) || (h >= 18 && h < 22) ? 'meio' : '');
  const linhas = lista.map((c) => {
    const cels = horas.map((ins, k) => { const p = partes(c.zona, ins); return { h: p.hour, m: p.minute, t: tipo(p.hour), dia: p.hour === 0 && k > 0 }; });
    return { c, cels };
  });
  const bons = horas.map((_, k) => linhas.every((l) => l.cels[k].t === 'com'));
  const atual = pb.hour;
  $('#grade').innerHTML = linhas.map(({ c, cels }) => `<tr><th scope="row" title="${escapar(c.nome)}">${escapar(c.nome)}</th>${cels.map((x, k) => `<td class="${x.t}${k === atual ? ' atual' : ''}${x.dia ? ' dia' : ''}" data-h="${k}" title="${escapar(c.nome)}: ${hstr(x.h, x.m)}">${h12 ? ((x.h % 12) || 12) + (x.h < 12 ? 'a' : 'p') : x.h}${x.m ? '½' : ''}</td>`).join('')}</tr>`).join('') +
    `<tr class="todos"><th></th>${bons.map((b) => `<td class="${b ? 'ok' : ''}"></td>`).join('')}</tr>`;
  const idx = bons.map((b, k) => (b ? k : -1)).filter((k) => k >= 0);
  if (lista.length < 2) $('#melhor').textContent = 'Adicione mais cidades para comparar.';
  else if (!idx.length) $('#melhor').textContent = '😕 Não há hora em que todos estejam no horário comercial — tente os horários em amarelo.';
  else {
    // agrupa horas seguidas em faixas
    const faixas = []; idx.forEach((k) => { const f = faixas.at(-1); if (f && f[1] === k - 1) f[1] = k; else faixas.push([k, k]); });
    $('#melhor').textContent = `✅ Melhor horário para todos (em ${lista[0].nome}): ` + faixas.map(([a, b]) => `${hstr(a, 0)}–${hstr(b + 1, 0)}`.replace('24:00', '00:00')).join(', ');
  }
}
function render() { renderCartoes(); renderGrade(); }

/* ---------- Eventos ---------- */
$('#cidades').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tirar != null) { const [c] = lista.splice(+b.dataset.tirar, 1); toast(`${c.nome} removida`); }
  if (b.dataset.base != null) { const [c] = lista.splice(+b.dataset.base, 1); lista.unshift(c); toast(`${c.nome} agora é a referência`); }
  salvar(); render();
});
$('#form-add').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#busca').value.trim(); if (!v) return;
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let nome = Object.keys(CIDADES).find((n) => norm(n) === norm(v)) || Object.keys(CIDADES).find((n) => norm(n).startsWith(norm(v)));
  let zona = nome && CIDADES[nome];
  if (!zona) {
    const todas = Intl.supportedValuesOf?.('timeZone') || [];
    zona = todas.find((z) => norm(z) === norm(v)) || todas.find((z) => norm(z.split('/').pop().replace(/_/g, ' ')) === norm(v));
    if (!zona) { try { new Intl.DateTimeFormat('en', { timeZone: v }); zona = v; } catch { return toast('Cidade não encontrada — tente o nome em português ou um fuso como Europe/Paris'); } }
    nome = zona.split('/').pop().replace(/_/g, ' ');
  }
  if (lista.some((c) => c.nome === nome)) return toast(`${nome} já está na lista`);
  lista.push({ nome, zona }); salvar(); render(); $('#busca').value = '';
});
$('#deslocar').addEventListener('input', (e) => { desloc = +e.target.value; render(); });
$('#data').addEventListener('change', (e) => {
  const pb = partes(lista[0].zona, Date.now());
  const [a, m, d] = e.target.value.split('-').map(Number);
  diasExtra = e.target.value ? Math.round((Date.UTC(a, m - 1, d) - Date.UTC(pb.year, pb.month - 1, pb.day)) / 864e5) : 0; render();
});
$('#agora').addEventListener('click', () => { desloc = 0; diasExtra = 0; $('#deslocar').value = 0; dataHoje(); render(); });
$('#grade').addEventListener('click', (e) => {
  const td = e.target.closest('td[data-h]'); if (!td) return;
  // ajusta o deslocamento para cair na hora clicada, no mesmo dia
  const p = partes(lista[0].zona, Date.now() + diasExtra * 864e5);
  desloc = Math.max(-720, Math.min(720, +td.dataset.h * 60 - (p.hour * 60 + p.minute))); $('#deslocar').value = desloc;
  render();
});
$('#h12').addEventListener('change', (e) => { h12 = e.target.checked; banco.salvar('tz_h12', h12); render(); });
function dataHoje() { const p = partes(lista[0].zona, Date.now()); $('#data').value = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`; }
$('#sugestoes').innerHTML = Object.keys(CIDADES).map((n) => `<option value="${escapar(n)}">`).join('');

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2400); }

$('#h12').checked = h12; dataHoje(); render();
setInterval(() => { if (!desloc && !diasExtra) renderCartoes(); }, 1000);
