// UI: tool tabs, input, summary, hotspots and the path sheet.
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const fmt = v => v == null || !isFinite(v) ? '—' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(3);
const {hotspots, byModule} = TPE.util;
const CAP = 40;

const TOOLS = [
  {id:'vivado', name:'Vivado', parsers:['vivado'], accept:'.rpt,.txt,.log',
   cmd:`open_checkpoint <project>.runs/impl_1/<top>_routed.dcp
report_timing -delay_type max -max_paths 50 -nworst 1 \\
  -sort_by slack -file timing_paths.rpt
report_timing_summary -max_paths 10 -file timing_summary.rpt`,
   samples:[{f:'samples/vivado-demo.txt', vi:'Lỗi timing', en:'Failing', st:'bad', rtl:['demo_top.v']},
            {f:'samples/vivado-pass.txt', vi:'Đạt timing', en:'Passing', st:'good', rtl:['demo_uart_top.v', 'uart.v']}]},
  {id:'quartus', name:'Quartus', parsers:['quartus'], accept:'.rpt,.txt',
   cmd:`quartus_sta <project> -c <revision>
# report: output_files/<revision>.sta.rpt`,
   samples:[{f:'samples/quartus-demo.txt', vi:'Lỗi timing', en:'Failing', st:'bad', rtl:['fir.v']},
            {f:'samples/quartus-pass.txt', vi:'Đạt timing', en:'Passing', st:'good'}]},
  {id:'cadence', name:'Cadence Genus / Tempus', parsers:['tempus', 'genus'], accept:'.rpt,.txt',
   cmd:`# Genus
report_timing -max_paths 10 > timing.rpt
# Tempus
report_timing -check_type setup -max_paths 10 > setup.rpt
report_timing -check_type hold -max_paths 10 > hold.rpt
report_constraint -all_violators > violators.rpt`,
   samples:[{f:'samples/genus-demo.txt', vi:'Genus lỗi timing', en:'Genus, failing', st:'bad', rtl:['mac.v']},
            {f:'samples/genus-pass.txt', vi:'Genus đạt timing', en:'Genus, passing', st:'good'},
            {f:'samples/tempus-demo.txt', vi:'Tempus lỗi timing', en:'Tempus, failing', st:'bad'},
            {f:'samples/tempus-pass.txt', vi:'Tempus đạt timing', en:'Tempus, passing', st:'good'}]},
  {id:'sta', name:'OpenSTA / PrimeTime', beta:true, parsers:['sta'], accept:'.rpt,.txt,.log',
   cmd:`# OpenSTA / OpenROAD
report_checks -path_delay max > timing.rpt
# PrimeTime
report_timing -delay_type max -max_paths 10 > timing.rpt`,
   samples:[{f:'samples/opensta-demo.txt', vi:'Lỗi timing', en:'Failing', st:'bad'},
            {f:'samples/opensta-pass.txt', vi:'Đạt timing', en:'Passing', st:'good'}]},
  {id:'other', name:'', others:['Lattice Radiant / Diamond', 'Gowin EDA', 'Microchip Libero SoC', 'Efinix Efinity', 'Synopsys Design Compiler']}
];
const toolOf = id => TOOLS.find(t => t.id === id);
const parserTool = pid => TOOLS.find(t => (t.parsers || []).includes(pid));

let rtlFiles = [], rtlIdx = null;
let lang = 'vi', tab = 'vivado', raw = '', origin = null, res = {tool:'', paths:[], sum:{}}, theme = 'auto';
try { lang = localStorage.getItem('tpe-lang') || ((navigator.language || '').startsWith('vi') ? 'vi' : 'en'); tab = localStorage.getItem('tpe-tab') || tab; theme = localStorage.getItem('tpe-theme') || 'auto'; localStorage.removeItem('tpe-last'); } catch (e) {}
if (!toolOf(tab)) tab = 'vivado';
const t = () => TPE.T[lang];
const mailto = (subj, body) => `mailto:${TPE.MAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
const copy = (txt, btn) => { try { navigator.clipboard.writeText(txt).then(() => { const o = btn.textContent; btn.textContent = t().copied; setTimeout(() => btn.textContent = o, 1200); }, () => {}); } catch (e) {} };

// ---------- tabs and panel ----------
function drawTabs() {
  const L = t();
  $('tabs').innerHTML = TOOLS.map(x => `<button role="tab" id="tab-${x.id}" aria-selected="${x.id === tab}" aria-controls="panel">${esc(x.name || L.otherT)}${x.beta ? '<span class="tag">beta</span>' : ''}</button>`).join('');
  TOOLS.forEach(x => $('tab-' + x.id).addEventListener('click', () => setTab(x.id)));
  const T0 = toolOf(tab);
  if (T0.others) {
    $('panel').innerHTML = `<div style="grid-column:1/-1"><p style="margin:0">${esc(L.otherD)}</p><ul class="others">${T0.others.map(o =>
      `<li><span>${esc(o)}</span><a class="btn" href="${esc(mailto(L.reqSubj(o), L.reqBody(o)))}">${esc(L.reqBtn)}</a></li>`).join('')}</ul>
      <p class="small" style="margin:10px 0 0">Email: ${esc(TPE.MAIL)}</p></div>`;
  } else {
    $('panel').innerHTML = `<div><div class="cmdhead"><b>${esc(L.exportHow)}</b><button id="cmdCopy">${esc(L.copy)}</button></div><pre>${esc(T0.cmd)}</pre></div>
      <div><b>${esc(L.samples)}</b> <span class="small">${esc(L.sampleNote)}</span><div class="sbtns">${T0.samples.map((s, i) => `<button data-s="${i}"><i class="dot ${s.st}"></i>${esc(s[lang])}${s.rtl ? '<span class="rtag">+RTL</span>' : ''}</button>`).join('')}</div>
      <p class="small" style="margin:10px 0 0">${esc(L.accepts)}: ${esc(T0.accept)}</p>${T0.beta ? `<p class="small betanote">${esc(L.beta)}</p>` : ''}</div>`;
    $('cmdCopy').addEventListener('click', e => copy(T0.cmd, e.currentTarget));
    $('panel').querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => loadSample(T0.samples[+b.dataset.s])));
    $('file').accept = T0.accept;
  }
}
// Switching tool starts clean: no text, no results. keep=true only when the user asked to move the current file over.
function setTab(id, keep) {
  tab = id; try { localStorage.setItem('tpe-tab', id); } catch (e) {}
  drawTabs();
  if (!keep) { $('src').value = ''; $('onlyBad').checked = false; raw = ''; origin = null; res = {tool:'', paths:[], sum:{}}; setRtl([]); }
}
function loadSample(s) {
  $('msg').textContent = '…';
  const get = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.text(); });
  Promise.all([get(s.f), ...(s.rtl || []).map(f => get('samples/rtl/' + f).then(text => ({name:f, text})))])
    .then(([txt, ...rtl]) => { $('src').value = txt; setRtl(rtl, true); run(txt, s); })
    .catch(() => { $('msg').textContent = 'Không tải được mẫu / Could not load sample'; });
}

// ---------- analysis ----------
function analyze(text) {
  if (!text.trim()) return {tool:'', paths:[], sum:{}};
  const active = toolOf(tab), order = ['vivado', 'tempus', 'genus', 'quartus', 'sta'];
  const own = (active.parsers || []).find(p => TPE.parsers[p].detect(text));
  if (!own) {
    // Another tool's report: warn instead of switching on the user's behalf.
    const other = order.find(p => TPE.parsers[p].detect(text)), owner = other && parserTool(other);
    return {tool:'', paths:[], sum:{}, mismatch: owner && owner.id !== tab ? owner : null};
  }
  const r = TPE.parsers[own].parse(text);
  r.paths.forEach(p => p.hints = TPE.rules.hints(p));
  r.paths.sort((a, b) => (a.slack ?? Infinity) - (b.slack ?? Infinity));
  return r;
}
function run(text, from) {
  raw = text; origin = from || null; res = analyze(text); render();
}

// ---------- render ----------
const fig = (v, l, cls) => v === '' ? '' : `<div class="fg ${cls || ''}"><span class="fl">${esc(l)}</span><b>${v}</b></div>`;
const cl = v => v == null || !isFinite(v) ? '' : v < 0 ? 'bad' : 'good';
const ns = v => v == null || !isFinite(v) ? '—' : fmt(v) + ' ns';
const hintText = (L, h) => L.H[h[0]](...h.slice(1));
// Verdict card: state colours the edge; title is short, sub holds the detail, chips list causes.
function setVerdict(state, title, sub, chips) {
  const v = $('verdict');
  v.className = 'verdict' + (state ? ' s-' + state : '');
  v.innerHTML = `<div class="vt">${esc(title)}</div>${sub ? `<div class="vs">${sub}</div>` : ''}${chips && chips.length ?
    `<div class="chips">${chips.map(([l, n, c]) => `<span class="chip ${c || ''}">${esc(l)}<b>${n}</b></span>`).join('')}</div>` : ''}`;
}

function render() {
  const L = t(), {paths, sum, tool} = res, out = $('out');
  rtlInfo();
  const meta = [sum.design, sum.device, sum.tool].filter(Boolean).join(' · ');
  const tnote = tool === 'quartus' && paths.length ? L.qnote : (tool === 'genus' || tool === 'tempus') && paths.length ? L.anote : '';
  $('note').textContent = [origin ? (origin.real ? L.note.real : L.note.demo) : '', meta, tnote].filter(Boolean).join(' ');
  $('msg').textContent = paths.length ? L.read(paths.length) : '';
  $('legend').innerHTML = `<span><i class="sw" style="background:var(--ink)"></i>${esc(L.lgLogic)}</span>` +
    (tool === 'vivado' ? `<span><i class="sw" style="background:var(--brick)"></i>${esc(L.lgRoute)}</span>` : '') +
    `<span><i class="sw" style="background:var(--clk)"></i>${esc(L.lgClk)}</span><span><i class="sw" style="border-left:2px dashed var(--ink)"></i>${esc(L.lgReq)}</span>`;

  const notes = [], figs = [];
  const fmaxFigs = (sum.fmax || []).map(f => {
    const tgt = paths.find(p => p.kind === 'setup' && p.srcClk === f.clk && p.dstClk === f.clk && p.req > 0 && Math.abs(p.req - 1) > 1e-6);
    return fig(f.mhz.toFixed(2) + ' MHz', L.fFmax(f.clk) + (tgt ? ' · ' + L.fTarget((1000 / tgt.req).toFixed(1)) : ''), tgt ? (f.mhz >= 1000 / tgt.req ? 'good' : 'bad') : '');
  });
  if (sum.mpw != null && sum.mpw < 0) notes.push(L.mpwNote);
  const drv = sum.drv || [], drvBad = drv.filter(d => d.slack < 0);
  const drvTypes = [...new Set(drvBad.map(d => d.check))];
  drvTypes.forEach(c => { const xs = drvBad.filter(d => d.check === c); figs.push(fig(String(xs.length), L.fDrv(c), 'bad')); });

  // corners (Quartus)
  const corners = (sum.corners || []).filter(c => c.check === 'Setup' || c.check === 'Hold');
  if (corners.length > 1) notes.push(L.corners + ': ' + corners.map(c => `${c.corner} ${c.check} ${fmt(c.slack)}`).join(' · '));

  $('legend').hidden = !paths.length;
  if (!paths.length) {
    out.innerHTML = ''; $('hot').innerHTML = '';
    if (drvBad.length) {
      setVerdict('warn', L.vDrv, esc(L.vDrvSub(drvBad.length)), drvTypes.map(c => [c, drvBad.filter(d => d.check === c).length, 'bad']));
      $('figs').innerHTML = figs.join('');
      out.innerHTML = `<div class="card" style="padding:16px 20px"><h2>${esc(L.drvT)}</h2><div style="overflow-x:auto"><table><thead><tr><th>${esc(L.pin)}</th><th>Check</th><th class="n">${esc(L.reqA)}</th><th class="n">${esc(L.act)}</th><th class="n">${esc(L.slack)}</th></tr></thead><tbody>${
        drvTypes.flatMap(c => drvBad.filter(d => d.check === c).sort((a, b) => a.slack - b.slack).slice(0, 15)).map(d => { const f = /fanout|capacitance_count/.test(d.check) ? v => String(Math.round(v)) : fmt; return `<tr><td><code>${esc(d.pin)}</code></td><td>${esc(d.check)}</td><td class="n">${f(d.req)}</td><td class="n">${f(d.act)}</td><td class="n">${f(d.slack)}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="small">${esc(L.drvNote)}</p></div>`;
    } else if (sum.wns != null) {
      setVerdict(sum.wns < 0 ? 'bad' : 'good', sum.wns < 0 ? L.vFailShort : L.vMet, esc(L.sumOnly));
      $('figs').innerHTML = [fig(ns(sum.wns), L.fWns, cl(sum.wns)), fig(ns(sum.tns), L.fTns, cl(sum.tns)), fig(ns(sum.whs), L.fWhs, cl(sum.whs)),
        sum.mpw != null ? fig(ns(sum.mpw), L.fMpw, cl(sum.mpw)) : '', ...fmaxFigs].join('');
    } else if (res.mismatch) {
      $('figs').innerHTML = '';
      const cur = toolOf(tab).name || L.otherT;
      setVerdict('warn', L.mmTitle(res.mismatch.name), esc(L.mmSub(res.mismatch.name, cur)) + `<div class="vact"><button class="primary" id="mmGo">${esc(L.mmBtn(res.mismatch.name))}</button></div>`);
      const target = res.mismatch.id;
      $('mmGo').addEventListener('click', () => { setTab(target, true); run($('src').value, origin); });
    } else { $('figs').innerHTML = ''; setVerdict('', raw.trim() ? L.none(toolOf(tab).name || L.otherT) : L.begin); }
    $('notes').innerHTML = notes.map(n => `<li>${esc(n)}</li>`).join('');
    return;
  }

  const mx = paths.filter(p => !p.min), mn = paths.filter(p => p.min);
  const mxF = mx.filter(p => p.slack < 0), mnF = mn.filter(p => p.slack < 0);
  const causes = {}; let watch = 0;
  paths.forEach(p => { const h = p.hints[0]; if (!h) return; if (h[0] === 'watch' || h[0] === 'tight') { watch++; return; } if (p.slack < 0) causes[h[0]] = (causes[h[0]] || 0) + 1; });
  const chips = Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([k, n]) => [L.L[k], n, 'bad']);
  const has = sum.wns != null && isFinite(sum.wns);
  const wns = has ? sum.wns : mx.length ? Math.min(...mx.map(p => p.slack ?? Infinity)) : null;
  const whs = sum.whs != null && isFinite(sum.whs) ? sum.whs : mn.length ? Math.min(...mn.map(p => p.slack ?? Infinity)) : null;
  const tns = sum.tns != null && isFinite(sum.tns) ? sum.tns : mxF.reduce((a, p) => a + p.slack, 0);
  const nosdc = mxF.length && mxF.every(p => p.hints[0] && p.hints[0][0] === 'nosdc');
  const fm = c => { const f = (sum.fmax || []).find(x => x.clk === c); return f ? f.mhz.toFixed(2) : ''; };
  const worst = mxF[0] ? esc(L.vWorst(fmt(mxF[0].slack))) + ` <code>${esc(mxF[0].dst)}</code>` : '';
  if (nosdc) setVerdict('bad', L.vNoSdc, esc(L.vNoSdcSub(fm(mxF[0].srcClk))));
  else if (sum.failEp) setVerdict('bad', L.vFailEp(sum.failEp, sum.totEp), worst + '<br>' + esc(L.vTns(fmt(tns))), chips);
  else if (mxF.length) setVerdict('bad', L.vFail(mxF.length, mx.length), worst, chips);
  else if (mnF.length) setVerdict('warn', L.vHold(mnF.length), '');
  else setVerdict(watch ? 'warn' : 'good', has ? L.vMet : L.vMetPaths(paths.length), has ? esc(L.vMetSub(fmt(wns), fmt(whs), sum.totEp)) : '', watch ? [[L.vWatch, watch, 'warn']] : []);
  $('figs').innerHTML = [fig(ns(wns), L.fWns, cl(wns)), fig(ns(tns), L.fTns, tns < 0 ? 'bad' : 'good'),
    sum.totEp ? fig(`${sum.failEp} / ${sum.totEp}`, L.fFail, sum.failEp ? 'bad' : 'good') : fig(`${mxF.length} / ${mx.length}`, L.fFailP, mxF.length ? 'bad' : 'good'),
    fig(ns(whs), L.fWhs, cl(whs)), sum.mpw != null ? fig(ns(sum.mpw), L.fMpw, cl(sum.mpw)) : '', ...fmaxFigs, ...figs].join('');
  $('notes').innerHTML = notes.map(n => `<li>${esc(n)}</li>`).join('');

  // hotspots
  const hs = hotspots(paths);
  const list = (title, arr) => arr.length ? `<div><h3>${esc(title)}</h3><ol>${arr.slice(0, 5).map(([k, n]) => `<li><code>${esc(k)}</code> <span>× ${n}</span></li>`).join('')}</ol></div>` : '';
  $('hot').innerHTML = hs.total > 1 && ((hs.src[0] || [])[1] > 1 || (hs.dst[0] || [])[1] > 1) ? `<div style="grid-column:1/-1"><h2 style="margin:0">${esc(L.hotT)}</h2><span class="small">${esc(L.hotNote(hs.failing, hs.total))}</span></div>` + list(L.hotSrc, hs.src) + list(L.hotDst, hs.dst) : '';

  // path sheet
  const all = paths.filter(p => !$('onlyBad').checked || (p.slack != null && p.slack < 0)), shown = all.slice(0, CAP);
  const scale = Math.max(0.001, ...shown.filter(p => !p.min && !p.shallow).map(p => Math.max(p.req || 0, (p.data || 0) + Math.max(0, -(p.skew || 0)) + (p.unc || 0)))) * 1.05;
  const w = x => (Math.max(0, x || 0) / scale * 100).toFixed(2) + '%';
  out.innerHTML = shown.length ? shown.map(p => pathHTML(p, L, w)).join('') + (all.length > CAP ? `<p class="small more">${esc(L.more(CAP, all.length))}</p>` : '')
    : `<p class="card" style="padding:18px 20px;margin:0">${esc(L.noFail)}</p>`;
}

function pathHTML(p, L, w) {
  const bad = p.slack != null && p.slack < 0;
  const ck = Math.max(0, -(p.skew || 0)) + (p.unc || 0);
  let bar;
  if (p.shallow) bar = `<p class="small">${esc(L.capS(fmt(p.arrival), fmt(p.required)))}</p>`;
  else if (p.min || p.data == null) bar = `<p class="small">${esc(L.minChk(fmt(p.data), fmt(p.req)))}</p>`;
  else {
    const cap = p.tool === 'quartus' ? L.capQ(fmt(p.data), fmt(p.skew), fmt(p.req)) : p.split ? L.cap(fmt(p.logic), fmt(p.route), fmt(ck), fmt(p.req)) : L.capA(fmt(p.data), fmt(ck), fmt(p.req));
    const segs = p.split ? `<i class="seg" style="left:0;width:${w(p.logic)};background:var(--ink)"></i><i class="seg" style="left:${w(p.logic)};width:${w(p.route)};background:var(--brick)"></i>`
      : `<i class="seg" style="left:0;width:${w(p.data)};background:${p.tool === 'quartus' ? 'var(--mute)' : 'var(--ink)'}"></i>`;
    bar = `<div class="bar" role="img" aria-label="${esc(cap)}">${segs}<i class="seg" style="left:${w(p.data)};width:${w(ck)};background:var(--clk)"></i>${p.req != null ? `<i class="req" style="left:${w(p.req)}"></i>` : ''}</div><div class="small">${esc(cap)}</div>`;
  }
  const cellTxt = Object.entries(p.cells).map(([k, v]) => `${k}×${v}`).join(' ');
  const clk = !p.dstClk || p.srcClk === p.dstClk ? p.srcClk : `${p.srcClk} → ${p.dstClk}`;
  const meta = [clk, p.levels != null ? `${p.levels} ${L.levels}` + (cellTxt ? ` (${cellTxt})` : '') : '', p.fo != null ? `${L.fo} ${p.fo}` : '', p.corner || p.view || ''].filter(Boolean).join(' · ');
  let det = '';
  if (p.steps.length) {
    const mods = byModule(p), tot = mods.reduce((a, m) => a + m.d, 0) || 1;
    det = `<details><summary>${esc(L.steps(p.steps.length))}</summary>
      <div class="small" style="margin-top:6px">${esc(L.byMod)}</div>
      <div class="mods">${mods.slice(0, 8).map(m => `<div class="mod"><code>${esc(m.m)}</code><span><i class="${m.m === 'routing' ? 'r' : ''}" style="width:${(m.d / tot * 100).toFixed(1)}%"></i></span><span class="n" style="text-align:right">${m.d.toFixed(2)} ns</span></div>`).join('')}</div>
      <div class="stepwrap"><table><thead><tr><th>${esc(L.stepT[0])}</th><th>${esc(L.stepT[1])}</th><th class="n">${esc(L.stepT[2])}</th><th class="n">${esc(L.stepT[3])}</th></tr></thead><tbody>${
        p.steps.slice(0, 150).map(s => `<tr><td><code>${esc(s.name)}</code>${s.loc ? ` <span class="small">${esc(s.loc)}</span>` : ''}</td><td>${esc(s.type || '')}</td><td class="n">${s.fo ?? ''}</td><td class="n">${s.delay != null ? s.delay.toFixed(3) : ''}</td></tr>`).join('')}</tbody></table></div></details>`;
  }
  return `<article class="path ${bad ? 'bad' : 'ok'}" data-pi="${res.paths.indexOf(p)}">
    <div class="sl"><b>${fmt(p.slack)}</b><span class="small">ns · ${esc(L.kind[p.kind])}</span></div>
    <div><div class="ends"><code>${esc(p.src)}</code><span class="small">→</span><code>${esc(p.dst)}</code></div>
      <div class="small">${esc(meta)}</div>${rtlChips(p, L)}${bar}${det}</div>
    <ul class="hints">${p.hints.length ? p.hints.map(h => `<li class="${h[0]}"><span class="tag2">${esc(L.L[h[0]])}</span>${esc(hintText(L, h))}</li>`).join('') : `<li class="none">${esc(L.ok)}</li>`}</ul></article>`;
}

// ---------- RTL source linking ----------
function setRtl(files, quiet) {
  rtlFiles = files; rtlIdx = files.length ? TPE.rtl.index(files) : null;
  res.paths.forEach(p => p.rtl = null);
  if (!quiet) render();
}
function rtlOf(p) { if (!rtlIdx) return []; if (!p.rtl) p.rtl = TPE.rtl.resolve(p, rtlIdx); return p.rtl; }
function rtlChips(p, L) {
  if (!rtlIdx) return '';
  const r = rtlOf(p);
  if (!r.length) return `<p class="small rnone">${esc(L.rtlNone)}</p>`;
  return `<div class="rchips">${r.map((x, i) => `<button class="rchip ${x.role}" data-rtl="${i}" title="${esc(x.from)}"><i>${esc(L.role[x.role])}</i><code>${esc(x.signal)}</code><span>${esc(x.file)}:${x.asg[0] || x.decl}</span></button>`).join('')}</div>`;
}
function rtlInfo() {
  const L = t();
  $('rtlClear').hidden = !rtlIdx;
  if (!rtlIdx) { $('rtlInfo').textContent = L.rtlHint; return; }
  const ok = res.paths.filter(p => rtlOf(p).length).length;
  $('rtlInfo').textContent = L.rtlInfo(rtlFiles.length, rtlIdx.modules.size, ok, res.paths.length);
}

// Viewer: report steps on the left, RTL with highlighted lines on the right.
let vState = null, vReturn = null;
function openViewer(pi, ei) {
  const p = res.paths[pi], r = rtlOf(p); if (!r.length) return;
  vState = {p, r, sel:ei || 0, file:r[ei || 0].file};
  vReturn = document.activeElement;
  $('viewer').hidden = false; document.body.classList.add('noscroll');
  drawViewer(); $('vClose').focus();
}
function closeViewer() { $('viewer').hidden = true; document.body.classList.remove('noscroll'); vState = null; if (vReturn) vReturn.focus(); }
function drawViewer() {
  const L = t(), {p, r, sel} = vState, cur = r[sel];
  $('vTitle').innerHTML = `<code>${esc(p.src)}</code> <span class="small">→</span> <code>${esc(p.dst)}</code>`;
  $('vSlack').textContent = `${fmt(p.slack)} ns · ${L.kind[p.kind]}`;
  $('vSlack').className = 'vslack ' + (p.slack != null && p.slack < 0 ? 'bad' : 'good');
  // left: the points of the path as the report lists them
  const pts = [p.src, ...p.steps.filter(s => s.k === 'cell').map(s => s.name), p.dst];
  const dly = [null, ...p.steps.filter(s => s.k === 'cell').map(s => s.delay), null];
  const which = n => { const k = TPE.rtl.keyOf(rtlIdx, n, p.tool); return k ? r.findIndex(x => x.key === k) : -1; };
  $('vSteps').innerHTML = pts.map((n, i) => {
    const k = which(n), role = i === 0 ? L.role.start : i === pts.length - 1 ? L.role.end : '';
    return `<li class="${k >= 0 ? 'mapped' : ''} ${k === sel ? 'on' : ''}">${k >= 0 ? `<button data-e="${k}">` : '<span>'}
      ${role ? `<i>${esc(role)}</i>` : ''}<code>${esc(n)}</code>${dly[i] != null ? `<span class="small">${dly[i].toFixed(3)} ns</span>` : ''}
      ${k >= 0 ? `<b>${esc(r[k].signal)}</b>` : `<em class="small">${esc(L.vNoMap)}</em>`}${k >= 0 ? '</button>' : '</span>'}</li>`;
  }).join('');
  $('vSteps').querySelectorAll('[data-e]').forEach(b => b.addEventListener('click', () => { vState.sel = +b.dataset.e; vState.file = r[vState.sel].file; drawViewer(); }));
  // right: file tabs and the source
  const files = [...new Set(r.map(x => x.file))];
  $('vFiles').innerHTML = files.map(f => `<button role="tab" aria-selected="${f === vState.file}" data-f="${esc(f)}">${esc(f)}</button>`).join('');
  $('vFiles').querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { vState.file = b.dataset.f; drawViewer(); }));
  const src = rtlFiles.find(f => f.name === vState.file);
  const here = r.filter(x => x.file === vState.file);
  const cls = new Map();
  here.forEach(x => { if (x.decl) cls.set(x.decl, (cls.get(x.decl) || '') + ' d'); x.asg.forEach(a => cls.set(a, (cls.get(a) || '') + ' a')); });
  if (cur.file === vState.file) { if (cur.decl) cls.set(cur.decl, cls.get(cur.decl) + ' s'); cur.asg.forEach(a => cls.set(a, cls.get(a) + ' s')); }
  const lines = src ? src.text.replace(/\r/g, '').split('\n') : [];
  $('vCode').innerHTML = lines.map((l, i) => `<div class="ln${cls.get(i + 1) || ''}" id="L${i + 1}"><span>${i + 1}</span><code>${esc(l) || ' '}</code></div>`).join('');
  $('vInfo').innerHTML = cur.file === vState.file
    ? `<b>${esc(cur.module)}.${esc(cur.signal)}</b> · ${esc(L.vDecl)} ${cur.decl ? `<a href="#" data-l="${cur.decl}">${cur.decl}</a>` : '—'} · ${esc(L.vAsg)} ${cur.asg.map(a => `<a href="#" data-l="${a}">${a}</a>`).join(', ') || '—'}`
    : '';
  $('vInfo').querySelectorAll('[data-l]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollLine(+a.dataset.l); }));
  const target = cur.file === vState.file ? (cur.asg[cur.asg.length - 1] || cur.decl) : (here[0] && (here[0].asg[0] || here[0].decl));
  if (target) scrollLine(target);
}
function scrollLine(n) {
  const el = $('vCode').querySelector('#L' + n); if (!el) return;
  const box = $('vCode'); box.scrollTop = Math.max(0, el.offsetTop - box.clientHeight / 3);
}
$('out').addEventListener('click', e => { const b = e.target.closest('[data-rtl]'); if (!b) return; openViewer(+b.closest('[data-pi]').dataset.pi, +b.dataset.rtl); });
$('vClose').addEventListener('click', closeViewer);
$('viewer').addEventListener('click', e => { if (e.target.id === 'viewer') closeViewer(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('viewer').hidden) closeViewer(); });
const readRtl = list => Promise.all([...list].filter(f => /\.(s?v|vh|svh|vhdl?)$/i.test(f.name)).map(f => f.text().then(text => ({name:f.name, text}))))
  .then(fs => { if (fs.length) setRtl([...rtlFiles.filter(o => !fs.some(n => n.name === o.name)), ...fs]); });
$('rtlFile').addEventListener('change', e => { readRtl(e.target.files); e.target.value = ''; });
$('rtlClear').addEventListener('click', () => setRtl([]));

// ---------- language, help, events ----------
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = t()[e.dataset.t]);
  $('lvi').setAttribute('aria-pressed', lang === 'vi'); $('len').setAttribute('aria-pressed', lang === 'en');
  document.querySelectorAll('#themes button').forEach(b => { const k = {auto:'thAuto', light:'thLight', dark:'thDark'}[b.dataset.th]; b.title = t()[k]; b.setAttribute('aria-label', t()[k]); });
  $('themes').setAttribute('aria-label', t().thLabel);
  $('mailAddr').textContent = TPE.MAIL; $('mailLink').href = mailto(t().helpSubj, t().helpBody);
  drawTabs(); render(); if (vState) drawViewer();
}
const setLang = l => { lang = l; try { localStorage.setItem('tpe-lang', l); } catch (e) {} applyLang(); };
$('lvi').addEventListener('click', () => setLang('vi')); $('len').addEventListener('click', () => setLang('en'));
$('helpBtn').addEventListener('click', e => { const b = $('helpBox'); b.hidden = !b.hidden; e.currentTarget.setAttribute('aria-expanded', !b.hidden); });
$('mailCopy').addEventListener('click', e => copy(TPE.MAIL, e.currentTarget));
$('go').addEventListener('click', () => run($('src').value, null));
$('clear').addEventListener('click', () => { $('src').value = ''; rtlFiles = []; rtlIdx = null; run('', null); $('src').focus(); });
$('onlyBad').addEventListener('change', render);
const readFile = f => { if (!f) return; const r = new FileReader(); r.onload = () => { $('src').value = r.result; run(r.result, null); }; r.readAsText(f); };
$('file').addEventListener('change', e => { readFile(e.target.files[0]); e.target.value = ''; });
const d = $('drop');
d.addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); });
d.addEventListener('dragleave', () => d.classList.remove('over'));
d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); const fs = [...e.dataTransfer.files], hdl = fs.filter(f => /\.(s?v|vh|svh|vhdl?)$/i.test(f.name)); if (hdl.length) readRtl(hdl); const rep = fs.find(f => !hdl.includes(f)); if (rep) readFile(rep); });

// Theme: auto follows the viewer or the system; light and dark are fixed by the user.
function applyTheme() {
  const r = document.documentElement;
  // Our own attribute: the claude.ai viewer rewrites data-theme, so it cannot be used for a manual choice.
  if (theme === 'auto') r.removeAttribute('data-tpe-theme'); else r.setAttribute('data-tpe-theme', theme);
  document.querySelectorAll('#themes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.th === theme));
}
document.querySelectorAll('#themes button').forEach(b => b.addEventListener('click', () => { theme = b.dataset.th; try { localStorage.setItem('tpe-theme', theme); } catch (e) {} applyTheme(); }));
applyTheme();
applyLang();
}
