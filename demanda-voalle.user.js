// ==UserScript==
// @name         Gerador de demanda Voalle (painel no chat)
// @namespace    demanda-voalle
// @version      0.1.0
// @description  Lê protocolo, documento e telefone do atendimento aberto e monta o texto de demanda para o Voalle.
// @match        *://*/*
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  // ---- Seletores confirmados pelo print do DevTools ----
  const SEL = {
    root: '.talk-customer-info',
    name: '.talk-customer-info-name',
    protocol: '.talk-customer-info-tracking-number',
    document: '.talk-customer-info-document-number',
  };
  // ---- Rótulos do painel "Informações" (lado direito). Busca por texto, não por classe ----
  const LABEL_PHONE = ['WhatsApp prioritário', 'Telefone prioritário', 'SMS prioritário'];

  const PLATFORMS = ['WPP', 'Telefone', 'Instagram', 'Facebook', 'E-mail', 'Chat site'];
  const DEFAULT_PRESETS = [
    'Cliente relata lentidão na conexão.',
    'Cliente relata lentidão apenas em seu celular ao enviar mensagens.',
    'Cliente relata estar sem conexão.',
    'Cliente relata quedas constantes na conexão.',
    'Cliente solicita troca de endereço.',
    'Cliente solicita troca de senha do Wi-Fi.',
    'Cliente solicita segunda via de boleto.',
  ];

  const store = {
    get: (k, d) => { try { return GM_getValue(k, d); } catch { return d; } },
    set: (k, v) => { try { GM_setValue(k, v); } catch {} },
  };

  // ---------- leitura da página (funções puras sobre texto) ----------
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

  function parseProtocol(s) {
    const m = s.match(/(\d{10,20})/);
    return m ? m[1] : '';
  }
  function parseDocument(s) {
    const m = s.match(/(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{11}|\d{14})/);
    return m ? m[1] : '';
  }
  function fmtPhone(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return '';
  }

  // Acha o valor ao lado de um rótulo exato no painel de informações.
  function valueByLabel(labels) {
    const all = document.querySelectorAll('div, span, label, dt, p, strong, b');
    for (const label of labels) {
      for (const el of all) {
        if (el.children.length || txt(el) !== label) continue;
        // tenta o próximo irmão, depois o texto do pai sem o rótulo
        let v = txt(el.nextElementSibling);
        if (!v && el.parentElement) v = txt(el.parentElement).replace(label, '').trim();
        const phone = fmtPhone(v);
        if (phone) return phone;
      }
    }
    return '';
  }

  function readTalk() {
    if (!document.querySelector(SEL.root)) return null;
    return {
      name: txt(document.querySelector(SEL.name)),
      protocol: parseProtocol(txt(document.querySelector(SEL.protocol))),
      document: parseDocument(txt(document.querySelector(SEL.document))),
      phone: valueByLabel(LABEL_PHONE),
    };
  }

  function buildText(f) {
    const prot = f.protocol ? `${f.protocol} (${f.platform})` : `(${f.platform})`;
    return [
      'Atendimento PipeRun',
      `Demanda: ${f.demand.trim().replace(/\s+/g, ' ')}`,
      `Protocolo: ${prot}`,
      `Contato: ${f.phone}`,
      `Contrato: ${f.contract}`,
    ].join('\n');
  }

  // ---------- UI em shadow DOM (não briga com o CSS da plataforma) ----------
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;display:none';
  const sh = host.attachShadow({ mode: 'open' });
  sh.innerHTML = `
<style>
*{box-sizing:border-box;font-family:system-ui,sans-serif}
#fab{background:#c8371e;color:#fff;border:0;border-radius:24px;padding:12px 18px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px #0004}
#pan{display:none;width:380px;max-height:80vh;overflow:auto;background:#fff;color:#1a1816;border:1px solid #d3cec6;border-radius:8px;padding:14px;box-shadow:0 8px 30px #0005;margin-bottom:10px}
#pan.open{display:block}
h3{margin:0 0 6px;font-size:16px}
.who{font-size:13px;color:#6b655d;margin-bottom:8px}
label{display:block;font-size:12px;font-weight:600;margin:8px 0 3px}
input,select,textarea{width:100%;font-size:14px;padding:7px 9px;border:1px solid #d3cec6;border-radius:4px;background:#fff;color:#1a1816}
textarea{resize:vertical}
.row{display:grid;grid-template-columns:1fr 110px;gap:8px}
.chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}
.chips button{border:1px solid #d3cec6;background:#fff;border-radius:14px;padding:4px 9px;font-size:12px;cursor:pointer}
.chips button:hover{border-color:#c8371e;color:#c8371e}
.chips .x{border-style:dashed;color:#6b655d}
pre{white-space:pre-wrap;background:#fbe9e5;border-left:3px solid #c8371e;padding:9px;font-size:13px;margin:10px 0 0;border-radius:4px}
.btns{display:flex;gap:6px;margin-top:10px}
.btns button{flex:1;border:0;border-radius:4px;padding:9px;font-weight:700;cursor:pointer}
#copy{background:#c8371e;color:#fff}
#reread{background:#eee}
#ok{font-size:12px;color:#c8371e;min-height:16px;margin-top:6px}
</style>
<div id="pan">
  <h3>Demanda Voalle</h3>
  <div class="who" id="who"></div>
  <label for="dem">Demanda</label>
  <textarea id="dem" rows="2"></textarea>
  <div class="chips" id="chips"></div>
  <div class="row">
    <div><label for="prot">Protocolo</label><input id="prot"></div>
    <div><label for="plat">Plataforma</label><select id="plat">${PLATFORMS.map(p => `<option>${p}</option>`).join('')}</select></div>
  </div>
  <label for="cont">Contato</label><input id="cont">
  <label for="ctr">Contrato <span style="font-weight:400;color:#6b655d" id="ctrhint"></span></label><input id="ctr" inputmode="numeric">
  <pre id="out"></pre>
  <div class="btns"><button id="reread" title="Ler a tela de novo">Reler tela</button><button id="copy">Copiar</button></div>
  <div id="ok"></div>
</div>
<button id="fab">Demanda</button>`;
  const $ = (id) => sh.getElementById(id);

  let presets = store.get('presets', DEFAULT_PRESETS);
  let currentProtocol = '';
  let currentDoc = '';
  $('plat').value = store.get('platform', 'WPP');

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function drawChips() {
    $('chips').innerHTML =
      presets.map((p, i) => `<button data-i="${i}" title="Clique usa · Shift+clique remove">${esc(p.replace(/^Cliente (relata|solicita) /, '').replace(/\.$/, ''))}</button>`).join('') +
      '<button class="x" id="addp">+ salvar atual</button>';
  }

  function fields() {
    return { demand: $('dem').value, protocol: $('prot').value.trim(), platform: $('plat').value, phone: $('cont').value.trim(), contract: $('ctr').value.trim() };
  }
  function render() { $('out').textContent = buildText(fields()); }

  // Contrato fica guardado por CPF: cliente que volta já vem preenchido.
  function contractMap() { return store.get('contracts', {}); }

  function fillFromPage(force) {
    const t = readTalk();
    if (!t) return;
    const changed = t.protocol && t.protocol !== currentProtocol;
    if (changed || force) {
      currentProtocol = t.protocol;
      currentDoc = t.document;
      $('prot').value = t.protocol;
      if (t.phone) $('cont').value = t.phone;
      const saved = t.document ? contractMap()[t.document] : '';
      $('ctr').value = saved || '';
      $('ctrhint').textContent = saved ? '(lembrado deste CPF)' : t.document ? `(buscar no Voalle: ${t.document})` : '';
      if (changed) { $('dem').value = ''; $('ok').textContent = ''; }
      $('who').textContent = [t.name, t.document].filter(Boolean).join(' · ');
      render();
    } else if (!$('cont').value && t.phone) {
      $('cont').value = t.phone; // painel da direita às vezes carrega depois
      render();
    }
  }

  $('fab').addEventListener('click', () => { $('pan').classList.toggle('open'); fillFromPage(false); if ($('pan').classList.contains('open')) $('dem').focus(); });
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'addp') { const t = $('dem').value.trim(); if (t && !presets.includes(t)) { presets.push(t); store.set('presets', presets); drawChips(); } return; }
    const i = +b.dataset.i;
    if (e.shiftKey) { presets.splice(i, 1); store.set('presets', presets); drawChips(); return; }
    $('dem').value = presets[i]; render();
  });
  ['dem', 'prot', 'cont', 'ctr'].forEach((id) => $(id).addEventListener('input', render));
  $('cont').addEventListener('blur', () => { const p = fmtPhone($('cont').value); if (p) $('cont').value = p; render(); });
  $('plat').addEventListener('change', () => { store.set('platform', $('plat').value); render(); });
  $('reread').addEventListener('click', () => fillFromPage(true));
  $('copy').addEventListener('click', () => {
    const f = fields();
    const missing = [['demand', 'Demanda'], ['protocol', 'Protocolo'], ['phone', 'Contato'], ['contract', 'Contrato']].filter(([k]) => !f[k].trim()).map((x) => x[1]);
    if (currentDoc && f.contract) { const m = contractMap(); m[currentDoc] = f.contract; store.set('contracts', m); }
    GM_setClipboard(buildText(f), 'text');
    $('ok').textContent = missing.length ? `Copiado, faltando: ${missing.join(', ')}.` : 'Copiado. Cole no Voalle.';
  });
  sh.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('copy').click(); } });

  drawChips();
  render();
  document.documentElement.appendChild(host);

  // A plataforma é SPA: vigia troca de atendimento sem recarregar a página.
  let tick = 0;
  const obs = new MutationObserver(() => {
    if (tick) return;
    tick = setTimeout(() => {
      tick = 0;
      const on = !!document.querySelector(SEL.root);
      host.style.display = on ? 'block' : 'none';
      if (on) fillFromPage(false);
    }, 400);
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
})();
