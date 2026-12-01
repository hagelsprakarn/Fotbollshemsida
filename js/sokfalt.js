// Sökfältet längst upp i mitten på alla sidor. Resultaten visas i en ruta under fältet:
// klick på ett lag öppnar truppen (sok.html), klick på en spelare öppnar spelarsidan.
// Allt ligger i en egen funktion, så att namnen inte krockar med sidornas egna funktioner.

(function () {
  const layout = document.querySelector(".startsida-layout");
  if (!layout) return;

  const MAX_LAG = 4;
  const MAX_SPELARE = 8;

  function skapa(tagg, klass, text) {
    const element = document.createElement(tagg);
    if (klass) element.className = klass;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  // Gör text jämförbar: små bokstäver och inga accenter ("Müller" hittas med "muller")
  function forenkla(text) {
    return (text || "").replace(/ø/gi, "o").replace(/ł/gi, "l").replace(/đ/gi, "d").replace(/æ/gi, "ae").replace(/ß/g, "ss")
      .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }

  function positionSvenska(position) {
    if (/goalkeeper/i.test(position)) return "Målvakt";
    if (/back|defen/i.test(position)) return "Försvarare";
    if (/midfield/i.test(position)) return "Mittfältare";
    return "Anfallare";
  }

  // ---------- Fältet ----------
  const ruta = skapa("div", "toppsok");
  ruta.setAttribute("role", "search");
  const falt = skapa("input", "toppsok-falt");
  falt.type = "search";
  falt.id = "toppsok-falt";
  falt.placeholder = "Sök lag eller spelare";
  falt.autocomplete = "off";
  falt.spellcheck = false;
  falt.setAttribute("aria-label", "Sök lag eller spelare");
  const ikon = skapa("span", "toppsok-ikon");
  ikon.setAttribute("aria-hidden", "true");
  ikon.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
    '<path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const lista = skapa("div", "toppsok-lista");
  lista.hidden = true;
  ruta.append(ikon, falt, lista);
  layout.prepend(ruta);

  // ---------- Datan ----------
  // Alla lag och spelare (cirka 300 kB) hämtas först när någon klickar i fältet
  let lagen = null;
  let hamtar = null;

  function hamtaLagen() {
    if (!hamtar) {
      hamtar = hamtaFranApi("/sokdata").then(function (data) {
        if (data && data.lag && data.lag.length > 0) lagen = data.lag;
        else hamtar = null;   // försök igen nästa gång
      });
    }
    return hamtar;
  }

  // ---------- Resultaten ----------
  let vald = -1;   // raden som är markerad med piltangenterna

  function rader() {
    return Array.from(lista.querySelectorAll(".toppsok-rad"));
  }

  function markera(nummer) {
    const alla = rader();
    vald = alla.length === 0 ? -1 : (nummer + alla.length) % alla.length;
    alla.forEach(function (rad, i) { rad.classList.toggle("vald", i === vald); });
    if (vald >= 0) alla[vald].scrollIntoView({ block: "nearest" });
  }

  function byggRad(bild, namn, info, adress) {
    const rad = skapa("a", "toppsok-rad");
    rad.href = adress;
    rad.appendChild(bild);
    const text = skapa("div", "sok-text");
    text.appendChild(skapa("div", "sok-namn", namn));
    text.appendChild(skapa("div", "sok-info", info));
    rad.appendChild(text);
    return rad;
  }

  function byggLag(lag) {
    const logga = skapa("img", "toppsok-bild logga");
    logga.src = lag.logga;
    logga.alt = "";
    return byggRad(logga, lag.kort, lag.ligor.join(" · "), "sok.html?lag=" + lag.id);
  }

  function byggSpelare(spelare, lag) {
    const bild = skapa("img", "toppsok-bild");
    bild.alt = "";
    // Hittas ingen bild visas initialerna i stället
    bild.onerror = function () {
      const initialer = spelare.namn.split(" ").map(function (ord) { return ord[0]; }).join("").slice(0, 2);
      bild.replaceWith(skapa("div", "toppsok-bild sok-initialer", initialer));
    };
    bild.src = API_BAS_URL + "/spelarbild?v=2&namn=" + encodeURIComponent(spelare.namn) + "&lag=" + encodeURIComponent(lag.namn);
    return byggRad(bild, spelare.namn, lag.kort + " · " + positionSvenska(spelare.position),
      "spelare.html?namn=" + encodeURIComponent(spelare.namn) + "&lag=" + encodeURIComponent(lag.namn));
  }

  function visaText(text) {
    lista.replaceChildren(skapa("div", "toppsok-text", text));
    lista.hidden = false;
  }

  // Träffar där ett av namnen börjar på sökordet visas före träffar mitt i ett namn
  function borjar(text, ord) {
    return forenkla(text).split(/[\s-]+/).some(function (del) { return del.startsWith(ord); }) ? 0 : 1;
  }

  function visaResultat() {
    const ord = forenkla(falt.value);
    vald = -1;
    if (ord.length < 2) {
      lista.hidden = true;
      return;
    }
    if (!lagen) {
      visaText("Hämtar lag och spelare...");
      hamtaLagen().then(function () {
        if (lagen) visaResultat();
        else visaText("Kunde inte hämta lagen. Försök igen om en minut.");
      });
      return;
    }

    const lag = lagen.filter(function (l) {
      return forenkla(l.namn).includes(ord) || forenkla(l.kort).includes(ord) || forenkla(l.tla) === ord;
    }).sort(function (a, b) {
      return Math.min(borjar(a.namn, ord), borjar(a.kort, ord)) - Math.min(borjar(b.namn, ord), borjar(b.kort, ord));
    });

    // Alla ord i sökningen ska finnas i namnet, så "kane harry" hittar också Harry Kane
    const delar = ord.split(/\s+/);
    const spelare = [];
    lagen.forEach(function (l) {
      l.spelare.forEach(function (s) {
        const namn = forenkla(s.namn);
        if (delar.every(function (d) { return namn.includes(d); })) spelare.push({ spelare: s, lag: l });
      });
    });
    spelare.sort(function (a, b) { return borjar(a.spelare.namn, delar[0]) - borjar(b.spelare.namn, delar[0]); });

    if (lag.length === 0 && spelare.length === 0) {
      visaText("Inga lag eller spelare hittades.");
      return;
    }
    lista.replaceChildren();
    if (lag.length > 0) {
      lista.appendChild(skapa("div", "toppsok-rubrik", "Lag"));
      lag.slice(0, MAX_LAG).forEach(function (l) { lista.appendChild(byggLag(l)); });
    }
    if (spelare.length > 0) {
      lista.appendChild(skapa("div", "toppsok-rubrik", "Spelare"));
      spelare.slice(0, MAX_SPELARE).forEach(function (t) { lista.appendChild(byggSpelare(t.spelare, t.lag)); });
    }
    lista.scrollTop = 0;
    lista.hidden = false;
  }

  // ---------- Händelser ----------
  falt.addEventListener("focus", function () {
    hamtaLagen();
    visaResultat();
  });
  falt.addEventListener("input", visaResultat);
  falt.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      lista.hidden = true;
      falt.blur();
    } else if (lista.hidden) {
      return;
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      markera(vald + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      markera(vald < 0 ? -1 : vald - 1);
    } else if (e.key === "Enter") {
      // Enter öppnar den markerade raden, eller den första
      const alla = rader();
      if (alla.length > 0) alla[Math.max(0, vald)].click();
    }
  });
  // Klick utanför stänger rutan
  document.addEventListener("click", function (e) {
    if (!ruta.contains(e.target)) lista.hidden = true;
  });
})();
