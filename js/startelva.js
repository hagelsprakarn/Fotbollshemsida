// ============================================
// FÖRVÄNTAD STARTELVA
// Räknar ut lagets troligaste startelva inför en match, i fyra steg:
//  1. Hur ofta har varje spelare startat i de senaste matcherna? (de nyaste räknas mest)
//  2. Vilka är borta? Skadade, avstängda och de som saknades i truppen i senaste matchen.
//  3. Vilka är i form? Mål och assist i de senaste matcherna (och Fantasy-formen i Premier League).
//  4. Vilken formation brukar laget ha, och vem passar bäst på varje plats i den?
// Siffrorna i REGLER är framprovade genom att låta modellen gissa startelvor i matcher som
// redan är spelade och jämföra med de riktiga.
// ============================================

const REGLER = {
  nyhet: 0.7,          // varje match bakåt räknas så här mycket av den efter
  europa: 0.4,          // match i en annan turnering, men med ordinarie lag (liga/Europa)
  cup: 0.1,             // inhemska cuper: där vilar lagen ofta sina bästa spelare
  inhopp: 0.4,         // en hel match som inhoppare jämfört med att starta
  borta: 0.35,          // saknades i truppen i senaste matchen (ofta skadad)
  form: 0.12,           // så mycket kan bra form höja chansen
  fel: 0.75             // så mycket sänks chansen på en position spelaren inte är van vid
};

// Hur långt fram (0 = målvakt) och hur långt åt vänster/höger en ESPN-position står
const POSDJUP = {
  G: 0, CD: 1, CB: 1, LB: 1, RB: 1, SW: 1.5, DM: 2, LWB: 2, RWB: 2,
  CM: 3, LM: 3, RM: 3, M: 3, AM: 4, LW: 4.5, RW: 4.5, CF: 5, LF: 5, RF: 5, F: 5, ST: 5
};

function posDjup(position) {
  const bas = position.replace(/-[LR]$/, "");
  return bas in POSDJUP ? POSDJUP[bas] : 3;
}

function posSida(position) {
  if (position.endsWith("-L")) return 0.6;
  if (position.endsWith("-R")) return 1.4;
  if (position.startsWith("L")) return 0;
  if (position.startsWith("R")) return 2;
  return 1;
}

// Hur lika två positioner är: 1 = samma, 0 = helt olika
function posLikhet(a, b) {
  if (a === b) return 1;
  if ((a === "G") !== (b === "G")) return 0;
  // Mittbackar och ytterbackar står lika långt bak men är olika sorters spelare
  const ytterback = function (p) { return /^[LR]W?B$/.test(p); };
  const mittback = function (p) { return /^(CD|CB|SW)/.test(p); };
  const olikaBackar = (ytterback(a) && mittback(b)) || (mittback(a) && ytterback(b)) ? 0.25 : 0;
  return Math.max(0, 1 - 0.28 * Math.abs(posDjup(a) - posDjup(b)) - 0.2 * Math.abs(posSida(a) - posSida(b)) - olikaBackar);
}

// Truppens grova position (G/D/M/F) används när spelaren inte har startat på sistone
const GROVPOSITION = { G: ["G"], D: ["CD", "LB", "RB"], M: ["M", "LM", "RM", "AM"], F: ["F", "LW", "RW"] };

// Kan en back, mittfältare eller anfallare spela på positionen?
function passarGrovt(grov, position) {
  const djup = posDjup(position);
  if (grov === "G") return position === "G";
  if (grov === "D") return djup >= 1 && djup <= 2;
  if (grov === "M") return djup >= 2;
  if (grov === "F") return djup >= 4;
  return true;
}

function turneringsvikt(turnering, denna) {
  if (turnering === denna) return 1;
  return /^uefa\.|\.1$/.test(turnering) ? REGLER.europa : REGLER.cup;
}

// Elvan är komplett om ESPN har alla elva startspelare
function harElva(match) {
  return match.spelare.filter(function (s) { return s.startar; }).length === 11;
}

// matcher: lagets senaste matcher, nyast först: [{ turnering, datum, formation, spelare: [...] }]
// val: {
//   turnering: vilken turnering matchen spelas i,
//   trupp: { id: "G"/"D"/"M"/"F" } eller null,
//   franvaro: funktion(spelare) -> null eller { chans: 0-1, orsak: "..." },
//   form: funktion(spelare) -> 0-1 eller null,
//   harSkadelista: finns det en skadelista för laget?
// }
// Svarar med { formation, rader, borta, antalMatcher } eller null
function beraknaStartelva(matcher, val) {
  matcher = matcher.filter(harElva);
  if (matcher.length === 0) return null;

  // 1. Hur ofta spelaren startar
  let summaVikt = 0;
  const vikter = [];
  const alla = new Map();
  matcher.forEach(function (match, i) {
    const vikt = Math.pow(REGLER.nyhet, i) * turneringsvikt(match.turnering, val.turnering);
    vikter.push(vikt);
    summaVikt += vikt;
    const startPosition = {};
    match.spelare.forEach(function (s) { if (s.startar) startPosition[s.id] = s.position; });
    match.spelare.forEach(function (s) {
      if (!alla.has(s.id)) {
        alla.set(s.id, { spelare: s, poang: 0, starter: 0, mal: 0, assist: 0, minuter: 0, positioner: {}, inhopp: {} });
      }
      const p = alla.get(s.id);
      p.poang += vikt * (s.startar ? 1 : REGLER.inhopp * s.minuter / 90);
      if (s.startar) p.starter++;
      p.mal += s.mal;
      p.assist += s.assist;
      p.minuter += s.minuter;
      // En inhoppare antas ta över positionen efter den som byttes ut
      const position = s.startar ? s.position : startPosition[s.ersatte];
      const lista = s.startar ? p.positioner : p.inhopp;
      if (position) lista[position] = (lista[position] || 0) + vikt;
    });
  });

  // Den senaste matchen som inte var en cupmatch säger mest om vilka som är borta
  const senaste = matcher.find(function (m) {
    return m.turnering === val.turnering || turneringsvikt(m.turnering, val.turnering) > REGLER.cup;
  }) || matcher[0];
  // Ett rött kort gäller nästa match i samma turnering
  const senasteSamma = matcher.find(function (m) { return m.turnering === val.turnering; });
  const borta = [];
  const kandidater = [];
  alla.forEach(function (p) {
    p.chans = p.poang / summaVikt;

    // 2. Skador, avstängningar och frånvaro
    const iSenaste = senaste.spelare.find(function (s) { return s.id === p.spelare.id; });
    // Är spelaren varken med i truppen hos ESPN eller i senaste matchen har hen nog lämnat klubben
    if (!iSenaste && val.trupp && !(p.spelare.id in val.trupp)) return;
    const franvaro = val.franvaro ? val.franvaro(p.spelare) : null;
    const utvisad = senasteSamma && senasteSamma.spelare.some(function (s) { return s.id === p.spelare.id && s.rott; });
    if (utvisad) {
      borta.push({ namn: p.spelare.namn, orsak: "Rött kort i förra matchen", chans: p.chans });
      return;
    }
    if (franvaro && franvaro.chans < 0.3) {
      borta.push({ namn: p.spelare.namn, orsak: franvaro.orsak, chans: p.chans });
      return;
    }
    if (franvaro) {
      p.tveksam = franvaro.orsak;
      p.chans *= franvaro.chans;
    } else if (!iSenaste) {
      p.saknades = true;
      // Säger skadelistan att spelaren är frisk sänks chansen mindre
      p.chans *= val.harSkadelista ? Math.sqrt(REGLER.borta) : REGLER.borta;
    }

    // 3. Form: mål och assist per 90 minuter, och Fantasy-form om den finns
    let form = Math.min(1, (p.mal + 0.7 * p.assist) / Math.max(3, p.minuter / 90) / 0.8);
    const fantasy = val.form ? val.form(p.spelare) : null;
    if (fantasy !== null) form = (form + fantasy) / 2;
    p.form = form;
    p.chans += REGLER.form * form * Math.min(1, p.chans * 2);

    // Positionerna från inhopp räknas mindre, och bara om de är rimliga
    // (en anfallare kan ha bytts in för en back)
    Object.keys(p.inhopp).forEach(function (pos) {
      if (val.trupp && !passarGrovt(val.trupp[p.spelare.id], pos)) return;
      p.positioner[pos] = (p.positioner[pos] || 0) + 0.3 * p.inhopp[pos];
    });
    if (Object.keys(p.positioner).length === 0) {
      const grov = val.trupp && GROVPOSITION[val.trupp[p.spelare.id]];
      if (!grov) return;
      grov.forEach(function (pos) { p.positioner[pos] = 0.01; });
    }
    kandidater.push(p);
  });

  // 4. Formationen laget haft mest på sistone, med platserna från senaste matchen med den
  const formationer = {};
  matcher.forEach(function (m, i) {
    if (m.formation) formationer[m.formation] = (formationer[m.formation] || 0) + vikter[i];
  });
  const formation = Object.keys(formationer).sort(function (a, b) { return formationer[b] - formationer[a]; })[0] || "";
  const mall = matcher.find(function (m) { return m.formation === formation; }) || matcher[0];
  const platser = mall.spelare.filter(function (s) { return s.startar; })
    .map(function (s) { return s.position; })
    .sort(function (a, b) { return posDjup(a) - posDjup(b); });

  // Hur bra varje spelare passar på varje plats: positionen hen spelat mest räknas mest
  kandidater.forEach(function (p) {
    const summa = Object.values(p.positioner).reduce(function (a, b) { return a + b; }, 0);
    p.varde = platser.map(function (plats) {
      // En målvakt kan bara stå i mål, och ingen annan kan det
      if ((plats === "G") !== ("G" in p.positioner)) return -1;
      let passar = 0;
      Object.keys(p.positioner).forEach(function (pos) {
        passar = Math.max(passar, posLikhet(pos, plats) * (0.6 + 0.4 * p.positioner[pos] / summa));
      });
      return (p.chans + 0.01) * (1 - REGLER.fel * (1 - passar));
    });
  });

  // Börja med bästa lediga spelaren på varje plats...
  const elva = [];
  platser.forEach(function (_, plats) {
    let bast = null;
    kandidater.forEach(function (p) {
      if (!elva.includes(p) && (!bast || p.varde[plats] > bast.varde[plats])) bast = p;
    });
    elva.push(bast);
  });
  if (elva.includes(null)) return null;

  // ...och byt sedan så länge elvan blir bättre
  const lite = 1e-9;
  let battre = true;
  for (let varv = 0; battre && varv < 50; varv++) {
    battre = false;
    for (let i = 0; i < 11; i++) {
      // Två i elvan byter plats med varandra
      for (let j = i + 1; j < 11; j++) {
        const a = elva[i];
        const b = elva[j];
        if (a.varde[j] + b.varde[i] > a.varde[i] + b.varde[j] + lite) {
          elva[i] = b;
          elva[j] = a;
          battre = true;
        }
      }
      // Någon från bänken tar plats i, och den som stod där flyttar kanske till plats j
      kandidater.forEach(function (p) {
        if (elva.includes(p)) return;
        for (let j = 0; j < 11; j++) {
          const flyttas = j === i ? 0 : elva[i].varde[j] - elva[j].varde[j];
          if (p.varde[i] + flyttas > elva[i].varde[i] + lite) {
            if (j !== i) elva[j] = elva[i];
            elva[i] = p;
            battre = true;
            return;
          }
        }
      });
    }
  }

  // Ordinarie spelare som saknades i senaste truppen och därför inte kom med i elvan
  kandidater.forEach(function (p) {
    if (p.saknades && p.starter >= 2 && !elva.includes(p)) {
      borta.push({ namn: p.spelare.namn, orsak: "Utanför truppen i förra matchen", chans: p.poang / summaVikt });
    }
  });

  // Dela upp i rader enligt formationen: "4-2-3-1" ger 1 (målvakt), 4, 2, 3 och 1
  let storlekar = [1].concat(formation.split("-").map(Number));
  if (storlekar.reduce(function (a, b) { return a + b; }, 0) !== 11) {
    storlekar = [];
    platser.forEach(function (plats, i) {
      if (i === 0 || posDjup(plats) !== posDjup(platser[i - 1])) storlekar.push(0);
      storlekar[storlekar.length - 1]++;
    });
  }
  let nasta = 0;
  const rader = storlekar.map(function (antal) {
    const rad = platser.slice(nasta, nasta + antal).map(function (plats, i) {
      return { plats: plats, p: elva[nasta + i] };
    });
    nasta += antal;
    return rad.sort(function (a, b) { return posSida(a.plats) - posSida(b.plats); }).map(function (r) {
      const p = r.p;
      return {
        id: p.spelare.id,
        namn: p.spelare.namn,
        efternamn: p.spelare.efternamn,
        nummer: p.spelare.nummer,
        position: r.plats,
        chans: Math.min(1, p.chans),
        starter: p.starter,
        mal: p.mal,
        assist: p.assist,
        form: p.form,
        tveksam: p.tveksam || "",
        saknades: Boolean(p.saknades)
      };
    });
  });

  return {
    formation: formation,
    rader: rader,
    borta: borta.sort(function (a, b) { return b.chans - a.chans; }),
    antalMatcher: matcher.length
  };
}

// ============================================
// SKADOR OCH FORM FRÅN PREMIER LEAGUE FANTASY
// Spelarna skrivs på olika sätt hos ESPN och Fantasy, så de paras ihop på namnet.
// ============================================

// Namnet uppdelat i ord, utan accenter: "Jérémy Doku" -> ["jeremy", "doku"]
function spelarord(namn) {
  return (namn || "").replace(/[øØ]/g, "o").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").replace(/ß/g, "ss").replace(/[æÆ]/g, "ae")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ");
}

// Hur säkert det är samma spelare: 3 = samma namn, 0 = inte samma
function namnlikhet(espnNamn, fantasy) {
  const a = spelarord(espnNamn);
  const b = spelarord(fantasy.namn);
  const kort = spelarord(fantasy.kortnamn);
  const finnsI = function (x, y) { return x.every(function (ord) { return y.includes(ord); }); };
  if (a.join(" ") === b.join(" ") || a.join(" ") === kort.join(" ")) return 3;
  // "Gabriel" räcker inte för att vara "Gabriel Jesus", men "Bruno Fernandes" för "Bruno Borges Fernandes"
  if ((a.length > 1 && finnsI(a, b)) || (b.length > 1 && finnsI(b, a))) return 2;
  // Samma efternamn och samma början på förnamnet ("Matt" och "Matthew")
  const sista = a[a.length - 1];
  if (a.length > 1 && (sista === b[b.length - 1] || sista === kort[kort.length - 1]) &&
    a[0].slice(0, 2) === b[0].slice(0, 2)) return 1;
  return 0;
}

function hittaFantasy(espnNamn, lista) {
  let bast = null;
  let poang = 0;
  lista.forEach(function (f) {
    const p = namnlikhet(espnNamn, f);
    if (p > poang) { bast = f; poang = p; }
  });
  return bast;
}

// Läser datumet i t.ex. "Expected back 12 Dec" eller "Suspended until 5 Dec"
function datumINyhet(nyhet, skrevs) {
  const traff = (nyhet || "").match(/(?:back|until) (\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
  if (!traff) return null;
  const manader = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const start = skrevs ? new Date(skrevs) : new Date();
  const datum = new Date(Date.UTC(start.getUTCFullYear(), manader.indexOf(traff[2].toLowerCase()), Number(traff[1])));
  // Året står inte med. Ligger datumet långt före nyheten menas nästa år.
  if (start - datum > 60 * 86400000) datum.setUTCFullYear(datum.getUTCFullYear() + 1);
  return datum;
}

// Kan spelaren vara med i matchen? Svarar null (ja) eller { chans, orsak }
function bedomFranvaro(skadad, avspark) {
  if (!skadad) return null;
  const tillbaka = datumINyhet(skadad.nyhet, skadad.datum);
  const hunnit = tillbaka && tillbaka <= new Date(avspark);
  if (skadad.status === "s") return hunnit ? null : { chans: 0, orsak: "Avstängd" };
  if (skadad.status === "d") {
    const chans = skadad.chans === null || skadad.chans === undefined ? 50 : skadad.chans;
    return { chans: chans / 100, orsak: "Tveksam (" + chans + "%)" };
  }
  return hunnit ? { chans: 0.4, orsak: "Väntas tillbaka lagom till matchen" } : { chans: 0, orsak: "Skadad" };
}
