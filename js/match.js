// Visar en match på match.html: lag, resultat och laguppställningar.
// Vilken match det är står i adressen, t.ex. match.html?id=560606

// Hjälpfunktion: skapar ett element med en klass och en text
function skapa(tagg, klass, text) {
  const element = document.createElement(tagg);
  if (klass) element.className = klass;
  if (text !== undefined) element.textContent = text;
  return element;
}

function skapaLogga(lag) {
  const logga = document.createElement("img");
  logga.src = lag.crest;
  logga.alt = "";
  return logga;
}

// Text under resultatet, t.ex. "Slut" eller "Avspark tis 20 okt 21:00"
// ("kort" hoppar över datumet, som redan står i matchhuvudet)
function statusText(match, kort) {
  if (match.status === "FINISHED") return "Slut";
  if (match.status === "IN_PLAY") return "Pågår";
  if (match.status === "PAUSED") return "Halvtid";
  if (match.status === "POSTPONED") return "Uppskjuten";
  if (match.status === "CANCELLED") return "Inställd";
  if (kort) return "Avspark";
  return "Avspark " + new Date(match.utcDate).toLocaleString("sv-SE", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
  });
}

function harStartat(match) {
  return ["IN_PLAY", "PAUSED", "FINISHED"].includes(match.status);
}

// Målen under resultatet: hemmalagets till vänster, bortalagets till höger,
// t.ex. "⚽ James Maddison 14'". Klick på målskytten öppnar spelarsidan.
function byggMal(mal, match) {
  const ruta = skapa("div", "ma-mal");
  ["hemma", "borta"].forEach(function (sida) {
    const kolumn = skapa("div", "ma-malkolumn " + sida);
    mal.filter(function (m) { return m.lag === sida; }).forEach(function (m) {
      const rad = skapa("div", "ma-malrad");
      rad.appendChild(skapaIkon("boll", "ma-boll"));
      // Vid självmål tillhör målskytten det andra laget
      const spelarensLag = (sida === "hemma") !== m.sjalvmal ? match.homeTeam : match.awayTeam;
      const namn = skapa("a", "ma-malskytt", m.spelare);
      namn.href = spelarLank(m.spelare, spelarensLag.name || spelarensLag.shortName);
      rad.appendChild(namn);
      rad.appendChild(skapa("span", "ma-minut", m.minut + (m.straff ? " (str)" : "") + (m.sjalvmal ? " (självmål)" : "")));
      if (m.assist) rad.appendChild(skapa("div", "ma-assist", "Assist: " + m.assist));
      kolumn.appendChild(rad);
    });
    ruta.appendChild(kolumn);
  });
  return ruta;
}

// Fliken Översikt: målen (med assist), halvtidsresultat och domare
function byggOversikt(match, mal) {
  const ruta = skapa("div", "ma-oversikt");

  if (harStartat(match)) {
    ruta.appendChild(skapa("h3", "mr-dag", "Mål"));
    const malen = (mal && mal.mal) || [];
    if (malen.length > 0) {
      ruta.appendChild(byggMal(malen, match));
    } else {
      ruta.appendChild(skapa("p", "ma-fakta", "Inga mål än."));
    }
  } else {
    ruta.appendChild(skapa("p", "ma-fakta", statusText(match)));
  }

  // Halvtid och domare, om vi vet dem
  const fakta = [];
  if (harStartat(match) && match.score.halfTime.home !== null) {
    fakta.push("Halvtid " + match.score.halfTime.home + " – " + match.score.halfTime.away);
  }
  const domare = (match.referees || []).find(function (d) { return d.type === "REFEREE"; });
  if (domare) fakta.push("Domare: " + domare.name);
  if (fakta.length > 0) ruta.appendChild(skapa("div", "ma-fakta", fakta.join(" · ")));

  return ruta;
}

// Små ikoner i matchhuvudet, ritade som SVG
const IKONER = {
  // Fotboll: målen
  boll: '<circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z" fill="currentColor"/>' +
    '<path d="M12 8.2V3M15.6 10.8l5-1.6M14.2 15l3.1 4.3M9.8 15l-3.1 4.3M8.4 10.8l-5-1.6" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  kalender: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  arena: '<ellipse cx="12" cy="9" rx="9" ry="4" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M3 9v6c0 2.2 4 4 9 4s9-1.8 9-4V9" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  sol: '<circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  halvklart: '<circle cx="8.5" cy="8.5" r="4" fill="currentColor" opacity="0.6"/><path d="M7 19a4 4 0 0 1 .4-8 5 5 0 0 1 9.3 1.3A3.4 3.4 0 0 1 17 19z" fill="currentColor"/>',
  moln: '<path d="M7 18a4.5 4.5 0 0 1 .4-9 5.5 5.5 0 0 1 10.3 1.4A3.8 3.8 0 0 1 17.5 18z" fill="currentColor"/>',
  dimma: '<path d="M4 8h16M3 12h18M5 16h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  regn: '<path d="M7 14a4 4 0 0 1 .4-8 5 5 0 0 1 9.3 1.3A3.4 3.4 0 0 1 17 14z" fill="currentColor"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  sno: '<path d="M7 14a4 4 0 0 1 .4-8 5 5 0 0 1 9.3 1.3A3.4 3.4 0 0 1 17 14z" fill="currentColor"/><g fill="currentColor"><circle cx="8" cy="18" r="1.2"/><circle cx="12" cy="20" r="1.2"/><circle cx="16" cy="18" r="1.2"/></g>',
  aska: '<path d="M7 13a4 4 0 0 1 .4-8 5 5 0 0 1 9.3 1.3A3.4 3.4 0 0 1 17 13z" fill="currentColor"/><path d="M12.5 13l-3 5h2.5l-1 4 4-6h-2.5l1.5-3z" fill="currentColor"/>'
};

function skapaIkon(namn, klass) {
  const ikon = skapa("span", "ma-ikon" + (klass ? " " + klass : ""));
  ikon.setAttribute("aria-hidden", "true");
  ikon.innerHTML = '<svg viewBox="0 0 24 24">' + IKONER[namn] + "</svg>";
  return ikon;
}

// Open-Meteos väderkoder (WMO) som ikon och text
function vaderFor(kod) {
  if (kod === 0) return ["sol", "Klart"];
  if (kod <= 2) return ["halvklart", "Halvklart"];
  if (kod === 3) return ["moln", "Mulet"];
  if (kod <= 48) return ["dimma", "Dimma"];
  if (kod <= 57) return ["regn", "Duggregn"];
  if (kod <= 67) return ["regn", "Regn"];
  if (kod <= 77) return ["sno", "Snö"];
  if (kod <= 82) return ["regn", "Regnskurar"];
  if (kod <= 86) return ["sno", "Snöbyar"];
  return ["aska", "Åska"];
}

// Raden med datum, arena och väder
function byggMatchinfo(match, info) {
  const rad = skapa("div", "ma-info");
  function del(ikon, text, element) {
    const ruta = element || skapa("span");
    ruta.className = "ma-infodel";
    ruta.appendChild(skapaIkon(ikon));
    ruta.appendChild(skapa("span", "", text));
    rad.appendChild(ruta);
    return ruta;
  }
  const avspark = new Date(match.utcDate);
  del("kalender", avspark.toLocaleDateString("sv-SE", { weekday: "short", day: "numeric", month: "long" }) +
    ", " + avspark.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }));
  if (info && info.arena) del("arena", info.arena);
  if (info && info.vader) {
    const vader = vaderFor(info.vader.kod);
    // Open-Meteo vill att man länkar till dem där vädret visas
    const lank = document.createElement("a");
    lank.href = "https://open-meteo.com/";
    lank.target = "_blank";
    lank.rel = "noopener";
    del(vader[0], info.vader.grader + "° " + vader[1], lank).title =
      "Vädret vid avspark. Vind " + info.vader.vind + " m/s. Väderdata från Open-Meteo.com";
  }
  return rad;
}

// Efternamnet: "James Maddison" -> "Maddison", "Micky van de Ven" -> "van de Ven"
function efternamn(namn) {
  const ord = namn.split(" ");
  return ord.length > 1 ? ord.slice(1).join(" ") : namn;
}

// Målskyttarna under resultatet: hemmalaget till vänster, bollen i mitten, bortalaget till
// höger. Flera mål av samma spelare står på en rad: "Maddison 35', 70'".
// Klick på målskytten öppnar spelarsidan.
function byggMalskyttar(mal, match) {
  const ruta = skapa("div", "ma-skyttar");
  function kolumn(sida) {
    const lista = skapa("div", "ma-skyttkolumn " + sida);
    const skyttar = new Map();
    mal.filter(function (m) { return m.lag === sida && m.spelare; }).forEach(function (m) {
      const nyckel = m.spelare + (m.sjalvmal ? "|sjalvmal" : "");
      if (!skyttar.has(nyckel)) skyttar.set(nyckel, []);
      skyttar.get(nyckel).push(m);
    });
    // Har två målskyttar samma efternamn skrivs hela namnet
    const namnen = Array.from(skyttar.values()).map(function (l) { return efternamn(l[0].spelare); });
    skyttar.forEach(function (malen) {
      const forsta = malen[0];
      const kort = efternamn(forsta.spelare);
      const dubbel = namnen.filter(function (n) { return n === kort; }).length > 1;
      // Vid självmål tillhör målskytten det andra laget
      const spelarensLag = (sida === "hemma") !== forsta.sjalvmal ? match.homeTeam : match.awayTeam;
      const rad = skapa("div", "ma-skytt");
      const namn = skapa("a", "ma-malskytt", dubbel ? forsta.spelare : kort);
      namn.href = spelarLank(forsta.spelare, spelarensLag.name || spelarensLag.shortName);
      namn.title = forsta.spelare;
      rad.appendChild(namn);
      rad.appendChild(document.createTextNode(" " + malen.map(function (m) {
        return m.minut + (m.straff ? " (str)" : "");
      }).join(", ") + (forsta.sjalvmal ? " (självmål)" : "")));
      lista.appendChild(rad);
    });
    return lista;
  }
  ruta.appendChild(kolumn("hemma"));
  ruta.appendChild(skapaIkon("boll", "ma-bollikon"));
  ruta.appendChild(kolumn("borta"));
  return ruta;
}

// Överst: turnering och omgång, datum, arena och väder, lagen och resultatet (eller
// avsparkstiden) och målskyttarna
function byggHuvud(match, info) {
  const huvud = skapa("div", "ma-huvud");

  const topp = skapa("div", "ma-topp");
  const tillbaka = skapa("a", "liga-tillbaka", "‹ Matcher");
  tillbaka.href = "matcher.html";
  topp.appendChild(tillbaka);
  topp.appendChild(skapa("div", "ma-turnering", match.competition.name +
    (match.matchday ? " Omgång " + match.matchday : "")));
  huvud.appendChild(topp);
  huvud.appendChild(byggMatchinfo(match, info));

  const rad = skapa("div", "ma-lagrad");
  [match.homeTeam, null, match.awayTeam].forEach(function (lag) {
    if (lag === null) {
      const mitten = skapa("div", "ma-mitten");
      const resultat = harStartat(match)
        ? match.score.fullTime.home + " – " + match.score.fullTime.away
        : new Date(match.utcDate).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
      mitten.appendChild(skapa("div", "ma-resultat", resultat));
      // Pågående match får röd text, samma som LIVE i matchlistan
      const pagar = match.status === "IN_PLAY" || match.status === "PAUSED";
      mitten.appendChild(skapa("div", "ma-status" + (pagar ? " live" : ""), statusText(match, true)));
      rad.appendChild(mitten);
      return;
    }
    const ruta = skapa("div", "ma-lag");
    if (lag.crest) ruta.appendChild(skapaLogga(lag));
    gorTillTruppLank(ruta, lag);   // klick på laget (märke eller namn) visar truppen
    ruta.appendChild(skapa("div", "ma-lagnamn", lag.shortName || lag.name));
    rad.appendChild(ruta);
  });
  huvud.appendChild(rad);
  if (harStartat(match) && info && info.mal && info.mal.length > 0) {
    huvud.appendChild(byggMalskyttar(info.mal, match));
  }
  return huvud;
}

// Spelarens ansikte i en cirkel. Hittas ingen bild visas tröjnumret i stället.
function byggAnsikte(spelare, lagnamn) {
  const bild = document.createElement("img");
  bild.className = "ma-ansikte";
  bild.alt = "";
  bild.onerror = function () {
    bild.replaceWith(skapa("div", "ma-nummer", spelare.nummer));
  };
  // "v=2" ger nya adresser, så att webbläsaren inte använder gamla sparade (ibland felaktiga) bilder
  bild.src = API_BAS_URL + "/spelarbild?v=2&namn=" + encodeURIComponent(spelare.namn) +
    "&lag=" + encodeURIComponent(lagnamn);
  return bild;
}

// Adressen till en spelares egen sida
function spelarLank(namn, lagnamn) {
  return "spelare.html?namn=" + encodeURIComponent(namn) + "&lag=" + encodeURIComponent(lagnamn);
}

// En planhalva. Hemmalaget har målvakten längst ner, bortalaget längst upp.
// "lag.rader" kommer färdiga från mellanhanden: målvakten först, sedan bakifrån
// och framåt, och varje rad från lagets vänsterkant till högerkant.
function byggPlanhalva(lag, arHemma, lagnamn) {
  const halva = skapa("div", "ma-halva" + (arHemma ? " hemma" : " borta"));
  if (!lag) {
    halva.appendChild(skapa("div", "ma-saknas", "Ingen uppställning hittades"));
    return halva;
  }
  lag.rader.forEach(function (rad) {
    const radElement = skapa("div", "ma-rad");
    // Bortalaget står vänt mot hemmalaget, så deras vänsterkant är vår högerkant
    (arHemma ? rad : rad.slice().reverse()).forEach(function (spelare) {
      // Varje spelare på planen är en länk till spelarsidan
      const ruta = skapa("a", "ma-spelare");
      ruta.href = spelarLank(spelare.namn, lagnamn);
      ruta.title = spelare.namn + (spelare.info ? "\n" + spelare.info : "");
      const ansikte = skapa("div", "ma-ansiktsruta");
      ansikte.appendChild(byggAnsikte(spelare, lagnamn));
      if (spelare.tveksam) ansikte.appendChild(skapa("span", "ma-marke tveksam", "?"));
      ruta.appendChild(ansikte);
      ruta.appendChild(skapa("div", "ma-namn", spelare.efternamn));
      radElement.appendChild(ruta);
    });
    halva.appendChild(radElement);
  });
  return halva;
}

function byggUppstallning(data, match) {
  const sektion = skapa("div", "ma-uppstallning");

  if (!data || data.typ === "saknas") {
    sektion.appendChild(skapa("p", "mr-meddelande", "Laguppställningen finns inte för den här matchen än."));
    if (data && data.orsak) console.warn("Uppställning saknas:", data.orsak);
    return sektion;
  }

  if (data.typ === "forvantad") {
    sektion.appendChild(skapa("p", "ma-forklaring", data.analys
      ? "Förväntade startelvor, uträknade från de senaste matcherna, frånvaro och form."
      : "Förväntade startelvor: lagens startelvor från deras förra match."));
  }

  // Lagnamn och formation. På datorn står de bredvid varandra ovanför den liggande planen,
  // på mobilen över och under den stående planen (se CSS).
  function etikett(lag, fdLag) {
    return (fdLag.shortName || fdLag.name) + (lag && lag.formation ? "  " + lag.formation : "");
  }

  sektion.appendChild(skapa("div", "ma-formation borta", etikett(data.lag[1], match.awayTeam)));
  const plan = skapa("div", "ma-plan");
  plan.appendChild(byggPlanhalva(data.lag[1], false, match.awayTeam.name || match.awayTeam.shortName));
  plan.appendChild(byggPlanhalva(data.lag[0], true, match.homeTeam.name || match.homeTeam.shortName));
  sektion.appendChild(plan);
  sektion.appendChild(skapa("div", "ma-formation hemma", etikett(data.lag[0], match.homeTeam)));

  return sektion;
}

// ============================================
// SKADELISTA
// Kommer från Premier Leagues Fantasy-API, så den finns bara för Premier League-lag.
// ============================================

// Lagnamn utan accenter, "FC" och skiljetecken, uppdelat i ord
function namnord(namn) {
  return (namn || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ").replace(/\b(fc|afc)\b/g, " ").trim().split(/\s+/);
}

// Samma lag om förkortningen är lika, eller om det kortare namnet är början på det längre
// ("Tottenham" och "Tottenham Hotspur")
function sammaLag(skadelag, lag) {
  if (skadelag.kort === lag.tla) return true;
  const a = namnord(skadelag.namn);
  return [lag.shortName, lag.name].some(function (namn) {
    const b = namnord(namn);
    const kort = a.length <= b.length ? a : b;
    const lang = kort === a ? b : a;
    return kort.every(function (ord, i) { return ord === lang[i]; });
  });
}

// Fantasy-API:et skriver på engelska, de vanligaste orden översätts
const SKADEORD = [
  [/Unknown return date/i, "okänt när han är tillbaka"],
  [/Expected back/i, "väntas tillbaka"],
  [/(\d+)% chance of playing/i, "$1% chans att spela"],
  [/Suspended until/i, "Avstängd till"],
  [/Knee injury/i, "Knäskada"],
  [/Ankle injury/i, "Fotledsskada"],
  [/Hamstring injury/i, "Skada i baksida lår"],
  [/Groin injury/i, "Ljumskskada"],
  [/Calf injury/i, "Vadskada"],
  [/Thigh injury/i, "Lårskada"],
  [/Back injury/i, "Ryggskada"],
  [/Foot injury/i, "Fotskada"],
  [/Shoulder injury/i, "Axelskada"],
  [/Muscle injury/i, "Muskelskada"],
  [/Illness/i, "Sjuk"]
];

function oversatt(text) {
  return SKADEORD.reduce(function (t, par) { return t.replace(par[0], par[1]); }, text || "");
}

function statusEtikett(spelare) {
  if (spelare.status === "s") return "Avstängd";
  if (spelare.status === "d") return "Tveksam" + (spelare.chans !== null ? " " + spelare.chans + "%" : "");
  return "Skadad";
}

function byggSkadekolumn(lag, skador) {
  const kolumn = skapa("div", "ma-skadekolumn");
  kolumn.appendChild(skapa("h3", "re-turnering", lag.shortName || lag.name));

  const skadelag = skador ? skador.find(function (s) { return sammaLag(s, lag); }) : null;
  if (!skadelag) {
    kolumn.appendChild(skapa("p", "ma-skadeinfo", "Skadelista finns bara för Premier League-lag."));
    return kolumn;
  }
  if (skadelag.spelare.length === 0) {
    kolumn.appendChild(skapa("p", "ma-skadeinfo", "Inga skadade eller avstängda spelare."));
    return kolumn;
  }
  skadelag.spelare.forEach(function (spelare) {
    const rad = skapa("div", "ma-skada");
    const topp = skapa("div", "ma-skadetopp");
    topp.appendChild(skapa("span", "ma-skadenamn", spelare.kortnamn || spelare.namn));
    topp.appendChild(skapa("span", "ma-skadestatus status-" + spelare.status, statusEtikett(spelare)));
    rad.appendChild(topp);
    if (spelare.nyhet) rad.appendChild(skapa("div", "ma-skadeinfo", oversatt(spelare.nyhet)));
    rad.title = spelare.namn;
    kolumn.appendChild(rad);
  });
  return kolumn;
}

// Skadelistan visas bara inför och under matchen, för den visar dagens skador
// (för en färdig match blir det ingen flik alls)
function byggSkadelista(skador, match) {
  if (match.status === "FINISHED") return null;
  const sektion = skapa("div", "ma-skadelista");
  const kolumner = skapa("div", "ma-skadekolumner");
  kolumner.appendChild(byggSkadekolumn(match.homeTeam, skador));
  kolumner.appendChild(byggSkadekolumn(match.awayTeam, skador));
  sektion.appendChild(kolumner);
  return sektion;
}

// ============================================
// FÖRVÄNTAD STARTELVA
// Hämtar underlaget och låter js/startelva.js räkna ut elvorna
// ============================================

// Spelade matcher ändras inte, så de behöver bara hämtas en gång
const hamtadeTrupper = {};

function hamtaTrupper(id) {
  if (!hamtadeTrupper[id]) {
    hamtadeTrupper[id] = hamtaFranApi("/trupper?id=" + id).then(function (data) {
      if (!data) delete hamtadeTrupper[id];   // försök igen nästa gång
      return data;
    });
  }
  return hamtadeTrupper[id];
}

async function raknaUtStartelva(lag, liga, fdLag, match, skador) {
  const svar = await Promise.all([
    Promise.all(lag.matcher.map(hamtaTrupper)),
    hamtaFranApi("/lagtrupp?liga=" + liga + "&id=" + lag.id)
  ]);
  const matcher = svar[0].filter(Boolean).map(function (m) {
    const eget = m.lag.find(function (l) { return l.id === lag.id; });
    return eget ? { turnering: m.turnering, datum: m.datum, formation: eget.formation, spelare: eget.spelare } : null;
  }).filter(Boolean);
  if (matcher.filter(harElva).length < 2) return null;   // för lite att räkna på

  const skadelag = skador ? skador.find(function (s) { return sammaLag(s, fdLag); }) : null;
  return beraknaStartelva(matcher, {
    turnering: liga,
    trupp: svar[1] && Object.keys(svar[1]).length >= 15 ? svar[1] : null,
    harSkadelista: Boolean(skadelag),
    franvaro: function (spelare) {
      return skadelag ? bedomFranvaro(hittaFantasy(spelare.namn, skadelag.spelare), match.utcDate) : null;
    },
    form: function (spelare) {
      if (!skadelag || !skadelag.form) return null;
      const f = hittaFantasy(spelare.namn, skadelag.form);
      return f ? Math.min(1, f.form / 8) : 0;
    }
  });
}

// Byter ut förra matchens elvor mot de uträknade. Går det inte att räkna ut en elva
// visas lagets förra startelva som tidigare.
async function raknaUtStartelvor(uppstallning, match, skador) {
  if (!uppstallning.underlag) return;
  try {
    const elvor = await Promise.all([match.homeTeam, match.awayTeam].map(function (fdLag, i) {
      return raknaUtStartelva(uppstallning.underlag.lag[i], uppstallning.underlag.liga, fdLag, match, skador);
    }));
    if (!elvor[0] || !elvor[1]) return;
    elvor.forEach(function (elva) {
      elva.rader.forEach(function (rad) {
        rad.forEach(function (s) {
          s.info = "Har startat " + s.starter + " av de " + elva.antalMatcher + " senaste matcherna" +
            (s.tveksam ? "\n" + s.tveksam : "");
        });
      });
    });
    uppstallning.lag = elvor;
    uppstallning.analys = true;
  } catch (fel) {
    console.error("Kunde inte räkna ut startelvorna:", fel);
  }
}

// "2 mål, 1 assist"
function formText(spelare) {
  const delar = [];
  if (spelare.mal > 0) delar.push(spelare.mal + " mål");
  if (spelare.assist > 0) delar.push(spelare.assist + " assist");
  return delar.join(", ");
}

// Högra rutan inför matchen: vilka som är borta, tveksamma och i form
function visaAnalys(sidokort, data, match) {
  sidokort.replaceChildren(skapa("h2", "fo-sidorubrik", "Analys"));

  function grupp(rubrik, rader, lagnamn) {
    if (rader.length === 0) return;
    sidokort.appendChild(skapa("div", "ma-analysrubrik", rubrik));
    rader.forEach(function (r) {
      const rad = skapa("a", "ma-analysrad");
      rad.href = spelarLank(r.namn, lagnamn);
      rad.appendChild(skapa("span", "ma-analysnamn", r.namn));
      rad.appendChild(skapa("span", "ma-analysinfo", r.info));
      sidokort.appendChild(rad);
    });
  }

  [match.homeTeam, match.awayTeam].forEach(function (fdLag, i) {
    const lag = data.lag[i];
    const lagnamn = fdLag.name || fdLag.shortName;
    const elvan = lag.rader.reduce(function (a, b) { return a.concat(b); }, []);
    sidokort.appendChild(skapa("h3", "re-turnering", fdLag.shortName || fdLag.name));
    // Högst sju rader per lag, så att båda lagen får plats
    const borta = lag.borta.slice(0, 4);
    const tveksamma = elvan.filter(function (s) { return s.tveksam; }).slice(0, 2);
    grupp("Borta", borta.map(function (s) {
      return { namn: s.namn, info: s.orsak };
    }), lagnamn);
    grupp("Tveksamma", tveksamma.map(function (s) {
      return { namn: s.namn, info: s.tveksam };
    }), lagnamn);
    grupp("I form", elvan.filter(function (s) { return s.mal + s.assist >= 2; })
      .sort(function (a, b) { return b.mal + 0.7 * b.assist - a.mal - 0.7 * a.assist; })
      .slice(0, Math.min(3, 7 - borta.length - tveksamma.length)).map(function (s) {
        return { namn: s.namn, info: formText(s) };
      }), lagnamn);
  });
  sidokort.appendChild(skapa("p", "ma-analysfot", "Räknat på lagens fem senaste matcher." +
    (data.underlag.liga === "eng.1" ? "" : " Skadelista finns bara för Premier League, annars räknas den som saknades i truppen senast.")));
}

// Högra rutan: avbytarna för båda lagen
function visaAvbytare(data, match) {
  const sidokort = document.getElementById("sidokort");
  sidokort.replaceChildren(skapa("h2", "fo-sidorubrik", "Avbytare"));

  if (data && data.analys) {
    visaAnalys(sidokort, data, match);
    return;
  }

  if (!data || data.typ !== "riktig") {
    sidokort.appendChild(skapa("p", "re-meddelande", "Avbytarna visas när laguppställningen är släppt."));
    return;
  }

  [[data.lag[0], match.homeTeam], [data.lag[1], match.awayTeam]].forEach(function (par) {
    sidokort.appendChild(skapa("h3", "re-turnering", par[1].shortName || par[1].name));
    par[0].avbytare.forEach(function (spelare) {
      const rad = skapa("a", "ma-avbytare");
      rad.href = spelarLank(spelare.namn, par[1].name || par[1].shortName);
      rad.appendChild(skapa("span", "ma-avbytare-nr", spelare.nummer));
      rad.appendChild(skapa("span", "", spelare.namn));
      sidokort.appendChild(rad);
    });
  });
}

async function visaMatch() {
  const kort = document.getElementById("match");
  const id = new URLSearchParams(window.location.search).get("id");

  if (!id) {
    kort.replaceChildren(skapa("p", "mr-meddelande", "Ingen match vald."));
    return;
  }

  if (kort.children.length === 0) {
    kort.appendChild(skapa("p", "mr-meddelande", "Hämtar matchen..."));
  }

  const [match, uppstallning, skador, mal] = await Promise.all([
    hamtaFranApi("/matches/" + id),
    // "v=2" ger nya adresser, så att webbläsaren inte använder sparade svar i den gamla formen
    hamtaFranApi("/uppstallning?v=2&id=" + id),
    hamtaFranApi("/skador?v=2"),
    hamtaFranApi("/mal?id=" + id)
  ]);

  if (!match) {
    // Misslyckas en uppdatering behåller vi det som redan visas
    if (!kort.querySelector(".ma-huvud")) {
      kort.replaceChildren(skapa("p", "mr-meddelande", "Kunde inte hämta matchen. Vänta en minut och ladda om sidan."));
    }
    return;
  }

  if (uppstallning && uppstallning.typ === "forvantad") {
    await raknaUtStartelvor(uppstallning, match, skador);
  }

  document.title = "JodaFoot – " + (match.homeTeam.shortName || match.homeTeam.name) +
    " – " + (match.awayTeam.shortName || match.awayTeam.name);
  // Lagen och resultatet står alltid överst, resten ligger i flikar så att inget behöver skrollas.
  // Innan matchen har börjat finns inget att visa i översikten, då öppnas uppställningen först.
  kort.replaceChildren(byggHuvud(match, mal), byggFlikar([
    { namn: "Översikt", innehall: byggOversikt(match, mal) },
    { namn: "Uppställning", innehall: byggUppstallning(uppstallning, match) },
    { namn: "Skadelista", innehall: byggSkadelista(skador, match) }
  ], { adress: true, vald: harStartat(match) ? "Översikt" : "Uppställning" }));
  visaAvbytare(uppstallning, match);

  // Uppdatera varje minut tills matchen är slut
  if (match.status !== "FINISHED" && !uppdaterar) {
    uppdaterar = setInterval(visaMatch, 65000);
  }
  if (match.status === "FINISHED" && uppdaterar) {
    clearInterval(uppdaterar);
  }
}

let uppdaterar = null;

visaMatch();
