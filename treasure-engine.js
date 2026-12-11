/* Hic Sunt Dracones - motore di generazione del tesoro
 * Conversione della macro MapTool "Esperienza Pathfinder E Tesoro".
 * Logica pura: nessun accesso a DOM o storage, così si può testare da solo.
 */
(function (root) {
  'use strict';

  // Scala dei GS: indice 0..4 = frazioni, poi 1, 2, 3, ...
  const MAX_MOLTIPLICATORE = 20;
  const FRAZIONI = ['1/8', '1/6', '1/4', '1/3', '1/2'];
  const XP_FRAZ = [50, 65, 100, 135, 200];
  const TESORO_FRAZ = [35, 45, 65, 85, 130];
  const DIVISORE_FRAZ = [8, 6, 4, 3, 2];

  const TESORO_PER_GS = [
    260, 550, 800, 1150, 1550, 2000, 2600, 3350, 4250, 5450, 7000, 9000, 11600,
    15000, 19500, 25000, 32000, 41000, 53000, 67000, 84000, 105000, 132000,
    165000, 208000
  ]; // indice 0 = GS 1 ... indice 24 = GS 25

  /** Legge un GS scritto dall'utente ("7", "1/3") -> { intero, frazione } */
  function interpretaGS(testo) {
    const t = String(testo).trim().replace(/\s+/g, '');
    const i = FRAZIONI.indexOf(t);
    if (i !== -1) return { gs: 1, frazione: i + 1, etichetta: FRAZIONI[i] };
    const n = Math.floor(Number(t.replace(',', '.')));
    const gs = Number.isFinite(n) ? Math.min(Math.max(n, 1), 60) : 1;
    return { gs: gs, frazione: 0, etichetta: String(gs) };
  }

  /** Passo successivo/precedente sulla scala dei GS (per i bottoni - e +) */
  function scalaGS(etichetta, passo) {
    const scala = FRAZIONI.concat(Array.from({ length: 60 }, (_, k) => String(k + 1)));
    let i = scala.indexOf(interpretaGS(etichetta).etichetta);
    i = Math.min(Math.max(i + passo, 0), scala.length - 1);
    return scala[i];
  }

  function esperienzaPerGS(gs) {
    if (gs === 1) return 400;
    if (gs === 2) return 600;
    if (gs === 3) return 800;
    const molt = Math.pow(2, Math.floor(gs / 2) - 1);
    return (gs % 2 === 0 ? 600 : 800) * molt;
  }

  function valoreTesoroPerGS(gs) {
    if (gs <= 25) return TESORO_PER_GS[gs - 1];
    return Math.ceil((208000 * Math.pow(1.2, gs - 25)) / 1000) * 1000;
  }

  function formatta(n) { return String(n).replace('.', ','); }

  /**
   * opzioni: { gs: "7" | "1/3", partecipanti, moltiplicatore, rng? }
   * rng: funzione che restituisce un numero in [0,1) (utile per i test)
   */
  function generaTesoro(opzioni) {
    const rng = opzioni.rng || Math.random;
    const tira = (n, facce) => { // somma di n dadi a "facce" facce
      let s = 0;
      for (let k = 0; k < n; k++) s += Math.floor(rng() * facce) + 1;
      return s;
    };
    const d = (facce) => tira(1, facce);

    const g = interpretaGS(opzioni.gs);
    const GS = g.gs;
    const fr = g.frazione; // 0 = intero, 1..5 = frazione
    const part = Math.max(Math.floor(Number(opzioni.partecipanti)) || 1, 1);
    const molt = Math.min(Math.max(Math.floor(Number(opzioni.moltiplicatore)) || 1, 1), MAX_MOLTIPLICATORE);
    const dividi = (x) => Math.floor(x / DIVISORE_FRAZ[fr - 1]);

    // Esperienza e valore del tesoro
    const esperienza = fr ? XP_FRAZ[fr - 1] : esperienzaPerGS(GS);
    const valBase = fr ? TESORO_FRAZ[fr - 1] : valoreTesoroPerGS(GS);

    // Monete
    let monete = tira(1, Math.floor(valBase / 2) * 100 * molt + 1) - 1;
    if (d(100) <= 15 - Math.floor(GS / 2)) monete = 0;
    let mp = 0, mo = 0, ma = 0;
    if (monete >= 1000) {
      mp = tira(1, Math.floor(monete / 1000) + 1) - 1;
      monete -= mp * 1000;
    }
    if (monete >= 100) {
      const f = Math.floor(monete / 100);
      mo = Math.max(d(f), d(f));
      monete -= mo * 100;
    }
    if (monete >= 10) {
      const f = Math.floor(monete / 10);
      ma = Math.max(d(f), d(f), d(f));
      monete -= ma * 10;
    }
    const mr = monete;

    // Beni (gemme / oggetti d'arte)
    let beni = '';
    let dadoBeni = 0;
    const gemOggArt = GS * molt + d(20);
    const gradoOggArt = 20 + Math.ceil(GS / 2);
    if (gemOggArt >= 20) dadoBeni = d(100);
    if (dadoBeni >= 1) beni = 'gemme';
    if (dadoBeni >= 46 && gemOggArt >= gradoOggArt) beni = 'arte';
    if (dadoBeni >= 81 && gemOggArt >= gradoOggArt) beni = 'entrambi';

    let gemme = tira(1, Math.max(GS - 2, 1) * molt);
    let oggArte = tira(1, Math.max(Math.floor(GS / 2), 1) * molt);
    if (fr) { gemme = dividi(gemme); oggArte = dividi(oggArte); }
    if (beni !== 'gemme' && beni !== 'entrambi') gemme = 0;
    if (beni !== 'arte' && beni !== 'entrambi') oggArte = 0;

    // Oggetti (comuni / magici)
    let categoria = '';
    const oggComMagi = GS + d(10);
    if (oggComMagi >= 5) categoria = 'comuni';
    if (oggComMagi >= 11) categoria = 'minori';
    if (oggComMagi >= 18) categoria = 'medi';
    if (oggComMagi >= 24) categoria = 'maggiori';

    let comuni = tira(1, (GS + Math.floor(GS / 2)) * molt);
    if (fr === 4) comuni = Math.ceil(comuni / 3);
    if (fr === 5) comuni = Math.ceil(comuni / 2);
    let minori = tira(1, (1 + Math.floor(GS / 2)) * molt);
    let medi = tira(1, (1 + Math.floor(GS / 6)) * molt);
    const dadoMagg = Math.max(Math.floor(GS / 8), 1) + (GS >= 19 ? Math.floor(GS / 19) : 0);
    let maggiori = fr === 0 ? tira(1, dadoMagg * molt) : 0;

    const livello = { '': 0, comuni: 1, minori: 2, medi: 3, maggiori: 4 }[categoria];
    if (livello < 1) comuni = 0;
    if (livello < 2) minori = 0;
    if (livello < 3) medi = 0;
    if (livello < 4) maggiori = 0;
    if (fr >= 1 && fr <= 3) comuni = 0;
    if (fr >= 1) { minori = 0; medi = 0; maggiori = 0; }

    // Valori derivati
    const valTesoro = valBase * molt;
    const valATesta = Math.floor((valTesoro / part) * 100) / 100;
    const valoreMoneteMO = (mr + ma * 10 + mo * 100 + mp * 1000) / 100;

    return {
      gs: g.etichetta, partecipanti: part, moltiplicatore: molt,
      esperienza: esperienza,
      esperienzaIndividuale: Math.floor(esperienza / part),
      valoreTesoro: valTesoro,
      valoreTesoroATesta: formatta(valATesta),
      monete: { mr: mr, ma: ma, mo: mo, mp: mp },
      valoreMoneteMO: valoreMoneteMO,
      beni: { gemme: gemme, oggettiArte: oggArte, listaGemme: generaGemme(gemme, rng), listaArte: generaOggettiArte(oggArte, rng) },
      oggetti: { comuni: comuni, minori: minori, medi: medi, maggiori: maggiori },
      listaComuni: generaOggettiComuni(comuni, rng),
      listaMinori: generaOggettiMinori(minori, rng),
      listaMedi: generaOggettiMedi(medi, rng),
      listaMaggiori: generaOggettiMaggiori(maggiori, rng),
      categoriaOggetti: categoria
    };
  }

  // ---- Tabelle, gemme e oggetti d'arte ----
  const ROMANI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  // valore = n dadi a "facce" facce + base, per categoria
  const GEMME_VAL = [[4, 4, 0], [1, 64, 16], [1, 121, 39], [1, 640, 160], [1, 1201, 399], [1, 6400, 1600], [1, 8000, 4000], [1, 64000, 16000], [1, 120000, 40000], [1, 640000, 160000]];
  const ARTE_VAL = [[1, 90, 10], [1, 150, 30], [1, 500, 100], [1, 900, 100], [1, 1000, 200], [1, 1500, 300], [1, 2000, 400], [1, 2500, 500], [1, 3000, 1000], [1, 5000, 1000],
    [1, 6000, 2000], [1, 10000, 2000], [1, 20000, 4000], [1, 30000, 10000], [1, 90000, 30000], [1, 200000, 40000], [1, 300000, 100000], [1, 900000, 300000], [1, 2000000, 400000], [1, 4500000, 500000]];
  const MAX_GEMME = 50, MAX_ARTE = 20; // limiti dell'elenco dettagliato (come nelle macro originali)

  function tiraEspressione(expr, rng) { // "1d4+3"
    const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(expr).replace(/\s+/g, ''));
    if (!m) return 1;
    let s = Number(m[3] || 0);
    for (let k = 0; k < Number(m[1]); k++) s += Math.floor(rng() * Number(m[2])) + 1;
    return s;
  }

  /** Estrae una riga da una tabella; null se la tabella non esiste */
  function pescaTabella(nome, rng, roll) {
    const t = (root.DH_TABELLE || {})[nome];
    if (!t) return null;
    const n = roll ? tiraEspressione(roll, rng) : Math.floor(rng() * t.d) + 1;
    const riga = t.r.find(x => n >= x[0] && n <= x[1]);
    return riga ? riga[2] : '';
  }

  /** Risolve i segnaposto {{...}} dei testi delle tabelle */
  function risolvi(testo, rng, prof) {
    prof = prof || 0;
    if (prof > 8) return testo;
    const mancante = n => '[tabella “' + n + '” mancante]';
    const out = String(testo).replace(/\{\{(.*?)\}\}/g, (_, tok) => {
      const i = tok.indexOf(':'), cmd = tok.slice(0, i), arg = tok.slice(i + 1);
      if (cmd === '50') return rng() < 0.5 ? arg : '';
      if (cmd === 'scelta') { const o = arg.split('|'); return o[Math.floor(rng() * o.length)]; }
      if (cmd === 'taglia') {
        const v = pescaTabella('Taglia Casuale', rng, arg);
        if (v === null) return mancante('Taglia Casuale');
        return (v === 'Media' || v === '') ? '' : 'di taglia ' + v;
      }
      if (cmd === 'tab') {
        const p = arg.split('|'), nome = p[0];
        let roll = null, noend = null;
        p.slice(1).forEach(x => { if (x.startsWith('roll=')) roll = x.slice(5); if (x.startsWith('noend=')) noend = x.slice(6); });
        let v = null;
        for (let k = 0; k < 50; k++) {
          v = pescaTabella(nome, rng, roll);
          if (v === null) return mancante(nome);
          if (!(noend && v.endsWith(noend))) break;
        }
        return risolvi(v, rng, prof + 1);
      }
      return '';
    });
    return prof === 0 ? out.replace(/\s{2,}/g, ' ').replace(/\s+([,;:.)])/g, '$1').trim() : out;
  }

  function generaVoci(n, rng, selettore, prefisso, valori) {
    const out = [];
    for (let k = 0; k < n; k++) {
      const sel = parseInt(pescaTabella(selettore, rng), 10);
      if (!sel || !valori[sel - 1]) { out.push({ nome: '(tabelle non disponibili)', val: 0, cat: 'I' }); continue; }
      const v = valori[sel - 1];
      let val = v[2];
      for (let j = 0; j < v[0]; j++) val += Math.floor(rng() * v[1]) + 1;
      out.push({ nome: risolvi(pescaTabella(prefisso + sel, rng) || '', rng), val: val, cat: ROMANI[sel - 1] });
    }
    return out;
  }
  const generaGemme = (n, rng) => generaVoci(Math.min(n, MAX_GEMME), rng || Math.random, 'Gemme', 'Gemma', GEMME_VAL);
  const generaOggettiArte = (n, rng) => generaVoci(Math.min(n, MAX_ARTE), rng || Math.random, 'Oggetti Arte', 'Oggetto Arte', ARTE_VAL);
  function riepilogo(lista) {
    let tot = 0, alta = 0;
    lista.forEach(x => { tot += x.val; alta = Math.max(alta, ROMANI.indexOf(x.cat) + 1); });
    return { totale: tot, categoriaAlta: ROMANI[alta - 1] || 'I' };
  }

  /** Suggerimenti per un oggetto d'arte personalizzato (macro "Generatore Di Oggetti D'Arte Casuali").
   *  Mantiene valore e categoria dell'oggetto che sostituisce. */
  function generaPersonalizzato(val, cat, rng) {
    rng = rng || Math.random;
    const P = 'Oggetti Arte Casuali';
    const pesca = nome => pescaTabella(nome, rng);
    const eq = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
    const tipo = pesca(P);
    let spec = 0;
    // stessi passaggi, nello stesso ordine, della macro originale
    [['t', 'Arredamento'], ['t', 'Gioco'], ['t', 'Gioiello'], ['t', 'Opera Artistica'], ['s', 'Solido Geometrico'],
     ['t', 'Strumento Musicale'], ['t', 'Utensile'], ['t', 'Vestito'], ['s', 'Armatura'], ['s', 'Scudo'], ['s', 'Arma']
    ].forEach(p => {
      if (eq(p[0] === 't' ? tipo : spec, p[1])) { const v = pesca(P + ' ' + p[1]); if (v !== null) spec = v; }
    });
    const materiale = (base, passi) => {
      let m = pesca(P + ' ' + base);
      passi.forEach(p => { if (m !== null && eq(m, p[0])) { const v = pesca(P + ' ' + p[1]); if (v !== null) m = v; } });
      return m;
    };
    const ROB = [['Avorio o Corno', 'Avorio'], ['Legno Duro', 'Legno Duro'], ['Legno Tenero', 'Legno Tenero'], ['Metallo', 'Metallo'], ['Pietra', 'Pietra']];
    const FRA = ['Pelle', 'Pelle Esotica', 'Pelliccia', 'Pelliccia Esotica', 'Piume', 'Piume Esotiche', 'Tessuto'].map(x => [x, x]);
    const r = x => risolvi(x === null ? '(tabella non disponibile)' : x, rng);
    const opz = [0, 1, 2].map(() => ({
      rob: r(materiale('Materiale Robusto', ROB)), fra: r(materiale('Materiale Fragile', FRA)),
      scena: r(pesca(P + ' Scene')), abb: r(pesca(P + ' Abbellimento'))
    }));
    return { alt: true, nome: 'Oggetto personalizzato', val: val, cat: cat, tipo: r(tipo), spec: r(spec === 0 ? '—' : spec), opz: opz, dim: r(pesca(P + ' Dimensioni')) };
  }

  const MAX_COMUNI = 30;
  const eqs = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

  /** "Candela (1d4)" -> "Candela: 3 (1d4)"; "Corda (1d20 x 1,5 m)" -> "Corda: 12 m (1d20 x 1,5 m)".
   *  Il contenuto tra parentesi resta, così si vede anche il valore generabile. */
  function espandiDadi(testo, rng) {
    rng = rng || Math.random;
    const m = /^(.*\S)\s*\((\d+)d(\d+)([^)]*)\)\s*$/.exec(testo);
    if (!m) return testo;
    const n = Number(m[2]), f = Number(m[3]), resto = m[4];
    let unita = resto.split(';')[0].trim(), molt = 1;
    const mm = /^x\s*([\d.,]+)\s*(.*)$/i.exec(unita);
    if (mm) { molt = parseFloat(mm[1].replace(',', '.')); unita = mm[2].trim(); }
    let tot = 0;
    for (let k = 0; k < n; k++) tot += Math.floor(rng() * f) + 1;
    const SING = { ampolle: 'ampolla', boccette: 'boccetta', bastoni: 'bastone', borse: 'borsa', pietre: 'pietra', tizzoni: 'tizzone', verghe: 'verga', vasetti: 'vasetto',
      fiale: 'fiala', sacchetti: 'sacchetto', flaconi: 'flacone', palline: 'pallina', fogli: 'foglio', pezzi: 'pezzo', 'utilizzi rimasti': 'utilizzo rimasto' };
    if (tot * molt === 1 && SING[unita]) unita = SING[unita]; // 1 ampolla, non "1 ampolle"
    const num = String(Math.round(tot * molt * 100) / 100).replace('.', ',');
    return m[1] + ': ' + num + (unita ? ' ' + unita : '') + ' (' + m[2] + 'd' + m[3] + resto + ')';
  }

  // ---- Armi, armature e scudi casuali (macro "Arma Casuale" e "Armatura o Scudo Casuale") ----
  function materialeMetallo(r100) {
    return r100 === 96 ? 'Adamantio' : r100 === 97 ? 'Argento Alchemico' : r100 === 98 ? 'Ferro Freddo' : r100 === 99 ? 'Mithril' : r100 === 100 ? 'Scaglie di Drago' : 'Comune';
  }
  /** Metallo di un'arma: le Scaglie di Drago si usano solo per le armature, quindi qui non escono.
   *  96 Adamantio; 97-98 Argento Alchemico; 99 Ferro Freddo; 100 Mithril */
  function materialeMetalloArma(r100) {
    return r100 === 96 ? 'Adamantio' : (r100 === 97 || r100 === 98) ? 'Argento Alchemico' : r100 === 99 ? 'Ferro Freddo' : r100 === 100 ? 'Mithril' : 'Comune';
  }
  /** Restituisce un testo su più righe: la prima è il nome, le altre i dettagli */
  function generaArma(rng) {
    rng = rng || Math.random;
    const d = f => Math.floor(rng() * f) + 1;
    const nome = pescaTabella('Arma Casuale', rng);
    if (nome === null) return '[tabella “Arma Casuale” mancante]';
    const costoBonus = eqs(nome, 'Arco Corto Composito') ? 75 : eqs(nome, 'Arco Lungo Composito') ? 100 : 0;
    const metallo = materialeMetalloArma(d(100));
    const legno = d(100) >= 96 ? 'Legnoscuro' : 'Comune';
    const po = d(100);
    const potente = po >= 97 ? 5 : po >= 91 ? 4 : po >= 83 ? 3 : po >= 73 ? 2 : po >= 61 ? 1 : 0;
    const perfetta = d(100) >= 76;
    const t = d(138);
    const taglia = t >= 138 ? 'Colossale' : t >= 136 ? 'Mastodontica' : t >= 131 ? 'Enorme' : t >= 121 ? 'Grande' : t >= 101 ? 'Piccola' : 'Media';
    let det = 'Perfetta: ' + (perfetta ? 'Sì' : 'No') + '; Metallo: ' + metallo + '; Legno: ' + legno;
    if (costoBonus && potente > 0) det += '; Potente: +' + potente + ' (+' + costoBonus + ' MO x bonus; totale: +' + (potente * costoBonus) + ' MO)';
    return 'Arma - ' + risolvi(nome, rng) + ' (per creature di taglia ' + taglia + ')\n' + det;
  }
  function armaturaOScudo(tabella, prefisso, perfettaLabel, rng) {
    rng = rng || Math.random;
    const d = f => Math.floor(rng() * f) + 1;
    const nome = pescaTabella(tabella, rng);
    if (nome === null) return '[tabella “' + tabella + '” mancante]';
    const metallo = materialeMetallo(d(100));
    const legno = d(100) >= 96 ? 'Legnoscuro' : 'Comune';
    const chiodato = d(100) <= 10;
    const perfetta = d(100) >= 76;
    const t = d(100);
    const taglia = t >= 99 ? 'Enorme' : t >= 91 ? 'Grande' : t >= 76 ? 'Piccola' : 'Media';
    return prefisso + ' - ' + risolvi(nome, rng) + ' (per creature di taglia ' + taglia + ')\n' + perfettaLabel + ': ' + (perfetta ? 'Sì' : 'No') +
      '; Metallo: ' + metallo + '; Legno: ' + legno + '; Chiodatura: ' + (chiodato ? 'Chiodato' : 'No');
  }
  const generaArmatura = rng => armaturaOScudo('Armatura Casuale', 'Armatura', 'Perfetta', rng);
  const generaScudo = rng => armaturaOScudo('Scudo Casuale', 'Scudo', 'Perfetto', rng);

  /** Oggetti comuni (macro "Oggetti Comuni"): ogni elemento è una stringa (le righe successive alla prima sono dettagli) */
  function generaOggettiComuni(n, rng) {
    rng = rng || Math.random;
    const out = [];
    for (let k = 0; k < Math.min(n, MAX_COMUNI); k++) {
      let c = pescaTabella('Oggetti Comuni', rng);
      if (c === null) { out.push('(tabelle non disponibili)'); continue; }
      if (eqs(c, 'Strumento O Equipaggiamento')) { const v = pescaTabella('Strumenti O Equipaggiamenti', rng); if (v !== null) c = v; }
      if (eqs(c, 'Armatura')) { out.push(generaArmatura(rng)); continue; }
      if (eqs(c, 'Scudo')) { out.push(generaScudo(rng)); continue; }
      if (eqs(c, 'Arma')) { out.push(generaArma(rng)); continue; }
      let nome = c;
      if (eqs(c, 'Strumento Musicale Comune') || eqs(c, 'Strumento Musicale Perfetto')) {
        const m = pescaTabella('Oggetti Arte Casuali Strumento Musicale', rng);
        nome = (m === null ? c : m) + ' (' + c + ')';
      }
      out.push(espandiDadi(risolvi(nome, rng), rng));
    }
    return out;
  }

  // ---- Oggetti magici minori: per ora sempre armi ----
  const MAX_MINORI = 30, MAX_MEDI = 30, MAX_MAGGIORI = 30;
    const EM = '\u0001'; // delimita i tratti da mostrare in semigrassetto corsivo
  const norm = x => String(x).normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().trim();
  const bonusDi = x => { const m = /\(\+(\d+)\)\s*$/.exec(x); return m ? Number(m[1]) : 0; };

  /** Tira le abilità speciali da una tabella, rispettando le regole:
   *  niente doppioni, "Tira Due Volte" (+2 al conteggio, il tiro conta), bonus equivalente totale (base + abilità) al massimo +10.
   *  Le abilità senza "(+n)" (per esempio "(+2700 MO)") hanno bonus equivalente 0: si possono aggiungere anche a +10.
   *  Restituisce null se la tabella non esiste. */
  function tiraAbilita(tabella, base, quante, rng) {
    const tab = (root.DH_TABELLE || {})[tabella];
    if (!tab) return null;
    const haZero = tab.r.some(x => norm(x[2]) !== 'tira due volte' && bonusDi(x[2]) === 0);
    const scelte = [], viste = new Set();
    let totale = base, daTirare = quante, tentativi = 0;
    while (daTirare > 0 && tentativi++ < 2000) {
      if (totale >= 10 && !haZero) break;                     // nessuna abilità può più entrare
      const r = pescaTabella(tabella, rng);
      daTirare--;
      const k = norm(r).replace(/^(resistenza agli incantesimi) \(\d+\).*$/, '$1'); // (13) e (15) sono la stessa abilità
      if (k === 'tira due volte') { daTirare += 2; continue; }
      if (viste.has(k)) { daTirare++; continue; }           // doppione: ignorato e non conteggiato
      const b = bonusDi(r);
      if (totale + b > 10) { daTirare++; continue; }          // supererebbe +10: scartata
      viste.add(k); totale += b; scelte.push(r);
    }
    return scelte.map(r => {
      if (!/^anatema\b/i.test(r)) return r;
      const a = pescaTabella('Anatema Casuale', rng);
      return a === null ? r : r.replace(/^Anatema/i, a);
    });
  }

  const BM = '\u0002'; // delimita i tratti da mostrare in semigrassetto (senza corsivo)
  const SM = '\u0003'; // delimita i tratti da mostrare con carattere più piccolo
  /** Tratti distintivi di un oggetto magico: 1 tratto fino a 95, 2 da 96 a 99, 3 con 100 (niente doppioni) */
  function trattiDistintivi(rng) {
    const NOME = 'Tratti Distintivi Oggetti Magici';
    if (!(root.DH_TABELLE || {})[NOME]) return '';
    const p = Math.floor(rng() * 100) + 1, n = p <= 95 ? 1 : p <= 99 ? 2 : 3;
    const sc = [];
    for (let g = 0; sc.length < n && g < 200; g++) { const r = pescaTabella(NOME, rng); if (sc.indexOf(r) < 0) sc.push(r); }
    return 'Tratti distintivi: ' + sc.map(r => { const m = /^(.*?)( \(.*\))$/.exec(r); return m ? BM + m[1] + BM + m[2] : BM + r + BM; }).join('; ');
  }
  /** Maledizione comune: 1d100 <= 5 (per ogni oggetto magico che non sia un oggetto maledetto specifico) */
  function rigaMaledizione(rng) {
    if (Math.floor(rng() * 100) + 1 > 5) return '';
    const m = pescaTabella('Maledizioni Comuni', rng);
    return 'Maledizione comune: ' + (m === null ? '[tabella “Maledizioni Comuni” mancante]' : risolvi(m, rng));
  }
  /** Materiali, qualità speciali, tratti e maledizione (comuni a tutti gli oggetti magici di armi, armature e scudi) */
  function dettagliMagici(rng, opz) {
    const d = f => Math.floor(rng() * f) + 1;
    const metallo = (opz.arma ? materialeMetalloArma : materialeMetallo)(d(100));
    const legno = d(100) >= 96 ? 'Legnoscuro' : 'Comune';
    const q = [];
    if (opz.intelligente === 5 ? d(100) <= 5 : d(100) === 1) q.push('Intelligente');
    if (opz.emanaLuce && d(100) <= opz.emanaLuce) q.push('Emana Luce');
    if (d(100) <= opz.runa) q.push('Disegno, Iscrizione o Runa');
    const qual = (q.length && !opz.nessuna) ? q.join(', più ') : 'Nessuna';
    let det = 'Metallo: ' + metallo + '; Legno: ' + legno + '; Qualità speciali: ' + qual;
    const tr = trattiDistintivi(rng);
    if (tr) det += '\n' + tr;
    const ml = rigaMaledizione(rng);
    if (ml) det += '\n' + ml;
    return det;
  }

  /** Arma magica di un dato grado (macro "Arma Minore/Media Casuale" + tabelle delle abilità). Parametri per grado: tabelle e % di Emana Luce.
   *  Testo su più righe: la prima è il risultato (con tratti in EM...EM), le altre i dettagli. */
  function generaArmaGrado(cfg, rng) {
    rng = rng || Math.random;
    const d = f => Math.floor(rng() * f) + 1;
    const isArma = x => /^arma\s*\+(\d+)$/i.exec(String(x).trim());
    let r = pescaTabella(cfg.tab, rng);
    if (r === null) return '[tabella “' + cfg.tab + '” mancante]';
    let base = 0, quante = 0, specifica = null, guardia = 0;
    if (norm(r) === 'arma specifica') {
      let sp = pescaTabella(cfg.spec, rng) || '';
      if (/^freccia assassina/i.test(sp)) { // la macro originale non arrivava mai a queste tabelle: qui sì
        const f = pescaTabella(/^freccia assassina superiore/i.test(sp) ? 'Freccia Assassina Superiore' : 'Freccia Assassina', rng);
        const prezzo = /\(([^)]*MO)\)\s*$/.exec(sp);
        if (f !== null) sp = f + (prezzo ? ' (' + prezzo[1] + ')' : '');
      }
      specifica = sp;
    } else if (isArma(r)) {
      base = Number(isArma(r)[1]);
    } else { // Abilità speciale e ritira: si ritira finché non esce "Arma +n" (le armi specifiche si ignorano)
      quante = 1;
      while (guardia++ < 1000) {
        r = pescaTabella(cfg.tab, rng);
        if (norm(r) === 'abilita speciale e ritira') { quante++; continue; }
        const m = isArma(r);
        if (m) { base = Number(m[1]); break; }
      }
      if (!base) base = 1;
    }
    let principale, freccia = false;
    if (specifica !== null) {
      freccia = /^freccia assassina/i.test(specifica);
      principale = EM + specifica + EM;
    } else {
      const tipo = pescaTabella('Arma Casuale', rng) || 'Arma';
      const m = /^(.*?)(\s*\([^)]*\))?$/.exec(risolvi(tipo, rng)); // il bonus va prima di una parentesi finale: "Frecce +2 (20)"
      let testo = EM + m[1] + ' +' + base + EM + (m[2] || '');
      if (quante > 0) {
        const mis = tiraAbilita(cfg.mis, base, quante, rng) || [];
        const dis = tiraAbilita(cfg.dis, base, quante, rng) || [];
        if (mis.length) testo += '; se arma da mischia: ' + EM + mis.join(', ') + EM;
        if (dis.length) testo += '; se arma a distanza: ' + EM + dis.join(', ') + EM;
      }
      principale = testo;
    }
    return 'Arma - ' + principale + '\n' + dettagliMagici(rng, { intelligente: 5, emanaLuce: cfg.luce, runa: 10, nessuna: freccia, arma: true });
  }

  const generaArmaMinore = rng => generaArmaGrado({ tab: 'Arma Minore', spec: 'Arma Specifica Minore', mis: 'Abilita Arma Minore Mischia', dis: 'Abilita Arma Minore Distanza', luce: 30 }, rng);
  const generaArmaMaggiore = rng => generaArmaGrado({ tab: 'Arma Maggiore', spec: 'Arma Specifica Maggiore', mis: 'Abilita Arma Maggiore Mischia', dis: 'Abilita Arma Maggiore Distanza', luce: 15 }, rng);
  const generaArmaMedia = rng => generaArmaGrado({ tab: 'Arma Media', spec: 'Arma Specifica Media', mis: 'Abilita Arma Media Mischia', dis: 'Abilita Arma Media Distanza', luce: 15 }, rng);

  /** Armatura o scudo magico di un dato grado (macro "Armatura O Scudo Minore/Medio Casuale"). Parametri per grado: nomi delle tabelle. */
  function generaArmaturaScudoGrado(cfg, rng) {
    rng = rng || Math.random;
    const isAS = x => { const m = /^(armatura|scudo)\s*\+(\d+)$/i.exec(String(x).trim()); return m ? { cat: m[1].toLowerCase(), n: Number(m[2]) } : null; };
    let r = pescaTabella(cfg.tab, rng);
    if (r === null) return '[tabella “' + cfg.tab + '” mancante]';
    let cat = '', base = 0, quante = 0, specifica = null, guardia = 0;
    const k0 = norm(r);
    if (k0 === 'scudo specifico' || k0 === 'armatura specifica') {
      cat = k0 === 'scudo specifico' ? 'scudo' : 'armatura';
      specifica = pescaTabella(cat === 'scudo' ? cfg.specScudo : cfg.specArm, rng) || '';
    } else if (isAS(r)) {
      cat = isAS(r).cat; base = isAS(r).n;
    } else { // Abilità speciale e ritira: si ritira finché non esce "Armatura +n" o "Scudo +n" (le versioni specifiche si ignorano)
      quante = 1;
      while (guardia++ < 1000) {
        r = pescaTabella(cfg.tab, rng);
        if (norm(r) === 'abilita speciale e ritira') { quante++; continue; }
        const m = isAS(r);
        if (m) { cat = m.cat; base = m.n; break; }
      }
      if (!cat) { cat = 'armatura'; base = 1; }
    }
    const prefisso = cat === 'scudo' ? 'Scudo - ' : 'Armatura - ';
    let principale;
    if (specifica !== null) {
      principale = EM + specifica + EM;
    } else {
      const tipo = pescaTabella(cat === 'scudo' ? 'Scudo Casuale' : 'Armatura Casuale', rng) || (cat === 'scudo' ? 'Scudo' : 'Armatura');
      const m = /^(.*?)(\s*\([^)]*\))?$/.exec(risolvi(tipo, rng));
      let testo = m[1] + ' +' + base + (m[2] || '');
      if (quante > 0) {
        const tab = cat === 'scudo' ? cfg.abScudo : cfg.abArm;
        const ab = tiraAbilita(tab, base, quante, rng);
        if (ab === null) testo += ', [tabella “' + tab + '” mancante]';
        else if (ab.length) testo += ', ' + ab.join(', ');
      }
      principale = EM + testo + EM;
    }
    return prefisso + principale + '\n' + dettagliMagici(rng, { intelligente: 1, emanaLuce: false, runa: 30, nessuna: false });
  }

  const generaArmaturaScudoMinore = rng => generaArmaturaScudoGrado({ tab: 'Armatura O Scudo Minore', specScudo: 'Scudo Specifico Minore', specArm: 'Armatura Specifica Minore', abScudo: 'Abilita Scudo Minore', abArm: 'Abilita Armatura Minore' }, rng);
  const generaArmaturaScudoMaggiore = rng => generaArmaturaScudoGrado({ tab: 'Armatura O Scudo Maggiore', specScudo: 'Scudo Specifico Maggiore', specArm: 'Armatura Specifica Maggiore', abScudo: 'Abilita Scudo Maggiore', abArm: 'Abilita Armatura Maggiore' }, rng);
  const generaArmaturaScudoMedio = rng => generaArmaturaScudoGrado({ tab: 'Armatura O Scudo Medio', specScudo: 'Scudo Specifico Medio', specArm: 'Armatura Specifica Media', abScudo: 'Abilita Scudo Medio', abArm: 'Abilita Armatura Media' }, rng);

  /** Oggetto magico "semplice": una riga di tabella, prefisso di categoria e tratti distintivi */
  function oggettoDaTabella(prefisso, tabella, rng) {
    const r = pescaTabella(tabella, rng);
    if (r === null) return '[tabella “' + tabella + '” mancante]';
    const t = trattiDistintivi(rng), ml = rigaMaledizione(rng);
    return prefisso + ' - ' + EM + risolvi(r, rng) + EM + (t ? '\n' + t : '') + (ml ? '\n' + ml : '');
  }

  /** Oggetto maledetto specifico (riga 101 della tabella degli oggetti magici): categoria "Oggetto maledetto specifico", niente maledizione comune in più */
  function generaMaledettoSpecifico(rng) {
    const r = pescaTabella('Oggetti Maledetti Specifici', rng);
    if (r === null) return '[tabella “Oggetti Maledetti Specifici” mancante]';
    const t = trattiDistintivi(rng);
    return 'Oggetto maledetto specifico - ' + EM + risolvi(r, rng) + EM + (t ? '\n' + t : '');
  }

  // Categorie di oggetti magici minori già implementate, con il loro generatore (chiave = riga della tabella "Oggetti Magici Minori").
  // Le categorie non ancora presenti vengono ritirate: le proporzioni tra quelle presenti restano quelle della tabella.
  const GENERATORI_MINORI = {
    'arma': generaArmaMinore,
    'armatura o scudo': generaArmaturaScudoMinore,
    'anello': rng => oggettoDaTabella('Anello', 'Anelli Minori', rng),
    'pozione': rng => generaPozione('minore', rng),
    'bacchetta': rng => generaBacchetta('minore', rng),
    'pergamena': rng => generaPergamena('minore', rng),
    'oggetto meraviglioso': rng => oggettoDaTabella('Oggetto Meraviglioso', 'Oggetti Meravigliosi Minori', rng),
    'oggetto maledetto specifico': generaMaledettoSpecifico
  };
  // Medi e maggiori: tutte le categorie sono presenti (chiave = riga della tabella "Oggetti Magici Medi/Maggiori" in minuscolo).
  // Se in futuro una categoria mancasse, verrebbe ritirata mantenendo le proporzioni tra quelle presenti.
  const GENERATORI_MEDI = {
    'anello': rng => oggettoDaTabella('Anello', 'Anelli Medi', rng),
    'oggetto meraviglioso': rng => oggettoDaTabella('Oggetto Meraviglioso', 'Oggetti Meravigliosi Medi', rng),
    'bastone': rng => oggettoDaTabella('Bastone', 'Bastoni Medi', rng),
    'verga': rng => oggettoDaTabella('Verga', 'Verghe Medie', rng),
    'armatura o scudo': generaArmaturaScudoMedio,
    'arma': generaArmaMedia,
    'pozione': rng => generaPozione('media', rng),
    'bacchetta': rng => generaBacchetta('media', rng),
    'pergamena': rng => generaPergamena('media', rng),
    'oggetto maledetto specifico': generaMaledettoSpecifico
  };
  const GENERATORI_MAGGIORI = {
    'anello': rng => oggettoDaTabella('Anello', 'Anelli Maggiori', rng),
    'oggetto meraviglioso': rng => oggettoDaTabella('Oggetto Meraviglioso', 'Oggetti Meravigliosi Maggiori', rng),
    'bastone': rng => oggettoDaTabella('Bastone', 'Bastoni Maggiori', rng),
    'verga': rng => oggettoDaTabella('Verga', 'Verghe Maggiori', rng),
    'armatura o scudo': generaArmaturaScudoMaggiore,
    'arma': generaArmaMaggiore,
    'pozione': rng => generaPozione('maggiore', rng),
    'bacchetta': rng => generaBacchetta('maggiore', rng),
    'pergamena': rng => generaPergamena('maggiore', rng),
    'oggetto maledetto specifico': generaMaledettoSpecifico
  };
  /** Pesca la categoria nella tabella (ritirando quelle non ancora disponibili) e genera ciascun oggetto */
  function generaOggettiMagici(tabella, generatori, max, n, rng) {
    rng = rng || Math.random;
    const out = [];
    for (let k = 0; k < Math.min(n, max); k++) {
      let gen = null;
      for (let g = 0; g < 1000 && !gen; g++) {
        const c = pescaTabella(tabella, rng);
        if (c === null) break;
        gen = generatori[norm(c)] || null;
      }
      out.push(gen ? gen(rng) : '[tabella “' + tabella + '” mancante]');
    }
    return out;
  }
  const generaOggettiMinori = (n, rng) => generaOggettiMagici('Oggetti Magici Minori', GENERATORI_MINORI, MAX_MINORI, n, rng);
  const generaOggettiMedi = (n, rng) => generaOggettiMagici('Oggetti Magici Medi', GENERATORI_MEDI, MAX_MEDI, n, rng);
  const generaOggettiMaggiori = (n, rng) => generaOggettiMagici('Oggetti Magici Maggiori', GENERATORI_MAGGIORI, MAX_MAGGIORI, n, rng);

  // ---- Sostituzione di singoli oggetti magici (stesso grado, tipo qualsiasi o lo stesso tipo) ----
  const TIPI_MAGICI = ['arma', 'anello', 'pozione', 'bacchetta', 'pergamena', 'oggetto meraviglioso', 'bastone', 'verga', 'oggetto maledetto specifico'];
  /** Tipo di un oggetto magico (chiave dei generatori) dal prefisso della prima riga; null se non riconoscibile. Armatura e scudo sono un solo tipo, come nella tabella. */
  function tipoOggettoMagico(testo) {
    const p = String(testo).split('\n')[0].split(' - ')[0].replace(/[\u0001\u0002\u0003]/g, '').trim().toLowerCase();
    if (p === 'armatura' || p === 'scudo') return 'armatura o scudo';
    return TIPI_MAGICI.indexOf(p) >= 0 ? p : null;
  }
  /** Genera un oggetto che prende il posto di quello dato, dello stesso grado ('minori' | 'medi' | 'maggiori'):
   *  stessoTipo = true → dello stesso tipo (se non riconoscibile, di un tipo qualsiasi); altrimenti di un tipo qualsiasi (anche lo stesso). */
  function generaSostitutivo(grado, testoOriginale, stessoTipo, rng) {
    rng = rng || Math.random;
    const G = { minori: ['Oggetti Magici Minori', GENERATORI_MINORI, MAX_MINORI], medi: ['Oggetti Magici Medi', GENERATORI_MEDI, MAX_MEDI], maggiori: ['Oggetti Magici Maggiori', GENERATORI_MAGGIORI, MAX_MAGGIORI] }[grado];
    if (!G) return testoOriginale;
    const tipo = stessoTipo ? tipoOggettoMagico(testoOriginale) : null;
    if (tipo && G[1][tipo]) return G[1][tipo](rng);
    return generaOggettiMagici(G[0], G[1], G[2], 1, rng)[0];
  }

  // ---- Pozioni (e in seguito pergamene e bacchette): classe e livello dell'incantesimo ----
  const CLASSI_INCANTATORI = [[30, 'Mago'], [50, 'Chierico'], [65, 'Druido'], [80, 'Stregone'], [88, 'Bardo'], [94, 'Paladino'], [100, 'Ranger'],
    [125, 'Alchimista'], [133, 'Convocatore'], [158, 'Fattucchiere'], [166, 'Inquisitore'], [181, 'Oracolo'], [184, 'Antipaladino']]; // 1d184 (con l'Antipaladino a 182-184)
  const LIVELLI_BACCHETTA = { minore: [[5, 0], [60, 1], [100, 2]], media: [[60, 2], [100, 3]], maggiore: [[60, 3], [100, 4]] }; // 1d100
  const LIVELLI_PERGAMENA = { minore: [[5, 0], [50, 1], [95, 2], [100, 3]], media: [[5, 1], [65, 2], [95, 3], [100, 4]],
    maggiore: [[5, 4], [50, 5], [70, 6], [85, 7], [95, 8], [100, 9]] }; // 1d100
  const LIVELLI_POZIONE = { minore: [[20, 0], [60, 1], [100, 2]], media: [[20, 1], [60, 2], [100, 3]], maggiore: [[20, 2], [100, 3]] }; // 1d100

  const CLASSI_SENZA_LIVELLO_0 = ['Paladino', 'Antipaladino', 'Ranger', 'Alchimista']; // valido anche per pergamene e bacchette di livello 0
  // livello massimo degli incantesimi di ogni classe: oltre quel livello la classe è esclusa (Paladino, Antipaladino e Ranger: 4; Bardo, Alchimista, Convocatore e Inquisitore: 6)
  const CLASSI_LIVELLO_MAX = { Paladino: 4, Antipaladino: 4, Ranger: 4, Bardo: 6, Alchimista: 6, Convocatore: 6, Inquisitore: 6 };
  function classeCasuale(rng, livello) {
    for (let g = 0; g < 1000; g++) {
      const t = Math.floor(rng() * 184) + 1, c = CLASSI_INCANTATORI.find(x => t <= x[0])[1];
      if (livello === 0 && CLASSI_SENZA_LIVELLO_0.indexOf(c) >= 0) continue; // queste classi non estraggono incantesimi di livello 0
      if (CLASSI_LIVELLO_MAX[c] !== undefined && livello > CLASSI_LIVELLO_MAX[c]) continue; // né quelli oltre il loro livello massimo
      return c;
    }
    return 'Mago';
  }
  /** Incantesimi (data/incantesimi.js): un record per incantesimo ["italiano", "inglese", "fonte", "Classe livello,Classe livello,..."].
   *  Le etichette si trasformano una volta sola in un indice { classe: { livello: [record, ...] } } per pescare in fretta. */
  let indiceDi = null, indice = {};
  function indiceIncantesimi() {
    const dati = root.DH_INCANTESIMI;
    if (dati !== indiceDi) {
      indiceDi = dati; indice = {};
      const aggiungi = (c, l, r) => { ((indice[c] = indice[c] || {})[String(l)] = (indice[c] && indice[c][String(l)]) || []).push(r); };
      if (Array.isArray(dati)) {
        dati.forEach(r => String(r[3]).split(',').forEach(et => { const m = /^\s*(.+?)\s+(\d+)\s*$/.exec(et); if (m) aggiungi(m[1], m[2], r); }));
      } else if (dati) { // formato precedente { classe: { livello: [[it, en, fonte], ...] } }
        Object.keys(dati).forEach(c => Object.keys(dati[c]).forEach(l => dati[c][l].forEach(r => aggiungi(c, l, r))));
      }
    }
    return indice;
  }
  function elencoIncantesimi(classe, livello) {
    const c = indiceIncantesimi()[classe], l = c && c[String(livello)];
    return l && l.length ? l : null;
  }
  const haIncantesimi = (classe, livello) => !!elencoIncantesimi(classe, livello);
  /** ": Benedizione (Bless, CRB)" con i nomi in corsivo; stringa vuota se non ci sono elenchi per quella classe e livello */
  function testoIncantesimo(classe, livello, rng, escludi) {
    const el = elencoIncantesimi(classe, livello);
    if (!el) return { testo: '', nome: '' };
    // gli incantesimi della Guida del Giocatore (APG) sono meno comuni: se la prima estrazione dà un APG se ne fa una seconda, e questa si tiene comunque
    const estrai = () => { let x = el[Math.floor(rng() * el.length)]; if (x[2] === 'APG') x = el[Math.floor(rng() * el.length)]; return x; };
    let s = estrai();
    for (let g = 0; g < 10 && el.length > 1 && s[0] === escludi; g++) s = estrai();
    return { testo: ': ' + EM + s[0] + EM + SM + ' (' + EM + s[1] + EM + ', ' + s[2] + ')' + SM, nome: s[0] };
  }

  /** Oggetto "con incantesimo" (pozione, bacchetta, in seguito pergamena): classe, livello e incantesimo, più righe finali */
  function generaConIncantesimo(prefisso, tabellaLivelli, grado, conTratti, rng) {
    rng = rng || Math.random;
    const t = Math.floor(rng() * 100) + 1, livello = tabellaLivelli[grado].find(x => t <= x[0])[1];
    const classe = classeCasuale(rng, livello);
    const sp = testoIncantesimo(classe, livello, rng).testo;
    const tr = conTratti ? trattiDistintivi(rng) : '', ml = rigaMaledizione(rng);
    return prefisso + ' - ' + BM + classe + BM + ', Incantesimo di ' + BM + 'Lv ' + livello + BM + sp + (tr ? '\n' + tr : '') + (ml ? '\n' + ml : '');
  }
  /** Pozione minore, media o maggiore (una alla volta; niente tratti distintivi) */
  const generaPozione = (grado, rng) => generaConIncantesimo('Pozione', LIVELLI_POZIONE, grado, false, rng);
  /** Bacchetta minore, media o maggiore (una alla volta; con tratti distintivi) */
  const generaBacchetta = (grado, rng) => generaConIncantesimo('Bacchetta', LIVELLI_BACCHETTA, grado, true, rng);
  /** Pergamena minore, media o maggiore (una alla volta; con tratti distintivi) */
  const generaPergamena = (grado, rng) => generaConIncantesimo('Pergamena', LIVELLI_PERGAMENA, grado, true, rng);

  /** Legge la prima riga di una pozione: { prima, classe, livello, incantesimo } (formato attuale e quello precedente) */
  function leggiIncantesimo(riga) {
    let m = /^(.*?)\u0002([^,\u0001\u0002\u0003]+)\u0002, Incantesimo di \u0002Lv (\d+)\u0002(.*)$/.exec(riga);
    if (m) return { prima: m[1], classe: m[2], livello: Number(m[3]), incantesimo: m[4] };
    m = /^(.*?)\u0002([^,\u0001\u0002\u0003]+), Incantesimo di Lv (\d+)(.*)\u0002$/.exec(riga);   // formato precedente
    return m ? { prima: m[1], classe: m[2], livello: Number(m[3]), incantesimo: m[4] } : null;
  }
  /** true se la prima riga descrive un incantesimo e per quella classe e livello esiste un elenco da cui rigenerarlo */
  function incantesimoRigenerabile(testo) {
    const m = leggiIncantesimo(String(testo).split('\n')[0]);
    return !!m && m.prima.indexOf('Pozione') === 0 && haIncantesimi(m.classe, m.livello);
  }
  /** Rigenera solo l'incantesimo (stessa classe e stesso livello), lasciando invariato il resto dell'oggetto */
  function rigeneraIncantesimo(testo, rng) {
    rng = rng || Math.random;
    const righe = String(testo).split('\n'), m = leggiIncantesimo(righe[0]);
    if (!m) return testo;
    const precedente = (/\u0001([^\u0001]*)\u0001/.exec(m.incantesimo) || [])[1];
    const sp = testoIncantesimo(m.classe, m.livello, rng, precedente);
    if (!sp.testo) return testo;
    righe[0] = m.prima + BM + m.classe + BM + ', Incantesimo di ' + BM + 'Lv ' + m.livello + BM + sp.testo;
    return righe.join('\n');
  }


  const API = { generaTesoro, tipoOggettoMagico, generaSostitutivo, generaOggettiMedi, generaOggettiMaggiori, MAX_MEDI, MAX_MAGGIORI, generaPergamena, generaPozione, generaBacchetta, SM, rigeneraIncantesimo, incantesimoRigenerabile, haIncantesimi, MAX_MOLTIPLICATORE, generaOggettiMinori, generaArmaMinore, generaArmaMedia, generaArmaMaggiore, generaArmaturaScudoMinore, generaArmaturaScudoMedio, generaArmaturaScudoMaggiore, trattiDistintivi, tiraAbilita, MAX_MINORI, EM, BM, generaOggettiComuni, generaArma, generaArmatura, generaScudo, espandiDadi, MAX_COMUNI, generaPersonalizzato, generaGemme, generaOggettiArte, riepilogo, risolvi, MAX_GEMME, MAX_ARTE, interpretaGS, scalaGS, esperienzaPerGS, valoreTesoroPerGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.HicSuntDracones = Object.assign(root.HicSuntDracones || {}, API);
})(typeof window !== 'undefined' ? window : globalThis);
