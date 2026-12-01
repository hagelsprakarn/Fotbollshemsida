// Lagsidan (sok.html): ett lags trupp. Man kommer hit från sökfältet längst upp (js/sokfalt.js)
// eller genom att klicka på ett klubbmärke. Klickar man på en spelare öppnas spelarsidan.
// Valt lag och spelare står i adressen, t.ex. sok.html?lag=5&spelare=8004

// Hjälpfunktion: skapar ett element med en klass och en text
function skapa(tagg, klass, text) {
  const element = document.createElement(tagg);
  if (klass) element.className = klass;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Alla lag (med trupp) från mellanhanden. Hämtas en gång när sidan laddas.
let allaLag = [];

// Hittar ett lag med namnet, t.ex. "Liverpool" -> "Liverpool FC". Det kortare namnet
// måste vara början på det längre, så att "Manchester United" inte blir Manchester City.
function hittaLagMedNamn(namn) {
  if (!namn) return null;
  function ord(text) {
    return forenkla(text).replace(/[^a-z0-9 ]/g, " ").replace(/\b(fc|afc|cf)\b/g, " ").trim().split(/\s+/);
  }
  const sokOrd = ord(namn);
  return allaLag.find(function (l) {
    return [l.namn, l.kort].some(function (lagnamn) {
      const lagOrd = ord(lagnamn);
      const kort = sokOrd.length <= lagOrd.length ? sokOrd : lagOrd;
      const lang = kort === sokOrd ? lagOrd : sokOrd;
      return kort[0] !== "" && kort.every(function (o, i) { return o === lang[i]; });
    });
  }) || null;
}

// Gör söktexten jämförbar: små bokstäver och inga accenter ("Müller" hittas med "muller")
function forenkla(text) {
  return (text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// football-data skriver positionerna på engelska, t.ex. "Goalkeeper" eller "Centre-Back"
const POSITIONER = ["Målvakter", "Försvarare", "Mittfältare", "Anfallare"];

function positionsgrupp(position) {
  if (/goalkeeper/i.test(position)) return 0;
  if (/back|defen/i.test(position)) return 1;
  if (/midfield/i.test(position)) return 2;
  return 3;
}

function alder(fodd) {
  if (!fodd) return "";
  const dag = new Date(fodd);
  const nu = new Date();
  let ar = nu.getFullYear() - dag.getFullYear();
  if (nu.getMonth() < dag.getMonth() || (nu.getMonth() === dag.getMonth() && nu.getDate() < dag.getDate())) ar--;
  return ar;
}

function skapaLogga(adress, klass) {
  const logga = document.createElement("img");
  logga.className = klass || "";
  logga.src = adress;
  logga.alt = "";
  return logga;
}

// Spelarens ansikte. Hittas ingen bild visas initialerna i stället.
function byggAnsikte(spelare, lag, klass) {
  const bild = document.createElement("img");
  bild.className = klass;
  bild.alt = "";
  bild.onerror = function () {
    const initialer = spelare.namn.split(" ").map(function (ord) { return ord[0]; }).join("").slice(0, 2);
    bild.replaceWith(skapa("div", klass + " sok-initialer", initialer));
  };
  // "v=2" ger nya adresser, så att webbläsaren inte använder gamla sparade (ibland felaktiga) bilder
  bild.src = API_BAS_URL + "/spelarbild?v=2&namn=" + encodeURIComponent(spelare.namn) +
    "&lag=" + encodeURIComponent(lag.namn);   // hela namnet, "Barça" känns inte igen som Barcelona
  return bild;
}

// Sparar valt lag och spelare i adressen, så att det finns kvar om man laddar om
function uppdateraAdress(lag, spelare) {
  const delar = [];
  if (lag) delar.push("lag=" + lag.id);
  if (spelare) delar.push("spelare=" + spelare.id);
  history.replaceState(null, "", "sok.html" + (delar.length ? "?" + delar.join("&") : ""));
}

// Öppnar spelarsidan. Först sparas laget och spelaren i adressen, så att man kommer
// tillbaka till lagets trupp med spelaren markerad när man trycker på Tillbaka.
function oppnaSpelare(spelare, lag) {
  uppdateraAdress(lag, spelare);
  window.location.href = "spelare.html?namn=" + encodeURIComponent(spelare.namn) +
    "&lag=" + encodeURIComponent(lag.namn);
}

// ============================================
// ETT LAGS TRUPP
// ============================================

function visaTrupp(lag, valdSpelare) {
  const innehall = document.getElementById("sok-innehall");
  innehall.replaceChildren();
  uppdateraAdress(lag, valdSpelare);
  document.title = "JodaFoot – " + lag.kort;

  // Tillbaka går till sidan man kom från på JodaFoot, annars till Följer
  const tillbaka = skapa("a", "liga-tillbaka", "‹ Tillbaka");
  tillbaka.href = "foljer.html";
  tillbaka.addEventListener("click", function (e) {
    if (document.referrer.indexOf(window.location.host) >= 0) {
      e.preventDefault();
      history.back();
    }
  });
  innehall.appendChild(tillbaka);

  const huvud = skapa("div", "sok-laghuvud");
  huvud.appendChild(skapaLogga(lag.logga, "sok-storlogga"));
  huvud.appendChild(skapa("h2", "sok-lagnamn", lag.namn));
  huvud.appendChild(skapa("div", "sok-info", lag.ligor.join(" · ")));
  // Tränaren: football-data har ibland gamla uppgifter, så vi frågar också klubbens
  // Wikipedia-sida (via mellanhanden) och använder den om den har ett namn
  const tranare = skapa("div", "sok-tranare", lag.tranare ? "Tränare: " + lag.tranare : "");
  huvud.appendChild(tranare);
  hamtaFranApi("/tranare?lag=" + encodeURIComponent(lag.namn)).then(function (svar) {
    if (svar && svar.tranare) tranare.textContent = "Tränare: " + svar.tranare;
  });
  innehall.appendChild(huvud);

  if (lag.spelare.length === 0) {
    innehall.appendChild(skapa("p", "mr-meddelande", "Truppen finns inte för det här laget."));
  }

  // En flik per position (målvakter, försvarare, mittfältare, anfallare), med spelarna
  // i två kolumner, så att truppen inte behöver skrollas
  const flikar = POSITIONER.map(function (rubrik, grupp) {
    const ispelare = lag.spelare.filter(function (s) { return positionsgrupp(s.position) === grupp; });
    if (ispelare.length === 0) return { namn: rubrik, innehall: null };
    const rutnat = skapa("div", "sok-truppnat");
    ispelare.forEach(function (s) {
      const rad = skapa("div", "sok-rad" + (valdSpelare && s.id === valdSpelare.id ? " vald" : ""));
      rad.appendChild(byggAnsikte(s, lag, "sok-ansikte"));
      const text = skapa("div", "sok-text");
      text.appendChild(skapa("div", "sok-namn", s.namn));
      const info = [];
      if (s.fodd) info.push(alder(s.fodd) + " år");
      if (s.land) info.push(s.land);
      text.appendChild(skapa("div", "sok-info", info.join(" · ")));
      rad.appendChild(text);
      rad.addEventListener("click", function () { oppnaSpelare(s, lag); });
      rutnat.appendChild(rad);
    });
    return { namn: rubrik, innehall: rutnat };
  });

  // Kommer man tillbaka från en spelarsida öppnas fliken med den spelaren, som är markerad
  innehall.appendChild(byggFlikar(flikar, {
    vald: valdSpelare ? POSITIONER[positionsgrupp(valdSpelare.position)] : null
  }));
  const vald = innehall.querySelector(".sok-rad.vald");
  if (vald) vald.scrollIntoView({ block: "nearest" });
}

// ============================================
// START
// ============================================

async function startaSok() {
  const innehall = document.getElementById("sok-innehall");
  const parametrar = new URLSearchParams(window.location.search);

  // Inget lag valt: visa var man söker
  if (!parametrar.get("lag") && !parametrar.get("lagnamn")) {
    visaSokLage("");
    return;
  }

  innehall.appendChild(skapa("p", "mr-meddelande", "Hämtar laget..."));
  const data = await hamtaFranApi("/sokdata");
  if (!data || !data.lag || data.lag.length === 0) {
    innehall.replaceChildren(skapa("p", "mr-meddelande", "Kunde inte hämta laget. Vänta en minut och ladda om sidan."));
    return;
  }
  allaLag = data.lag;

  // Laget kan anges med id (?lag=81) eller med namn (?lagnamn=Liverpool)
  const lag = allaLag.find(function (l) { return String(l.id) === parametrar.get("lag"); }) ||
    hittaLagMedNamn(parametrar.get("lagnamn"));
  if (lag) {
    const spelare = lag.spelare.find(function (s) { return String(s.id) === parametrar.get("spelare"); });
    visaTrupp(lag, spelare);
  } else {
    // Hittades inte laget söker vi på namnet i stället
    visaSokLage(parametrar.get("lagnamn") || "");
  }
}

// Ber besökaren använda sökfältet längst upp
function visaSokLage(sokord) {
  const innehall = document.getElementById("sok-innehall");
  innehall.replaceChildren(skapa("p", "sok-tomt", sokord
    ? "Laget " + sokord + " finns inte bland lagen på JodaFoot."
    : "Sök efter ett lag eller en spelare i sökfältet längst upp."));
  const falt = document.getElementById("toppsok-falt");
  if (falt && !sokord) falt.focus();
}

startaSok();
