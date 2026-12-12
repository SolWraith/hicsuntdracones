/* Hic Sunt Dracones - creature e tabelle incontri (logica pura, nessun accesso al DOM).
   Dati: window.DH_CREATURE (data/creature.js, generato da tools/build_creature.py).
   Il filtro riproduce quello della macro MapTool "Process - Selezione Creature Form":
   - dentro ogni categoria le opzioni scelte sono in OR; tra categorie è un AND;
   - un valore "Qualsiasi" nel database vale per ogni scelta (tranne che per i Sottotipi e lo Speciale);
   - se una categoria non è su "Qualsiasi" e non ha nessuna opzione scelta, non passa nessuna creatura;
   - il confronto è sui singoli valori separati da virgola ("Foresta, Pianura" = due valori). */
(function (root) {
  'use strict';
  const dati = () => (typeof module !== 'undefined' && module.exports ? global.DH_CREATURE : root.DH_CREATURE);
  let CACHE = null;
  const tk = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

  /** Tutte le creature come oggetti (calcolate una volta sola) */
  function tutte() {
    if (CACHE) return CACHE;
    const D = dati(), c = D.campi;
    CACHE = D.r.map((r, i) => {
      const o = {}; c.forEach((k, j) => { o[k] = r[j]; });
      return { idx: i, src: o.src, ID: Number(o.ID) || 0, EN: o.ENName, Nome: o.Nome, GS: o.GS, Al: o.Allineamento, Tipo: o.Tipo, Sott: o.Sottotipi,
        Taglia: o.Taglia, Terreno: o.Terreno, Clima: o.Clima, Piano: o.Piano, Org: o.Organizzazione, Spec: o.Speciale, RM: o.RM };
    });
    CACHE.forEach(x => { x._t = { GS: tk(x.GS), Al: tk(x.Al), Tipo: tk(x.Tipo), Sott: tk(x.Sott), Taglia: tk(x.Taglia), Terreno: tk(x.Terreno), Clima: tk(x.Clima), Piano: tk(x.Piano), Spec: tk(x.Spec) }; });
    return CACHE;
  }

  /** Pesi predefiniti per tipo di creatura (frequenza relativa nella tabella degli incontri; 0 = mai) */
  function pesiBase() {
    return { 'Aberrazione': 3, 'Animale': 10, 'Bestia Magica': 6, 'Costrutto': 1, 'Drago': 1, 'Esterno': 2, 'Folletto': 3, 'Melma': 2,
      'Non Morto': 4, 'Parassita': 8, 'Umanoide': 7, 'Umanoide Mostruoso': 5, 'Vegetale': 9 };
  }
  /** Parametri predefiniti (gli stessi del form MapTool) */
  function parametriBase() {
    return { fonti: [0, 1, 2, 3, 4, 5], gsQ: false, gsMin: 1, gsMax: 0, frac: [], escVar: true,
      terrQ: false, terr: ['Foresta'], climaQ: false, clima: ['Temperato'], pianoQ: false, piano: ['Piano Materiale'],
      tagliaQ: true, taglia: [], alQ: true, al: [], tipoQ: true, tipo: [], sottQ: true, sott: [], spec: [],
      nomiEn: false, tabella: true, pesi: pesiBase() };
  }

  function gruppo(L, campo, q, sel, conQualsiasi) {
    if (q) return L;
    if (!sel || !sel.length) return [];
    const s = new Set(sel); if (conQualsiasi) s.add('Qualsiasi');
    return L.filter(c => c._t[campo].some(t => s.has(t)));
  }

  /** Elenco delle creature che rispettano i parametri, in ordine di ID (come nel libro) */
  function filtra(p) {
    p = Object.assign(parametriBase(), p || {});
    const fonti = (p.fonti && p.fonti.length) ? p.fonti : [0]; // come la macro: senza fonti si usa il Bestiario
    const fs = new Set(fonti);
    let L = tutte().filter(c => fs.has(c.src));
    if (!p.gsQ) {
      const mn = Math.floor(Number(p.gsMin)) || 0, mx = Math.floor(Number(p.gsMax)) || 0, ok = new Set();
      if (mn >= 1 && mn >= mx) ok.add(String(mn));
      if (mn >= 0 && mn < mx) for (let i = mn; i <= mx; i++) ok.add(String(i));
      if (!p.escVar) ok.add('Variabile');
      (p.frac || []).forEach(f => ok.add(f));
      L = L.filter(c => c._t.GS.some(t => ok.has(t)));
    }
    L = gruppo(L, 'Terreno', p.terrQ, p.terr, true);
    L = gruppo(L, 'Clima', p.climaQ, p.clima, true);
    L = gruppo(L, 'Piano', p.pianoQ, p.piano, true);
    L = gruppo(L, 'Al', p.alQ, p.al, true);
    L = gruppo(L, 'Taglia', p.tagliaQ, p.taglia, true);
    L = gruppo(L, 'Tipo', p.tipoQ, p.tipo, true);
    L = gruppo(L, 'Sott', p.sottQ, p.sott, false);
    if (p.spec && p.spec.length) { const s = new Set(p.spec); L = L.filter(c => c._t.Spec.some(t => s.has(t))); }
    return L.slice().sort((a, b) => a.ID - b.ID || a.idx - b.idx);
  }

  // ---- accenti: vocale + apostrofo non seguito da lettera = vocale accentata; gli altri apostrofi diventano ’ ----
  const PAT = /([A-Za-zÀ-ÿ]+)'(?![A-Za-zÀ-ÿ])/g;
  function accenti(s) {
    return String(s).replace(PAT, (m, w) => {
      const u = w[w.length - 1], l = u.toLowerCase();
      if ('aeiou'.indexOf(l) < 0) return m;
      const acuto = ['che', 'ne', 'se', 'perche', 'poiche', 'affinche', 'finche', 'anziche', 'benche', 'scimpanze'].indexOf(w.toLowerCase()) >= 0;
      const x = acuto && l === 'e' ? 'é' : { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù' }[l];
      return w.slice(0, -1) + (u === l ? x : x.toUpperCase());
    }).replace(/'/g, '’');
  }

  // ---- Organizzazione: interprete del piccolo linguaggio di macro MapTool usato nei dati ----
  // Blocchi: [r: espr] mostra, [h: espr] nasconde; opzioni dopo la r/h: count(N) ripete N volte, if(cond) esegue solo se vera.
  // Espressioni: numeri, dadi NdM, stringhe '...', variabili, assegnazioni, + - * /, confronti, && ||, floor/ceil/round/max/min/if.
  function token(s) {
    const T = [], re = /\s*(?:(\d+d\d+)|(\d+(?:\.\d+)?)|'((?:[^']|\\')*)'|"([^"]*)"|([A-Za-z_]\w*)|(==|!=|<=|>=|&&|\|\||[-+*\/(),<>=!]))/y;
    let m, i = 0;
    while (i < s.length) {
      if (/^\s*$/.test(s.slice(i))) break;
      re.lastIndex = i; m = re.exec(s);
      if (!m) throw new Error('simbolo non riconosciuto: ' + s.slice(i, i + 12));
      i = re.lastIndex;
      if (m[1]) T.push({ t: 'd', v: m[1] }); else if (m[2]) T.push({ t: 'n', v: Number(m[2]) });
      else if (m[3] !== undefined) T.push({ t: 's', v: m[3] }); else if (m[4] !== undefined) T.push({ t: 's', v: m[4] });
      else if (m[5]) T.push({ t: 'i', v: m[5] }); else T.push({ t: 'o', v: m[6] });
    }
    return T;
  }
  function valuta(s, vars, rng) {
    const m = /^\s*([A-Za-z_]\w*)\s*=(?!=)\s*([\s\S]*)$/.exec(s);
    if (m) { const v = calcola(m[2], vars, rng); vars[m[1]] = v; return v; }
    return calcola(s, vars, rng);
  }
  const vero = v => v !== 0 && v !== '' && v !== false && v != null;
  function calcola(src, vars, rng) {
    const T = token(src); let p = 0;
    const peek = () => T[p], next = () => T[p++];
    const op = o => { const t = T[p]; if (t && t.t === 'o' && t.v === o) { p++; return true; } return false; };
    const tira = d => { const [n, f] = d.split('d').map(Number); let r = 0; for (let k = 0; k < n; k++) r += 1 + Math.floor(rng() * f); return r; };
    const num = v => { const x = Number(v); if (isNaN(x)) throw new Error('numero atteso'); return x; };
    function primario() {
      const t = next(); if (!t) throw new Error('espressione incompleta');
      if (t.t === 'n') return t.v;
      if (t.t === 'd') return tira(t.v);
      if (t.t === 's') return t.v;
      if (t.t === 'o' && t.v === '(') { const v = o(); if (!op(')')) throw new Error('manca )'); return v; }
      if (t.t === 'o' && t.v === '-') return -num(primario());
      if (t.t === 'i') {
        if (op('(')) {
          const a = []; if (!op(')')) { do { a.push(o()); } while (op(',')); if (!op(')')) throw new Error('manca )'); }
          switch (t.v) {
            case 'floor': return Math.floor(num(a[0])); case 'ceil': return Math.ceil(num(a[0])); case 'round': return Math.round(num(a[0]));
            case 'max': return Math.max.apply(null, a.map(num)); case 'min': return Math.min.apply(null, a.map(num));
            case 'if': return vero(a[0]) ? a[1] : (a.length > 2 ? a[2] : 0);
            default: throw new Error('funzione sconosciuta: ' + t.v);
          }
        }
        if (!(t.v in vars)) { vars.__mancanti = (vars.__mancanti || []).concat(t.v); return 0; } // variabile mai definita (refuso nei dati): vale 0
        return vars[t.v];
      }
      throw new Error('simbolo inatteso');
    }
    function mul() { let a = primario(); for (;;) { if (op('*')) a = num(a) * num(primario()); else if (op('/')) a = num(a) / num(primario()); else return a; } }
    function add() {
      let a = mul();
      for (;;) {
        if (op('+')) { const b = mul(); a = (typeof a === 'string' || typeof b === 'string') ? String(a) + String(b) : a + b; }
        else if (op('-')) a = num(a) - num(mul()); else return a;
      }
    }
    function cmp() {
      const a = add(), t = peek();
      if (t && t.t === 'o' && ['==', '!=', '<=', '>=', '<', '>'].indexOf(t.v) >= 0) {
        p++; const b = add(), str = typeof a === 'string' || typeof b === 'string', x = str ? String(a) : num(a), y = str ? String(b) : num(b);
        return (t.v === '==' ? x === y : t.v === '!=' ? x !== y : t.v === '<=' ? x <= y : t.v === '>=' ? x >= y : t.v === '<' ? x < y : x > y) ? 1 : 0;
      }
      return a;
    }
    function e() { let a = cmp(); while (op('&&')) { const b = cmp(); a = vero(a) && vero(b) ? 1 : 0; } return a; }
    function o() { let a = e(); while (op('||')) { const b = e(); a = vero(a) || vero(b) ? 1 : 0; } return a; }
    const r = o(); if (p < T.length) throw new Error('simboli in più: ' + T[p].v);
    return r;
  }
  function spezza(s) { // divide al livello più esterno delle parentesi
    const out = []; let d = 0, cur = '';
    for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out;
  }
  function ramiIf(s) { // divide al ; fuori da apici e parentesi; un ; finale non crea un ramo vuoto
    const out = []; let d = 0, q = '', cur = '';
    for (const ch of s) {
      if (q) { if (ch === q) q = ''; cur += ch; continue; }
      if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
      if (ch === '(') d++; if (ch === ')') d--;
      if (ch === ';' && d === 0) { out.push(cur); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out.length ? out : [''];
  }
  /** Valuta l'Organizzazione di una creatura (tira i dadi) e restituisce il testo finale. Se una macro non è comprensibile lascia "?" */
  function valutaOrg(src, rng) {
    rng = rng || Math.random;
    const vars = { SingPlurA: 'a', SingPlurE: 'e', SingPlurI: 'i', SingPlurO: 'o', Aacc: "a'", Eacc: "e'", Iacc: "i'", Oacc: "o'", Uacc: "u'" };
    let out = '', i = 0, errori = 0;
    while (i < src.length) {
      const a = src.indexOf('[', i);
      if (a < 0) { out += src.slice(i); break; }
      out += src.slice(i, a);
      const b = src.indexOf(']', a);
      if (b < 0) { out += src.slice(a); break; }
      try {
        const txt = src.slice(a + 1, b), c = txt.indexOf(':');
        if (c < 0) throw new Error('manca :');
        const parti = spezza(txt.slice(0, c)), corpo = txt.slice(c + 1);
        let mostra = parti[0].trim() === 'r', conta = 1, cond = null;
        parti.slice(1).forEach(x => {
          x = x.trim(); let m;
          if ((m = /^count\(([\s\S]+)\)$/.exec(x))) conta = Math.max(0, Math.floor(Number(calcola(m[1], vars, rng))) || 0);
          else if ((m = /^if\(([\s\S]*)\)$/.exec(x))) cond = m[1]; else throw new Error('opzione sconosciuta');
        });
        // "[r, if(cond): A; B]" = A se vera, altrimenti B (il ; separa i due rami)
        const rami = cond === null ? [corpo] : ramiIf(corpo);
        const ramo = cond === null ? corpo : (vero(calcola(cond, vars, rng)) ? rami[0] : (rami.length > 1 ? rami[1] : null));
        if (ramo !== null) {
          const R = []; for (let k = 0; k < conta; k++) R.push(valuta(ramo, vars, rng));
          if (mostra) out += R.join(', ');
        }
      } catch (err) { errori++; out += src.slice(a + 1, b).replace(/^[^:]*:\s*/, '').trim(); }
      i = b + 1;
    }
    return { testo: accenti(out), errori, mancanti: vars.__mancanti || [] };
  }

  // ---- tabella degli incontri ----
  /** Dado della tabella in base al numero di voci: fino a 20 -> d100; fino a 200 -> d1000; fino a 2000 -> d10000; e così via */
  function dadoAuto(n) { let S = 100; while (n > S / 5) S *= 10; return S; }
  /** Sceglie le creature della lista che entrano nella tabella: sono escluse le voci "archetipo senza creatura di base" (nome con "(Archetipo)"),
   *  quelle di un tipo non presente tra i pesi e quelle di un tipo con peso 0. Il GS variabile non esclude nulla. Ogni creatura ha il peso del suo tipo. */
  function vociTabella(lista, pesi) {
    pesi = pesi || pesiBase();
    const voci = [], archetipi = [], senzaTipo = [], zero = [];
    lista.forEach(c => {
      if (c.Nome.indexOf('(Archetipo)') >= 0) { archetipi.push(c); return; }
      const p = pesi[c.Tipo];
      if (p === undefined) { senzaTipo.push(c); return; }
      if (!(p > 0)) { zero.push(c); return; }
      voci.push({ k: c.idx, peso: Number(p), c });
    });
    return { voci, archetipi, senzaTipo, zero };
  }
  /** voci: [{k, peso}] (peso > 0). Restituisce {dado, righe:[{k, da, a, n}]}.
   *  Le facce del dado sono assegnate in proporzione ai pesi; ogni voce ne ha almeno una e il totale è esattamente il dado (resti ai più grandi). */
  function tabella(voci) {
    const att = voci.filter(v => v.peso > 0 && isFinite(v.peso)), S = dadoAuto(att.length);
    if (!att.length) return { dado: S, righe: [] };
    const W = att.reduce((s, v) => s + v.peso, 0), q = att.map(v => v.peso * S / W), n = q.map(x => Math.max(1, Math.floor(x + 1e-9)));
    let tot = n.reduce((s, x) => s + x, 0);
    while (tot < S) { let b = 0, bd = -Infinity; n.forEach((x, i) => { const d = q[i] - x; if (d > bd) { bd = d; b = i; } }); n[b]++; tot++; }
    while (tot > S) { let b = -1, bd = -Infinity; n.forEach((x, i) => { const d = x - q[i]; if (x > 1 && d > bd) { bd = d; b = i; } }); if (b < 0) break; n[b]--; tot--; }
    let da = 1; const righe = att.map((v, i) => { const r = { k: v.k, da, a: da + n[i] - 1, n: n[i] }; da += n[i]; return r; });
    return { dado: S, righe };
  }

  const API = { tutte, parametriBase, pesiBase, filtra, valutaOrg, vociTabella, tabella, dadoAuto, accenti, opzioni: () => dati().opz, fonti: () => dati().fonti };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.HicCreature = API;
})(typeof window !== 'undefined' ? window : globalThis);
