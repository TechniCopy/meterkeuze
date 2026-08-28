// ─────────────────────────────────────────────────────────────────────────────
// MICROGAME: DE GEREEDSCHAPSKIST (cluster 8.3, leerdoelen 16 en 17)
// Het juiste meetinstrument kiezen per parameter, meetwaarden vertrouwen
// (kalibratie en miswijzing) en gasdrukken aan de ketel beoordelen.
//
// Missie 1  Kies je meter
//   R1  De koffer                → parameterkaarten naar het juiste instrument
//   R2  Vertrouw je je meter?    → kalibratie- en miswijzingsscenario's (kaal)
// Missie 2  Meet aan de ketel
//   R3  De drukmeting            → manometerstanden beoordelen met stoplicht
//   R4  Het typeplaatje          → aansluitdrukken koppelen + meting beoordelen
//   R5  De vlamstroom (kaal)     → GM008-uitlezing + drukdalingsproef
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import {
  Wrench, Gauge, Thermometer, Zap, Timer, Search, Calculator,
  AlertTriangle, ArrowRight,
} from "lucide-react";
import {
  C, useGameJuice, DragProvider, Draggable, DropTarget, ProgressBar,
  GameButton, FeedbackPopup, IntroScreen, MCControle, StepBanner,
  RondeIntro, UitlegItem, UitlegStrook, DragCard,
} from "./shared.jsx";
import { useSessie, maakZender, EindschermKern } from "./microgame/schil.jsx";

// Score, sterren, levens, het eindscherm en de telemetrie komen sinds route A
// uit de gedeelde kern van MicroGames 2.0 (src/microgame/). Elke pilotronde
// met zijn MC-controle is voor de kern een missie met een ronde en een
// kennisvraag. De handelingen: R1 zeven kofferkaarten (slepen), R2 vijf
// meterscenario's, R3 zes drukmetingen, R4 drie typeplaatkoppelingen
// (slepen) plus twee metingen, R5 drie vlamstroomstappen plus twee
// proefstappen. Haalbaar: 3300.

// ─── APP-KOPPELING (postMessage-contract voor de lesstof-app) ───

const GAME_ID = "meterkeuze";

function meldVoortgang(payload) {
  if (window.parent !== window) {
    window.parent.postMessage(
      { type: "microgame:progress", game: GAME_ID, ...payload },
      "*",
    );
  }
}

const maakOpzet = () => ({
  id: GAME_ID,
  missies: [
    { id: "m1r1", rondes: [{ id: "r1", handelingen: 7, slepen: true }], kennisvragen: [{ id: "k1" }] },
    { id: "m1r2", rondes: [{ id: "r2", handelingen: 5 }], kennisvragen: [{ id: "k2" }] },
    { id: "m2r1", rondes: [{ id: "r3", handelingen: 6 }], kennisvragen: [{ id: "k3" }] },
    { id: "m2r2", rondes: [{ id: "r4", handelingen: 5, slepen: true }], kennisvragen: [{ id: "k4" }] },
    { id: "m2r3", rondes: [{ id: "r5", handelingen: 5 }], kennisvragen: [{ id: "k5" }] },
  ],
});

// De game meet niets zolang hij op zijn eigen domein draait: besluit van
// Peter (28 augustus 2026), meten en testen gebeurt pas als de games in de
// lesstof-app staan. Zonder VITE_TELEMETRIE_URL geeft maakZender geen zender
// terug en meldt de kern nergens heen. Zet die variabele dus niet.
const zender = maakZender({ url: import.meta.env.VITE_TELEMETRIE_URL });

// namen voor de herkanslijst op het eindscherm
const RONDE_NAMEN = {
  r1: "De koffer",
  r2: "Vertrouw je je meter?",
  r3: "De drukmeting",
  r4: "Het typeplaatje",
  r5: "De vlamstroom",
};

// Controlemenu: zo ver moet de kern doorgespeeld zijn om op een scherm te
// kunnen landen. Heel getal n: de eerste n rondes met kennisvraag af; met
// een half erbij is ook de ronde erna af en staat haar kennisvraag nog open.
const SPOEL_STAPPEN = {
  m1intro: 0, r1: 0, r1mc: 0.5, r2: 1, r2mc: 1.5, m2intro: 2,
  r3: 2, r3mc: 2.5, r4: 3, r4mc: 3.5, r5: 4, r5mc: 4.5, end: 5,
};

function doorspelenTot(sessie, screen) {
  const stappen = SPOEL_STAPPEN[screen];
  if (!stappen) return;
  // React StrictMode voert initializers dubbel uit; alleen een verse sessie spoelen
  if (sessie.stand.rondes.some((r) => r.pogingen > 0)) return;
  const rondes = sessie.stand.rondes;
  const heel = Math.floor(stappen);
  const speel = (index, metVraag) => {
    sessie.startRonde();
    for (let h = 0; h < rondes[index].handelingen; h += 1) sessie.beoordeel("goed");
    sessie.verder();
    if (metVraag) {
      sessie.beantwoordKennisvraag(true);
      sessie.volgendeKennisvraag();
    }
  };
  for (let i = 0; i < heel; i += 1) speel(i, true);
  if (stappen % 1) speel(heel, false);
}

// ─── MC-VRAGENPOOLS ───
// Basis: de examenvragen van leerdoelen 16 en 17 uit de dataset (cluster 8.3),
// aangevuld met eigen varianten met verse getallen.

const POOL_R1 = [
  {
    // dataset leerdoel 16, vraag 1
    question: "Een monteur wil de voordruk controleren op het drukmeetpunt van het gasblok. Welk meetinstrument gebruikt hij daarvoor?",
    options: [
      "Een LEL-gasdetector",
      "Een druk(verschil)meter",
      "Een rookgasanalyser",
      "Een multimeter (mV-stand)",
    ],
    correct: 1,
    feedbackCorrect: "GOED! Voordruk, branderdruk en nuldruk stel je in en controleer je met de druk(verschil)meter.",
    feedbackWrong: "Voordruk is een druk in mbar: die meet je met de druk(verschil)meter, niet met een detector, analyser of multimeter.",
    hint: "Welke grootheid is de voordruk eigenlijk: een gehalte, een stroom of een druk?",
    bron: "Kleintje Gas §5.2 (druk(verschil)meter t.b.v. voordruk, branderdruk en nuldruk); Avanta hfst. 7.3 (voordruk op drukmeetpunt gasblok)",
    les: "Drukken (voordruk, branderdruk, nuldruk, sluitdruk) meet je met de druk(verschil)meter",
  },
  {
    // dataset leerdoel 16, vraag 2
    question: "Met welk instrument meet je de ionisatiestroom van een gasverbrandingstoestel?",
    options: [
      "Met een universeelmeter (multimeter) in het micro-ampere-bereik",
      "Met een drukverschilmeter aangesloten op het meetpunt van het gasblok",
      "Met een rookgasanalyser op het rookgasmeetpunt van de afvoeradapter",
      "Met een universeelmeter (multimeter) in het millivolt-bereik",
    ],
    correct: 0,
    feedbackCorrect: "GOED! De ionisatiestroom is een stroom van enkele micro-ampere: die meet je met de universeelmeter in het uA-bereik.",
    feedbackWrong: "De ionisatiestroom is een elektrische stroom van enkele micro-ampere. Daarvoor gebruik je de universeelmeter in het micro-ampere-bereik, niet de mV-stand en geen druk- of rookgasmeter.",
    hint: "De ionisatiestroom wordt uitgedrukt in uA. Welk instrument en welk bereik horen daarbij?",
    bron: "Kleintje Gas §5.2: een (universeel)meter om de ionisatiestroom te meten",
    les: "De ionisatiestroom meet je met de universeelmeter in het micro-ampere-bereik",
  },
  {
    // dataset leerdoel 16, vraag 3
    question: "Welke grootheden meet een rookgasmeter volgens het Kleintje Gas rechtstreeks, en welke waarde wordt daaruit berekend?",
    options: [
      "Rookgastemperatuur, CO en CO2 gemeten; O2 berekend",
      "Rookgastemperatuur, CO2 en O2 gemeten; CO berekend",
      "Rookgastemperatuur, CO en O2 gemeten; CO2 berekend",
      "CO en O2 gemeten; rookgastemperatuur en CO2 berekend",
    ],
    correct: 2,
    feedbackCorrect: "GOED! De rookgasmeter meet temperatuur, CO en O2; het CO2-gehalte rekent hij daaruit uit.",
    feedbackWrong: "De rookgasmeter meet de rookgastemperatuur en het CO- en O2-gehalte. Het CO2-gehalte wordt niet gemeten maar berekend.",
    hint: "Denk aan het kaartje dat niet in de koffer hoorde: welke waarde meet de rookgasmeter niet?",
    bron: "Kleintje Gas §5.2: meter voor rookgastemperatuur en het CO- en O2-gehalte (en daaruit berekend CO2-gehalte)",
    les: "De rookgasmeter meet temperatuur, CO en O2; het CO2-gehalte wordt berekend",
  },
  {
    // dataset leerdoel 16, vraag 5
    question: "Welke combinatie van hulpmiddelen gebruik je om de belasting van een gastoestel globaal te bepalen?",
    options: [
      "Rookgasmeter en stopwatch",
      "Gasmeter en stopwatch",
      "Manometer en stopwatch",
      "Gasmeter en manometer",
    ],
    correct: 1,
    feedbackCorrect: "GOED! Je klokt met de stopwatch hoeveel gas er volgens de gasmeter in een bepaalde tijd doorheen gaat.",
    feedbackWrong: "De belasting bepaal je met de gasmeter en een stopwatch: zoveel gas in zoveel tijd. Een manometer of rookgasmeter zegt daar niets over.",
    hint: "Belasting is gasverbruik per tijdseenheid. Welke twee dingen moet je dan aflezen en klokken?",
    bron: "Kleintje Gas §5.2 (stopwatch om belasting te meten) en §6.3 (meterstand gasmeter aflezen)",
    les: "Belasting bepaal je met de gasmeter en een stopwatch",
  },
];

const POOL_R2 = [
  {
    // dataset leerdoel 16, vraag 4
    question: "De ionisatiestroom moet groter zijn dan 8 uA. Het meetinstrument heeft een onzekerheid van plus of min 1 uA. Bij welke gemeten waarde weet je zeker dat aan de specificatie wordt voldaan?",
    options: ["7 uA", "8 uA", "8,5 uA", "9 uA"],
    correct: 3,
    feedbackCorrect: "GOED! Bij een aflezing van 9 uA kan de werkelijke waarde in het ongunstigste geval 8 uA zijn: precies op de grens, dus pas dan heb je zekerheid.",
    feedbackWrong: "Tel de onzekerheid op bij de eis: 8 plus 1 is 9 uA. Bij een lagere aflezing kan de werkelijke waarde nog onder de 8 uA liggen.",
    hint: "De werkelijke waarde kan 1 uA lager zijn dan wat je afleest. Wat moet je dan minimaal aflezen?",
    bron: "Kleintje Gas §5.3: voorbeeld miswijzing; pas een meting van 9 uA geeft zekerheid",
    les: "Tel de meetonzekerheid van het instrument op bij de eis voordat je een waarde goedkeurt",
  },
  {
    // dataset leerdoel 16, vraag 9
    question: "Wat geldt voor het onderhoud van de meetinstrumenten waarmee je metingen aan gasverbrandingsinstallaties uitvoert?",
    options: [
      "Elk instrument moet een geldig kalibratiecertificaat hebben en volgens fabrikantopgave worden onderhouden; meetcellen vervang je tijdig.",
      "Alleen de rookgasanalyser moet gekalibreerd worden; drukmeters en universeelmeters zijn onderhoudsvrij.",
      "Kalibreren is alleen nodig na een val of zichtbare beschadiging van het instrument.",
    ],
    correct: 0,
    feedbackCorrect: "GOED! Zonder geldig kalibratiecertificaat en tijdig onderhoud kun je niet op je meetwaarden vertrouwen. Dat geldt voor elk instrument.",
    feedbackWrong: "De regel geldt voor al je meetinstrumenten: geldig kalibratiecertificaat, onderhoud volgens fabrikantopgave en meetcellen tijdig vervangen.",
    hint: "Geldt de kalibratie-eis voor een van je meters, of voor allemaal?",
    bron: "Kleintje Gas §5.2 (kalibratiecertificaat, onderhoud volgens fabrikantopgave, meetcellen tijdig vervangen)",
    les: "Elk meetinstrument heeft een geldig kalibratiecertificaat en tijdig onderhoud nodig",
  },
  {
    // dataset leerdoel 16, vraag 10
    question: "In een opstelruimte mag maximaal 25 ppm CO worden gemeten. Je CO-meter heeft een meetonzekerheid van plus of min 3 ppm. Tot en met welke afgelezen waarde weet je zeker dat aan deze grens wordt voldaan?",
    options: ["25 ppm", "22 ppm", "28 ppm"],
    correct: 1,
    feedbackCorrect: "GOED! Bij een aflezing van 22 ppm kan de werkelijke waarde hoogstens 25 ppm zijn: precies op de grens. Daarboven heb je geen zekerheid meer.",
    feedbackWrong: "Bij een maximumgrens trek je de onzekerheid er juist af: 25 min 3 is 22 ppm. Lees je meer af, dan kan de werkelijke waarde boven de 25 ppm liggen.",
    hint: "Dit is een maximumgrens: werkt de onzekerheid dan dezelfde kant op als bij een minimumeis?",
    bron: "Kleintje Gas §5.3 (rekening houden met miswijzing van het instrument) en §6.5 (CO-grens opstelruimte 25 ppm)",
    les: "Bij een maximumgrens trek je de meetonzekerheid van de grens af",
  },
];

const POOL_R3 = [
  {
    // dataset leerdoel 17, vraag 1
    question: "Wat is de nominale verbruiksdruk (voordruk) voor huishoudelijke gastoestellen op G-gas?",
    options: ["20 mbar", "25 mbar", "30 mbar", "35 mbar"],
    correct: 1,
    feedbackCorrect: "GOED! De nominale verbruiksdruk is 25 mbar; toelaatbaar is 20 tot 30 mbar bij de toestelingang.",
    feedbackWrong: "De nominale verbruiksdruk voor huishoudelijke toestellen is 25 mbar. De 20 en 30 mbar zijn de grenzen van de band, 35 mbar is de maximale sluitdruk.",
    hint: "Niet de grens van de band, maar de nominale waarde in het midden wordt gevraagd.",
    bron: "Kleintje Gas §2: nominale verbruiksdruk voor huishoudelijke toestellen bedraagt 25 mbar; NEN 8078:2023, term 3.21 (nominale werkdruk aardgas 25 mbar)",
    les: "De nominale verbruiksdruk (voordruk) is 25 mbar",
  },
  {
    // dataset leerdoel 17, vraag 2
    question: "Tijdens vollastbedrijf meet een monteur bij de ingang van een cv-toestel (voor het gasblok) een druk van 18 mbar. Hoe beoordeelt hij deze meetwaarde?",
    options: [
      "Goed: de druk mag tot de maximale sluitdruk van 35 mbar oplopen, dus 18 mbar is in orde",
      "Goed: 18 mbar is voldoende, want de branderdruk ligt altijd lager dan de voordruk",
      "Te laag: de verbruiksdruk moet tijdens verbruik tussen 20 en 30 mbar liggen",
      "Niet te beoordelen: de verbruiksdruk meet je alleen bij stilstand van het toestel",
    ],
    correct: 2,
    feedbackCorrect: "GOED! De voordruk moet tijdens verbruik tussen 20 en 30 mbar liggen; 18 mbar is dus te laag.",
    feedbackWrong: "De verbruiksdruk hoort tijdens verbruik tussen 20 en 30 mbar te liggen. Een meting van 18 mbar is te laag; de sluitdruk van 35 mbar geldt alleen zonder verbruik.",
    hint: "Welke band geldt voor de druk bij de toestelingang terwijl het toestel brandt?",
    bron: "Kleintje Gas afb. 1.3: verbruiksdruk tijdens verbruik ligt tussen 20 en 30 mbar; NEN 8078:2023, §5.3/bijlage B (druk bij het aansluitpunt binnen de grenzen van NEN-EN 437)",
    les: "De voordruk bij de toestelingang moet tijdens verbruik tussen 20 en 30 mbar liggen",
  },
  {
    // dataset leerdoel 17, vraag 3
    question: "Bij een woning zonder gasverbruik loopt de druk in de binneninstallatie op. Tot welke waarde mag de sluitdruk van de huisdrukregelaar maximaal oplopen?",
    options: ["25 mbar", "30 mbar", "35 mbar", "50 mbar"],
    correct: 2,
    feedbackCorrect: "GOED! Zonder verbruik mag de sluitdruk oplopen tot maximaal 35 mbar.",
    feedbackWrong: "De sluitdruk (druk tijdens geen verbruik) mag maximaal 35 mbar bedragen. De 25 en 30 mbar horen bij de verbruiksdruk.",
    hint: "De sluitdruk ligt boven de verbruiksband. Wat is het maximum?",
    bron: "Kleintje Gas afb. 1.3: sluitdruk (druk tijdens geen verbruik) is maximaal 35 mbar",
    les: "De sluitdruk van de huisdrukregelaar is maximaal 35 mbar",
  },
  {
    // dataset leerdoel 17, vraag 7
    question: "Een cv-toestel valt regelmatig in storing bij het aanspringen. Tijdens het starten zie je de voordruk op de manometer wegzakken naar 17 mbar. Wat is de juiste beoordeling?",
    options: [
      "De voordruk zakt onder de 20 mbar en dat verklaart de storing; zoek de oorzaak in de gastoevoer (leiding, kraan of drukregelaar).",
      "Dit is normaal: tijdens het starten mag de druk kort wegzakken, omdat de sluitdruk van 35 mbar de ondergrens vormt.",
      "Stel het gasblok opnieuw af, zodat het toestel ook met 17 mbar voordruk betrouwbaar kan ontsteken.",
    ],
    correct: 0,
    feedbackCorrect: "GOED! Een voordruk onder de 20 mbar verklaart ontstekingsstoringen. De oorzaak zit in de gastoevoer, niet in het toestel.",
    feedbackWrong: "Een voordruk die onder de 20 mbar wegzakt is te laag en verklaart de storing. Het gasblok bijstellen lost de oorzaak niet op: die zit in de gastoevoer.",
    hint: "17 mbar tijdens bedrijf: valt dat binnen de toegestane band van de voordruk?",
    bron: "Intergas Kombi Kompakt HRE installatievoorschrift, storingstabel (gasvoordruk te laag of valt weg: lager dan 20 mbar); Kleintje Gas afb. 1.3 (verbruiksdruk 20-30 mbar)",
    les: "Een voordruk die onder de 20 mbar zakt verklaart ontstekingsstoringen; zoek de oorzaak in de gastoevoer",
  },
  {
    // dataset leerdoel 17, vraag 10
    question: "Waarom wordt de gasvoordruk van een cv-toestel als dynamische druk op vollast gemeten?",
    options: [
      "Omdat bij vollast de maximale hoeveelheid gas stroomt en het drukverlies in de leiding het grootst is; alleen dan zie je of de voordruk onder belasting boven de minimumwaarde blijft.",
      "Omdat de gasdruk bij vollast het hoogst is, zodat je tegelijk de maximale sluitdruk van 35 mbar controleert.",
      "Omdat de gasklep bij vollast volledig openstaat en de manometer dan de statische netdruk zonder toestelinvloed meet.",
    ],
    correct: 0,
    feedbackCorrect: "GOED! Bij vollast stroomt het meeste gas en is het drukverlies in de leiding het grootst. Blijft de voordruk dan boven de ondergrens, dan zit je altijd goed.",
    feedbackWrong: "Bij vollast stroomt de maximale hoeveelheid gas en is het drukverlies in de leiding het grootst. Juist dan moet de voordruk boven de minimumwaarde blijven.",
    hint: "Wanneer is het drukverlies in de gasleiding het grootst: bij veel of bij weinig gasverbruik?",
    bron: "ProLine NxT installatie-instructie §10.10.1 (meten dynamische gasvoordruk op vollast); Kleintje Gas afb. 1.3 (verbruiksdruk tijdens verbruik)",
    les: "De voordruk meet je dynamisch op vollast: dan is het drukverlies in de leiding het grootst",
  },
];

const POOL_R4 = [
  {
    // dataset leerdoel 17, vraag 5
    question: "Een Avanta Ace wordt in Nederland op propaan (G31) gestookt. Welke aansluitdruk hoort volgens de toestelcategorie-tabel bij deze gassoort?",
    options: ["20 mbar", "25 mbar", "30 tot 50 mbar", "37 mbar"],
    correct: 2,
    feedbackCorrect: "GOED! Voor propaan (G31) geldt volgens het typeplaatje een aansluitdruk van 30 tot 50 mbar.",
    feedbackWrong: "Voor G31 (propaan) geldt 30 tot 50 mbar. De 20 mbar hoort bij G20 (H-gas) en de 25 mbar bij G25.3 (K-gas).",
    hint: "Propaan heeft van de drie gassoorten de hoogste aansluitdruk.",
    bron: "Avanta Tab.2 Toestelcategorieen: Nederland, G31 (propaan) 30-50 mbar; NEN 8078:2023, term 3.21 (nominale werkdruk butaan/propaan 30 of 50 mbar)",
    les: "Aansluitdrukken van het typeplaatje: G20 20 mbar, G25.3 25 mbar, G31 30 tot 50 mbar",
  },
  {
    // dataset leerdoel 17, vraag 6
    question: "Bij een cv-toestel op G25.3 meet je tijdens vollastbedrijf een dynamische gasvoordruk van 28 mbar. De fabrikant geeft een minimum van 20, een nominale waarde van 25 en een maximum van 30 mbar. Hoe beoordeel je deze meting?",
    options: [
      "Te hoog: de voordruk mag de nominale waarde van 25 mbar tijdens bedrijf niet overschrijden.",
      "Te laag: tijdens vollast moet de voordruk minimaal gelijk zijn aan de maximale waarde van 30 mbar.",
      "In orde: 28 mbar ligt binnen de door de fabrikant vereiste bandbreedte van 20 tot 30 mbar.",
    ],
    correct: 2,
    feedbackCorrect: "GOED! Je toetst de meting aan de band van de fabrikant: 28 mbar ligt netjes tussen 20 en 30 mbar.",
    feedbackWrong: "Je beoordeelt tegen de band, niet tegen de nominale waarde: alles tussen 20 en 30 mbar is in orde, dus ook 28 mbar.",
    hint: "Is de nominale waarde een grens, of het midden van een toegestane band?",
    bron: "ProLine NxT installatie-instructie §10.10.1 en tabel 41 (vereiste dynamische gasvoordruk aardgas 2K: 20/25/30 mbar)",
    les: "Een meting beoordeel je tegen de toegestane band van de fabrikant, niet tegen de nominale waarde",
  },
  {
    // eigen variant op basis van Avanta Tab.2
    question: "Een Avanta Ace staat in Nederland afgesteld op G25.3 (K-gas). Welke aansluitdruk hoort daar volgens het typeplaatje bij?",
    options: ["20 mbar", "25 mbar", "30 tot 50 mbar"],
    correct: 1,
    feedbackCorrect: "GOED! Voor G25.3 (K-gas) geldt in Nederland een aansluitdruk van 25 mbar.",
    feedbackWrong: "G25.3 (K-gas) hoort bij 25 mbar. De 20 mbar geldt voor G20 (H-gas) en 30 tot 50 mbar voor G31 (propaan).",
    hint: "K-gas zit qua aansluitdruk tussen H-gas en propaan in.",
    bron: "Avanta Tab.2 Toestelcategorieen: Nederland, G25.3 25 mbar",
    les: "Aansluitdrukken van het typeplaatje: G20 20 mbar, G25.3 25 mbar, G31 30 tot 50 mbar",
  },
];

const POOL_R5 = [
  {
    // dataset leerdoel 17, vraag 4
    question: "Bij een Avanta Ace lees je via servicemenuparameter GM008 op minimaal vermogen een vlamstroom (ionisatiestroom) van 3 uA af. Wat is de juiste actie?",
    options: [
      "Niets doen: elke meetbare vlamstroom betekent een goede vlamdetectie",
      "De detectie-/ontstekingselektrode vervangen, want de ionisatiestroom is kleiner dan 4 uA",
      "De OFFSET-schroef van het gasblok rechtsom draaien tot de stroom stijgt",
      "Het ventilatortoerental op minimaal vermogen verhogen via parameter GP008",
    ],
    correct: 1,
    feedbackCorrect: "GOED! Onder de 4 uA op minimaal vermogen is de vlamdetectie niet meer betrouwbaar: elektrode vervangen.",
    feedbackWrong: "De grens ligt bij 4 uA op minimaal vermogen. Een vlamstroom van 3 uA betekent: detectie-/ontstekingselektrode vervangen.",
    hint: "Welke grenswaarde geldt voor de vlamstroom op laaglast, en zit 3 uA daarboven of daaronder?",
    bron: "Avanta hfst. 9.4/10.4.1: elektrode vervangen bij ionisatiestroom < 4 uA op minimaal vermogen, uitlezen via GM008",
    les: "Vlamstroom kleiner dan 4 uA op laaglast: detectie-/ontstekingselektrode vervangen",
  },
  {
    // eigen variant met verse getallen (grens 4 uA uit Avanta hfst. 9.4)
    question: "Via GM008 lees je bij een Avanta Ace op laaglast een vlamstroom van 4,8 uA af. Wat doe je?",
    options: [
      "Niets: de vlamstroom is groter dan 4 uA, dus de elektrode is nog in orde",
      "De elektrode vervangen: op laaglast moet de vlamstroom minimaal 8 uA zijn",
      "De meting overdoen op vollast, want op laaglast zegt de waarde niets",
    ],
    correct: 0,
    feedbackCorrect: "GOED! De grens is 4 uA op minimaal vermogen; 4,8 uA zit daarboven, dus de elektrode hoeft niet vervangen te worden.",
    feedbackWrong: "De grens voor de vlamstroom op laaglast is 4 uA. Met 4,8 uA voldoet de elektrode nog; juist op laaglast is deze controle voorgeschreven.",
    hint: "De grens ligt bij 4 uA op laaglast. Zit 4,8 uA daarboven of daaronder?",
    bron: "Avanta hfst. 9.4/10.4.1: elektrode vervangen bij ionisatiestroom < 4 uA op minimaal vermogen",
    les: "Vlamstroom kleiner dan 4 uA op laaglast: detectie-/ontstekingselektrode vervangen",
  },
  {
    // eigen variant op basis van NEN 8078 bijlage A
    question: "Hoe controleer je met de drukdalingsproef of een aardgasinstallatie voldoende gasdicht is?",
    options: [
      "Meet 180 seconden op werkdruk; het lekverlies moet kleiner zijn dan 5 dm3/h",
      "Meet 60 seconden op sluitdruk; er mag geen enkele drukdaling zichtbaar zijn",
      "Meet 300 seconden op de aansluitdruk van het typeplaatje; het lekverlies moet kleiner zijn dan 10 dm3/h",
    ],
    correct: 0,
    feedbackCorrect: "GOED! De drukdalingsproef doe je op werkdruk: bij aardgas 180 seconden meten, en het lekverlies moet onder de 5 dm3/h blijven.",
    feedbackWrong: "De proef gaat op werkdruk: bij aardgas meet je 180 seconden en de installatie is gasdicht bij een lekverlies kleiner dan 5 dm3/h.",
    hint: "Denk aan de afsluiting van de vorige opdracht: hoeveel seconden en welke grens gelden er?",
    bron: "NEN 8078:2023, §5.2.2 'Gasdichtheid' en bijlage A (drukdalingsproef op werkdruk, lekverlies kleiner dan 5 dm3/h)",
    les: "Drukdalingsproef: 180 seconden op werkdruk, lekverlies kleiner dan 5 dm3/h",
  },
];

// ─── MISSIE 1 · RONDE 1: DE KOFFER ───

const INSTRUMENTEN = [
  { id: "druk", naam: "Druk(verschil)meter", sub: "drukken in mbar", Icon: Gauge },
  { id: "rookgas", naam: "Rookgasmeter", sub: "meet in het rookgas", Icon: Thermometer },
  { id: "multi", naam: "Universeelmeter", sub: "multimeter", Icon: Zap },
  { id: "stopwatch", naam: "Stopwatch + gasmeter", sub: "klokken en aflezen", Icon: Timer },
  { id: "detector", naam: "Gasdetector", sub: "LEL-meter", Icon: Search },
  { id: "berekend", naam: "Berekende waarde", sub: "meet je niet, reken je uit", Icon: Calculator },
];

const R1_KAARTEN = [
  { id: "voordruk", label: "Voordruk", zone: "druk" },
  { id: "sluitdruk", label: "Sluitdruk", zone: "druk" },
  { id: "ionisatie", label: "Ionisatiestroom", zone: "multi" },
  { id: "co", label: "CO in het rookgas", zone: "rookgas" },
  { id: "belasting", label: "Belasting bepalen", zone: "stopwatch" },
  { id: "gaslek", label: "Gaslekkage opsporen", zone: "detector" },
  { id: "co2", label: "CO2-gehalte", zone: "berekend" },
];

function RondeKoffer({ beoordeel, onDone }) {
  const [stap, setStap] = useState(0); // 0 = uitleg, 1 = interactie
  const [geplaatst, setGeplaatst] = useState({}); // kaartId -> zoneId
  const [popup, setPopup] = useState(null);

  const klaar = Object.keys(geplaatst).length === R1_KAARTEN.length;

  const handleDrop = (zoneId) => (kaartId, point) => {
    const kaart = R1_KAARTEN.find((k) => k.id === kaartId);
    if (!kaart || geplaatst[kaartId]) return undefined;
    if (kaart.zone === zoneId) {
      beoordeel("goed", point);
      setGeplaatst((prev) => ({ ...prev, [kaartId]: zoneId }));
      return "correct";
    }
    beoordeel("fout", point, { slepen: true });
    if (kaartId === "co2" && zoneId === "rookgas") {
      setPopup({
        type: "wrong",
        text: "Bijna logisch, maar de rookgasmeter meet het CO2-gehalte niet. Hij meet de rookgastemperatuur en het CO- en O2-gehalte, en berekent daaruit het CO2-gehalte. Dit kaartje hoort dus bij Berekende waarde.",
      });
    }
    return "wrong";
  };

  if (stap === 0) {
    return (
      <RondeIntro
        title="Ronde 1: De koffer"
        intro="Voordat je gaat meten, pak je de juiste meter. Dit zit er in de koffer van een gastechnisch monteur:"
        onStart={() => setStap(1)}
        buttonText="Pak de koffer in"
      >
        <UitlegItem term="Druk(verschil)meter">voor het instellen en controleren van voordruk, branderdruk en nuldruk.</UitlegItem>
        <UitlegItem term="Rookgasmeter">meet rookgastemperatuur en het CO- en O2-gehalte, en berekent daaruit het CO2-gehalte.</UitlegItem>
        <UitlegItem term="Universeelmeter (multimeter)">voor de ionisatiestroom en algemene elektrotechnische metingen.</UitlegItem>
        <UitlegItem term="Stopwatch">om samen met de gasmeter de belasting van een toestel te bepalen.</UitlegItem>
        <UitlegItem term="Gasdetector (LEL-meter)">voor het opsporen van gaslekkage.</UitlegItem>
        <UitlegItem term="Kalibratie">elk instrument heeft een geldig kalibratiecertificaat nodig en wordt volgens fabrikantopgave onderhouden; meetcellen vervang je tijdig.</UitlegItem>
      </RondeIntro>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center p-4 sm:p-6">
      <StepBanner step={1} />
      <h2 className="text-xl font-bold italic mb-1 text-center" style={{ color: C.brownText }}>
        Sleep elke parameter naar het juiste instrument
      </h2>
      <p className="text-sm mb-3 text-center font-medium" style={{ color: C.brown }}>
        Slepen of tikken: tik eerst op een kaartje en daarna op het vak in de koffer.
      </p>

      <UitlegStrook title="Spiekbriefje" defaultOpen={false}>
        Drukken meet je met de druk(verschil)meter. De rookgasmeter meet temperatuur, CO en O2.
        De universeelmeter meet stroom en spanning. De stopwatch klokt het gasverbruik op de gasmeter.
        De gasdetector zoekt lekken. En let op: niet alles wat op het display staat, wordt ook echt gemeten.
      </UitlegStrook>

      {/* de kaartjes die nog gepakt moeten worden */}
      <div className="flex flex-wrap justify-center gap-2 mb-4 max-w-2xl">
        {R1_KAARTEN.filter((k) => !geplaatst[k.id]).map((k) => (
          <Draggable key={k.id} payload={k.id} ghost={<DragCard label={k.label} small />}>
            <DragCard label={k.label} small />
          </Draggable>
        ))}
        {klaar && (
          <p className="text-sm font-bold italic" style={{ color: C.green }}>
            De koffer is compleet ingepakt!
          </p>
        )}
      </div>

      {/* de opengeklapte koffer */}
      <div
        className="w-full max-w-2xl rounded-2xl border-4 p-3 sm:p-4 relative"
        style={{ borderColor: C.brownText, backgroundColor: "#E9DFC8" }}
      >
        <div
          className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-0.5 rounded-full border-2 text-[10px] font-bold uppercase tracking-widest"
          style={{ backgroundColor: C.brownText, borderColor: C.brownText, color: "#F7E3CF" }}
        >
          Meetkoffer
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 mt-2">
          {INSTRUMENTEN.map((inst) => {
            const chips = R1_KAARTEN.filter((k) => geplaatst[k.id] === inst.id);
            return (
              <DropTarget key={inst.id} id={inst.id} onDropItem={handleDrop(inst.id)}>
                {({ isHover, flash }) => (
                  <div
                    className="rounded-xl border-2 p-2.5 min-h-[108px] flex flex-col items-center text-center transition-all"
                    style={{
                      backgroundColor:
                        flash === "wrong" ? C.redLight : flash === "correct" ? C.greenLight : isHover ? C.oliveLight : C.bgCard,
                      borderColor:
                        flash === "wrong" ? C.red : flash === "correct" ? C.green : isHover ? C.olive : C.beigeMid,
                      borderStyle: inst.id === "berekend" ? "dashed" : "solid",
                    }}
                  >
                    <inst.Icon className="w-6 h-6 mb-1" style={{ color: inst.id === "berekend" ? C.brown : C.olive }} />
                    <span className="text-xs font-bold leading-tight" style={{ color: C.brownText }}>{inst.naam}</span>
                    <span className="text-[10px] mb-1" style={{ color: C.brown }}>{inst.sub}</span>
                    <div className="flex flex-wrap gap-1 justify-center mt-auto">
                      {chips.map((k) => (
                        <span
                          key={k.id}
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{ backgroundColor: C.greenLight, borderColor: C.green, color: C.brownText }}
                        >
                          {k.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </DropTarget>
            );
          })}
        </div>
      </div>

      {klaar && (
        <div className="mt-5">
          <GameButton onClick={onDone}>
            Naar de controlevraag
            <ArrowRight className="w-4 h-4" />
          </GameButton>
        </div>
      )}

      {popup && <FeedbackPopup type={popup.type} text={popup.text} buttonText="Begrepen" onClose={() => setPopup(null)} />}
    </div>
  );
}

// ─── MISSIE 1 · RONDE 2: VERTROUW JE JE METER? (kaal) ───

const R2_SCENARIOS = [
  {
    tekst: "Het kalibratiecertificaat van je rookgasmeter is twee maanden geleden verlopen. Vandaag staat een onderhoudsbeurt gepland.",
    opties: [
      "Meten kan gewoon: vorig jaar was de meter nog goed",
      "Eerst laten kalibreren, daarna pas meten",
    ],
    goed: 1,
    uitleg: "Zonder geldig kalibratiecertificaat kun je niet op de meetwaarde vertrouwen. Eerst kalibreren, dan meten.",
  },
  {
    tekst: "Eis: de ionisatiestroom moet groter zijn dan 6 uA. Je meter heeft een onzekerheid van plus of min 1 uA. Je leest 6,5 uA af.",
    opties: [
      "Zeker goed: 6,5 is groter dan 6",
      "Nog niet zeker: de werkelijke waarde kan ook 5,5 uA zijn",
    ],
    goed: 1,
    uitleg: "Door de onzekerheid van plus of min 1 uA kan de werkelijke waarde tussen 5,5 en 7,5 uA liggen. Pas boven de 7 uA afgelezen heb je zekerheid.",
  },
  {
    tekst: "Dezelfde eis (groter dan 6 uA) en dezelfde meter (plus of min 1 uA). Je leest nu 7,5 uA af.",
    opties: [
      "Zeker goed: ook in het ongunstigste geval is de werkelijke waarde 6,5 uA",
      "Nog niet zeker: dat weet je pas bij een aflezing van 8 uA",
    ],
    goed: 0,
    uitleg: "Eis plus onzekerheid is 7 uA. Een aflezing van 7,5 uA zit daarboven: zelfs in het ongunstigste geval is de werkelijke waarde 6,5 uA en dat is groter dan 6.",
  },
  {
    tekst: "De fabrikant schrijft voor dat de meetcel van je CO-meter elke twee jaar vervangen wordt. De cel zit er al drie jaar in.",
    opties: [
      "Meten kan: de meter geeft toch nog een waarde aan",
      "Eerst de meetcel laten vervangen",
    ],
    goed: 1,
    uitleg: "Meetcellen vervang je tijdig, volgens fabrikantopgave. Een verouderde cel kan een waarde aanwijzen die niet meer klopt, en juist bij CO wil je daar geen gok wagen.",
  },
  {
    tekst: "Je universeelmeter heeft een geldig kalibratiecertificaat en is volgens fabrikantopgave onderhouden.",
    opties: [
      "Deze meter is klaar voor gebruik",
      "Toch eerst opnieuw laten kalibreren, voor de zekerheid",
    ],
    goed: 0,
    uitleg: "Geldig certificaat plus onderhoud volgens fabrikantopgave: dan mag je op het instrument vertrouwen en kun je gewoon meten.",
  },
];

function RondeMeterVertrouwen({ beoordeel, onDone }) {
  const [stap, setStap] = useState(0);
  const [idx, setIdx] = useState(0);
  const [gekozen, setGekozen] = useState(null);

  const sc = R2_SCENARIOS[idx];
  const laatste = idx === R2_SCENARIOS.length - 1;

  const kies = (i, e) => {
    if (gekozen !== null) return;
    setGekozen(i);
    if (i === sc.goed) beoordeel("goed", e);
    else beoordeel("fout", e);
  };

  const volgende = () => {
    if (laatste) {
      onDone();
      return;
    }
    setIdx((v) => v + 1);
    setGekozen(null);
  };

  if (stap === 0) {
    return (
      <RondeIntro
        title="Ronde 2: Vertrouw je je meter?"
        intro="Een meetwaarde is pas iets waard als je het instrument kunt vertrouwen. Twee dingen bepalen dat:"
        onStart={() => setStap(1)}
        buttonText="Beoordeel de situaties"
      >
        <UitlegItem term="Kalibratie">alleen een instrument met een geldig kalibratiecertificaat, onderhouden volgens fabrikantopgave en met tijdig vervangen meetcellen geeft een waarde waar je op kunt bouwen.</UitlegItem>
        <UitlegItem term="Miswijzing">elk instrument heeft een meetonzekerheid. Reken die mee: is de eis groter dan 8 uA en de onzekerheid plus of min 1 uA, dan geeft pas een aflezing van 9 uA zekerheid. De werkelijke waarde kan immers 1 uA lager liggen dan wat je afleest.</UitlegItem>
        <p className="text-sm mt-2 font-medium italic" style={{ color: C.brown }}>
          Nu zonder hulp: beoordeel vijf situaties uit de praktijk.
        </p>
      </RondeIntro>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center p-6">
      <StepBanner step={1} />
      <h2 className="text-xl font-bold italic mb-1 text-center" style={{ color: C.brownText }}>
        Vertrouw je je meter?
      </h2>
      <p className="text-sm mb-4 text-center font-medium" style={{ color: C.brown }}>
        Situatie {idx + 1} van {R2_SCENARIOS.length}
      </p>

      <div className="border-2 rounded-2xl p-5 max-w-lg w-full shadow-md" style={{ backgroundColor: C.bgCard, borderColor: C.brownText }}>
        <p className="text-sm leading-relaxed mb-4 font-medium" style={{ color: C.brownText }}>{sc.tekst}</p>
        <div className="flex flex-col gap-2">
          {sc.opties.map((opt, i) => {
            const isGoed = i === sc.goed;
            const toon = gekozen !== null;
            return (
              <button
                key={i}
                onClick={(e) => kies(i, e)}
                className="text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition-all"
                style={{
                  backgroundColor: toon && isGoed ? C.greenLight : toon && gekozen === i ? C.redLight : C.bgCard,
                  borderColor: toon && isGoed ? C.green : toon && gekozen === i ? C.red : C.beigeMid,
                  color: C.brownText,
                  cursor: toon ? "default" : "pointer",
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {gekozen !== null && (
          <div className="mt-4">
            <p className="text-sm italic font-medium mb-3" style={{ color: gekozen === sc.goed ? C.green : C.red }}>
              {sc.uitleg}
            </p>
            <GameButton onClick={volgende} variant="green" className="w-full">
              {laatste ? "Naar de controlevraag" : "Volgende situatie"}
            </GameButton>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MISSIE 2 · RONDE 1: DE DRUKMETING ───

// wijzerplaat 0 t/m 40 mbar over 270 graden
const M_MIN = 0, M_MAX = 40, M_START = -135, M_SWEEP = 270;
const naarHoek = (waarde) => M_START + ((waarde - M_MIN) / (M_MAX - M_MIN)) * M_SWEEP;

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function boogPad(cx, cy, r, vanDeg, totDeg) {
  const [x1, y1] = polar(cx, cy, r, vanDeg);
  const [x2, y2] = polar(cx, cy, r, totDeg);
  const groteBoog = totDeg - vanDeg > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${groteBoog} 1 ${x2} ${y2}`;
}

function ManometerSVG({ waarde, band }) {
  // band: { lo, hi } in mbar; alleen tonen als hulp (scaffold)
  const cx = 110, cy = 110;
  return (
    <svg viewBox="0 0 220 200" className="w-full max-w-[280px]">
      {/* behuizing */}
      <circle cx={cx} cy={cy} r={100} fill="#FFFEFB" stroke={C.brownText} strokeWidth={5} />
      <circle cx={cx} cy={cy} r={88} fill="none" stroke={C.beigeMid} strokeWidth={1.5} />
      {/* groene band (alleen bij scaffold) */}
      {band && (
        <path
          d={boogPad(cx, cy, 78, naarHoek(band.lo), naarHoek(band.hi))}
          fill="none" stroke={C.green} strokeWidth={10} strokeLinecap="butt" opacity={0.85}
        />
      )}
      {/* schaalstrepen elke 5 mbar, labels elke 10 */}
      {Array.from({ length: (M_MAX - M_MIN) / 5 + 1 }, (_, i) => M_MIN + i * 5).map((v) => {
        const hoek = naarHoek(v);
        const groot = v % 10 === 0;
        const [x1, y1] = polar(cx, cy, 84, hoek);
        const [x2, y2] = polar(cx, cy, groot ? 72 : 77, hoek);
        const [lx, ly] = polar(cx, cy, 60, hoek);
        return (
          <g key={v}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.brownText} strokeWidth={groot ? 2.5 : 1.5} />
            {groot && (
              <text x={lx} y={ly + 4} textAnchor="middle" fontSize={12} fontWeight="bold" fill={C.brownText}>
                {v}
              </text>
            )}
          </g>
        );
      })}
      {/* naald met soepele overgang naar de nieuwe stand */}
      <g style={{ transform: `rotate(${naarHoek(waarde)}deg)`, transformOrigin: "110px 110px", transition: "transform 0.9s cubic-bezier(0.34, 1.3, 0.5, 1)" }}>
        <line x1={cx} y1={cy + 12} x2={cx} y2={cy - 68} stroke={C.red} strokeWidth={4} strokeLinecap="round" />
      </g>
      <circle cx={cx} cy={cy} r={7} fill={C.brownText} />
      <text x={cx} y={182} textAnchor="middle" fontSize={13} fontWeight="bold" fill={C.brown}>mbar</text>
    </svg>
  );
}

const R3_SCENARIOS = [
  {
    type: "Werkdruk", situatie: "Direct na de gasmeter, tijdens verbruik.",
    waarde: 28, band: { lo: 23.4, hi: 30 }, bandTekst: "23,4 tot 30 mbar", goed: "ok", hulp: true,
    uitleg: "28 mbar valt binnen de band van 23,4 tot 30 mbar. In de praktijk staat de werkdruk meestal rond de 28 mbar.",
  },
  {
    type: "Voordruk", situatie: "Bij de toestelingang, voor het gasblok, toestel op vollast.",
    waarde: 19, band: { lo: 20, hi: 30 }, bandTekst: "20 tot 30 mbar", goed: "laag", hulp: true,
    uitleg: "De voordruk moet tijdens verbruik tussen 20 en 30 mbar liggen; 19 mbar is te laag. Zoek de oorzaak in de gastoevoer.",
  },
  {
    type: "Sluitdruk", situatie: "Geen gasverbruik, alle toestellen uit.",
    waarde: 36, band: { lo: 0, hi: 35 }, bandTekst: "maximaal 35 mbar", goed: "hoog", hulp: true,
    uitleg: "De sluitdruk van de huisdrukregelaar mag maximaal 35 mbar zijn; 36 mbar is te hoog. De regelaar sluit niet goed af.",
  },
  {
    type: "Werkdruk", situatie: "Direct na de gasmeter, tijdens verbruik.",
    waarde: 22, goed: "laag", hulp: false,
    uitleg: "Voor de werkdruk geldt 23,4 tot 30 mbar; 22 mbar is dus te laag. Let op: voor de voordruk bij het toestel zou 22 mbar wel voldoende zijn.",
  },
  {
    type: "Sluitdruk", situatie: "Geen gasverbruik, alle toestellen uit.",
    waarde: 33, goed: "ok", hulp: false,
    uitleg: "33 mbar blijft onder het maximum van 35 mbar: de huisdrukregelaar sluit netjes af.",
  },
  {
    type: "Voordruk", situatie: "Bij de toestelingang, voor het gasblok, toestel op vollast.",
    waarde: 32, goed: "hoog", hulp: false,
    uitleg: "De voordruk moet tijdens verbruik tussen 20 en 30 mbar liggen; 32 mbar is te hoog.",
  },
];

const R3_KNOPPEN = [
  { id: "laag", label: "Te laag" },
  { id: "ok", label: "In orde" },
  { id: "hoog", label: "Te hoog" },
];

function RondeDrukmeting({ beoordeel, onDone }) {
  const [stap, setStap] = useState(0);
  const [idx, setIdx] = useState(0);
  const [gekozen, setGekozen] = useState(null);

  const sc = R3_SCENARIOS[idx];
  const laatste = idx === R3_SCENARIOS.length - 1;

  const kies = (id, e) => {
    if (gekozen !== null) return;
    setGekozen(id);
    if (id === sc.goed) beoordeel("goed", e);
    else beoordeel("fout", e);
  };

  const volgende = () => {
    if (laatste) {
      onDone();
      return;
    }
    setIdx((v) => v + 1);
    setGekozen(null);
  };

  if (stap === 0) {
    return (
      <RondeIntro
        title="Ronde 1: De drukmeting"
        intro="Je sluit de druk(verschil)meter aan en leest een waarde af. Maar tegen welke grens houd je die aan? Dat hangt af van waar en wanneer je meet:"
        onStart={() => setStap(1)}
        buttonText="Naar de manometer"
      >
        <UitlegItem term="Werkdruk">direct na de gasmeter, tijdens verbruik. Nominaal 25 mbar, in de praktijk meestal rond 28 mbar; toelaatbaar is 23,4 tot 30 mbar.</UitlegItem>
        <UitlegItem term="Voordruk (verbruiksdruk)">bij de ingang van het toestel, voor het gasblok, terwijl het toestel in bedrijf is. Nominaal 25 mbar; toelaatbaar is 20 tot 30 mbar.</UitlegItem>
        <UitlegItem term="Sluitdruk">de druk als er geen verbruik is en de huisdrukregelaar heeft afgesloten: maximaal 35 mbar.</UitlegItem>
        <UitlegItem term="Meten op vollast">de voordruk meet je terwijl het toestel op vollast brandt: dan stroomt het meeste gas en is het drukverlies in de leiding het grootst.</UitlegItem>
        <p className="text-sm mt-2 font-medium italic" style={{ color: C.brown }}>
          Bij de eerste drie metingen staat de toegestane band als groene boog op de meter. Daarna beoordeel je zonder hulp.
        </p>
      </RondeIntro>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center p-6">
      <StepBanner step={1} />
      <h2 className="text-xl font-bold italic mb-1 text-center" style={{ color: C.brownText }}>
        Beoordeel de meting
      </h2>
      <p className="text-sm mb-3 text-center font-medium" style={{ color: C.brown }}>
        Meting {idx + 1} van {R3_SCENARIOS.length}
      </p>

      {sc.hulp && (
        <UitlegStrook title="Hulp: de toegestane band" defaultOpen>
          <b>{sc.type}</b>: {sc.bandTekst}. De groene boog op de meter laat de band zien.
        </UitlegStrook>
      )}

      <div className="border-2 rounded-2xl p-5 max-w-lg w-full shadow-md flex flex-col items-center" style={{ backgroundColor: C.bgCard, borderColor: C.brownText }}>
        <div className="text-center mb-1">
          <span
            className="inline-block px-3 py-1 rounded-full border-2 text-xs font-bold uppercase tracking-wide"
            style={{ backgroundColor: C.beigeLight, borderColor: C.brown, color: C.brownText }}
          >
            {sc.type}
          </span>
        </div>
        <p className="text-sm text-center font-medium mb-2" style={{ color: C.brown }}>{sc.situatie}</p>
        <ManometerSVG waarde={sc.waarde} band={sc.hulp ? sc.band : null} />
        <p className="text-lg font-bold italic mb-3" style={{ color: C.brownText }}>
          Afgelezen: {String(sc.waarde).replace(".", ",")} mbar
        </p>

        <div className="flex gap-2 w-full">
          {R3_KNOPPEN.map((k) => {
            const toon = gekozen !== null;
            const isGoed = k.id === sc.goed;
            return (
              <button
                key={k.id}
                onClick={(e) => kies(k.id, e)}
                className="flex-1 px-2 py-3 rounded-xl border-2 text-sm font-bold transition-all"
                style={{
                  backgroundColor: toon && isGoed ? C.green : toon && gekozen === k.id ? C.red : k.id === "ok" ? C.greenLight : C.redLight,
                  borderColor: toon && isGoed ? C.green : toon && gekozen === k.id ? C.red : k.id === "ok" ? C.green : C.red,
                  color: toon && (isGoed || gekozen === k.id) ? "white" : C.brownText,
                  cursor: toon ? "default" : "pointer",
                }}
              >
                {k.label}
              </button>
            );
          })}
        </div>

        {gekozen !== null && (
          <div className="mt-4 w-full">
            <p className="text-sm italic font-medium mb-3" style={{ color: gekozen === sc.goed ? C.green : C.red }}>
              {sc.uitleg}
            </p>
            <GameButton onClick={volgende} variant="green" className="w-full">
              {laatste ? "Naar de controlevraag" : "Volgende meting"}
            </GameButton>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MISSIE 2 · RONDE 2: HET TYPEPLAATJE ───

const R4_RIJEN = [
  { id: "g20", gas: "G20", naam: "H-gas", druk: "20 mbar" },
  { id: "g253", gas: "G25.3", naam: "K-gas", druk: "25 mbar" },
  { id: "g31", gas: "G31", naam: "propaan", druk: "30 tot 50 mbar" },
];

const R4_DRUKKAARTEN = [
  { id: "d20", label: "20 mbar", rij: "g20" },
  { id: "d25", label: "25 mbar", rij: "g253" },
  { id: "d3050", label: "30 tot 50 mbar", rij: "g31" },
];

const R4_METINGEN = [
  {
    gas: "G25.3 (K-gas)", waarde: 24,
    tekst: "Het toestel staat op G25.3 (K-gas). Op het drukmeetpunt van het gasblok meet je op vollast 24 mbar.",
    goed: "ok",
    uitleg: "Het typeplaatje geeft voor G25.3 een aansluitdruk van 25 mbar; tijdens verbruik is 20 tot 30 mbar toelaatbaar. De gemeten 24 mbar is dus in orde.",
  },
  {
    gas: "G31 (propaan)", waarde: 27,
    tekst: "Het toestel staat op G31 (propaan). Op het drukmeetpunt van het gasblok meet je op vollast 27 mbar.",
    goed: "fout",
    uitleg: "Voor propaan (G31) geldt volgens het typeplaatje 30 tot 50 mbar. Een voordruk van 27 mbar is te laag voor deze gassoort.",
  },
];

function Typeplaatje({ gekoppeld, handleDrop, alleenLezen = false }) {
  return (
    <div className="w-full max-w-md rounded-xl border-2 overflow-hidden shadow-md" style={{ borderColor: C.brownText, backgroundColor: "#EDEDEA" }}>
      <div className="px-3 py-2 flex items-center justify-between" style={{ backgroundColor: "#D8D8D2" }}>
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: C.brownText }}>Typeplaatje</span>
        <span className="text-[10px] font-medium" style={{ color: C.brown }}>Avanta Ace · categorie II2EK3P</span>
      </div>
      <div className="p-3 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-wide px-1" style={{ color: C.brown }}>
          <span>Gassoort</span><span>Aansluitdruk</span>
        </div>
        {R4_RIJEN.map((rij) => {
          const kaart = R4_DRUKKAARTEN.find((k) => gekoppeld[k.id] === rij.id);
          const inhoud = (
            <div className="grid grid-cols-2 gap-2 items-center">
              <span className="text-sm font-bold" style={{ color: C.brownText }}>
                {rij.gas} <span className="font-medium text-xs" style={{ color: C.brown }}>({rij.naam})</span>
              </span>
              {kaart ? (
                <span className="px-2 py-1 rounded-lg text-xs font-bold border text-center" style={{ backgroundColor: C.greenLight, borderColor: C.green, color: C.brownText }}>
                  {kaart.label}
                </span>
              ) : (
                <span className="px-2 py-1 rounded-lg text-xs font-bold border-2 border-dashed text-center" style={{ borderColor: C.brown, color: C.brown }}>
                  ? mbar
                </span>
              )}
            </div>
          );
          if (alleenLezen) {
            return (
              <div key={rij.id} className="rounded-lg border p-2" style={{ backgroundColor: "white", borderColor: C.beigeMid }}>
                {inhoud}
              </div>
            );
          }
          return (
            <DropTarget key={rij.id} id={rij.id} onDropItem={handleDrop(rij.id)}>
              {({ isHover, flash }) => (
                <div
                  className="rounded-lg border-2 p-2 transition-all"
                  style={{
                    backgroundColor: flash === "wrong" ? C.redLight : flash === "correct" ? C.greenLight : isHover ? C.oliveLight : "white",
                    borderColor: flash === "wrong" ? C.red : flash === "correct" ? C.green : isHover ? C.olive : C.beigeMid,
                  }}
                >
                  {inhoud}
                </div>
              )}
            </DropTarget>
          );
        })}
      </div>
    </div>
  );
}

function RondeTypeplaatje({ beoordeel, onDone }) {
  const [stap, setStap] = useState(0); // 0 uitleg, 1 koppelen, 2 metingen
  const [gekoppeld, setGekoppeld] = useState({}); // kaartId -> rijId
  const [idx, setIdx] = useState(0);
  const [gekozen, setGekozen] = useState(null);

  const allesGekoppeld = Object.keys(gekoppeld).length === R4_DRUKKAARTEN.length;

  const handleDrop = (rijId) => (kaartId, point) => {
    const kaart = R4_DRUKKAARTEN.find((k) => k.id === kaartId);
    if (!kaart || gekoppeld[kaartId]) return undefined;
    if (kaart.rij === rijId) {
      beoordeel("goed", point);
      setGekoppeld((prev) => ({ ...prev, [kaartId]: rijId }));
      return "correct";
    }
    beoordeel("fout", point, { slepen: true });
    return "wrong";
  };

  const meting = R4_METINGEN[idx];
  const laatste = idx === R4_METINGEN.length - 1;

  const kies = (id, e) => {
    if (gekozen !== null) return;
    setGekozen(id);
    if (id === meting.goed) beoordeel("goed", e);
    else beoordeel("fout", e);
  };

  const volgende = () => {
    if (laatste) {
      onDone();
      return;
    }
    setIdx((v) => v + 1);
    setGekozen(null);
  };

  if (stap === 0) {
    return (
      <RondeIntro
        title="Ronde 2: Het typeplaatje"
        intro="Niet elke ketel staat op hetzelfde gas. Het typeplaatje vertelt je welke aansluitdruk bij welke gassoort hoort:"
        onStart={() => setStap(1)}
        buttonText="Naar het typeplaatje"
      >
        <UitlegItem term="Typeplaatje">geeft per gassoort de aansluitdruk. Voor de Avanta Ace in Nederland: G20 (H-gas) 20 mbar, G25.3 (K-gas) 25 mbar en G31 (propaan) 30 tot 50 mbar.</UitlegItem>
        <UitlegItem term="Drukmeetpunt">de voordruk controleer je op het drukmeetpunt van het gasblok, met het toestel op vollast.</UitlegItem>
        <UitlegItem term="Beoordelen">je toetst de gemeten waarde aan de druk die bij de gassoort van het toestel hoort, niet aan een vaste waarde uit je hoofd.</UitlegItem>
      </RondeIntro>
    );
  }

  if (stap === 1) {
    return (
      <div className="flex-1 flex flex-col items-center p-6">
        <StepBanner step={1} />
        <h2 className="text-xl font-bold italic mb-1 text-center" style={{ color: C.brownText }}>
          Koppel de aansluitdruk aan de gassoort
        </h2>
        <p className="text-sm mb-4 text-center font-medium" style={{ color: C.brown }}>
          Sleep de drukkaartjes naar de juiste rij van het typeplaatje.
        </p>

        <div className="flex flex-wrap justify-center gap-2 mb-4">
          {R4_DRUKKAARTEN.filter((k) => !gekoppeld[k.id]).map((k) => (
            <Draggable key={k.id} payload={k.id} ghost={<DragCard label={k.label} small />}>
              <DragCard label={k.label} small />
            </Draggable>
          ))}
        </div>

        <Typeplaatje gekoppeld={gekoppeld} handleDrop={handleDrop} />

        {allesGekoppeld && (
          <div className="mt-5">
            <GameButton onClick={() => setStap(2)}>
              Naar de meting
              <ArrowRight className="w-4 h-4" />
            </GameButton>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center p-6">
      <StepBanner step={1} />
      <h2 className="text-xl font-bold italic mb-1 text-center" style={{ color: C.brownText }}>
        Beoordeel de meting op het gasblok
      </h2>
      <p className="text-sm mb-3 text-center font-medium" style={{ color: C.brown }}>
        Meting {idx + 1} van {R4_METINGEN.length} · het ingevulde typeplaatje is je referentie
      </p>

      <div className="flex flex-col lg:flex-row gap-4 items-center lg:items-start w-full max-w-3xl justify-center">
        <Typeplaatje gekoppeld={gekoppeld} alleenLezen />

        <div className="border-2 rounded-2xl p-5 w-full max-w-md shadow-md flex flex-col items-center" style={{ backgroundColor: C.bgCard, borderColor: C.brownText }}>
          <p className="text-sm text-center font-medium mb-2" style={{ color: C.brownText }}>{meting.tekst}</p>
          <ManometerSVG waarde={meting.waarde} band={null} />
          <p className="text-lg font-bold italic mb-3" style={{ color: C.brownText }}>
            Afgelezen: {meting.waarde} mbar
          </p>
          <div className="flex gap-2 w-full">
            {[{ id: "ok", label: "In orde" }, { id: "fout", label: "Niet in orde" }].map((k) => {
              const toon = gekozen !== null;
              const isGoed = k.id === meting.goed;
              return (
                <button
                  key={k.id}
                  onClick={(e) => kies(k.id, e)}
                  className="flex-1 px-2 py-3 rounded-xl border-2 text-sm font-bold transition-all"
                  style={{
                    backgroundColor: toon && isGoed ? C.green : toon && gekozen === k.id ? C.red : k.id === "ok" ? C.greenLight : C.redLight,
                    borderColor: toon && isGoed ? C.green : toon && gekozen === k.id ? C.red : k.id === "ok" ? C.green : C.red,
                    color: toon && (isGoed || gekozen === k.id) ? "white" : C.brownText,
                    cursor: toon ? "default" : "pointer",
                  }}
                >
                  {k.label}
                </button>
              );
            })}
          </div>
          {gekozen !== null && (
            <div className="mt-4 w-full">
              <p className="text-sm italic font-medium mb-3" style={{ color: gekozen === meting.goed ? C.green : C.red }}>
                {meting.uitleg}
              </p>
              <GameButton onClick={volgende} variant="green" className="w-full">
                {laatste ? "Naar de controlevraag" : "Volgende meting"}
              </GameButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── MISSIE 2 · RONDE 3: DE VLAMSTROOM (kaal) ───

const R5_VLAMSTROOM = [
  {
    waarde: "6,0",
    goed: "ok",
    uitleg: "6,0 uA op laaglast zit ruim boven de grens van 4 uA: de vlamdetectie is in orde.",
  },
  {
    waarde: "3,2",
    goed: "vervangen",
    uitleg: "3,2 uA is kleiner dan 4 uA: de detectie-/ontstekingselektrode moet vervangen worden.",
  },
  {
    waarde: "4,1",
    goed: "ok",
    uitleg: "4,1 uA zit net boven de grens van 4 uA: vervangen hoeft nog niet. Houd de waarde bij het volgende onderhoud in de gaten.",
  },
];

const R5_PROEF = [
  {
    lek: "3,4",
    goed: "dicht",
    uitleg: "Een lekverlies van 3,4 dm3/h is kleiner dan 5 dm3/h: de installatie is voldoende gasdicht.",
  },
  {
    lek: "6,5",
    goed: "lek",
    uitleg: "6,5 dm3/h is meer dan de toegestane 5 dm3/h: de installatie is niet gasdicht. Zoek en verhelp het lek.",
  },
];

function ServiceDisplay({ regel1, regel2, groot, eenheid }) {
  return (
    <div className="w-full max-w-xs rounded-xl border-4 p-4 font-mono" style={{ borderColor: C.brownText, backgroundColor: "#1E2A1E" }}>
      <div className="text-[10px] uppercase tracking-widest mb-1" style={{ color: "#8FB08F" }}>{regel1}</div>
      <div className="text-xs mb-2" style={{ color: "#B8D8B8" }}>{regel2}</div>
      <div className="text-4xl font-bold" style={{ color: "#D6F5D6" }}>
        {groot} <span className="text-lg">{eenheid}</span>
      </div>
    </div>
  );
}

function RondeVlamstroom({ beoordeel, onDone }) {
  const [stap, setStap] = useState(0); // 0 uitleg, 1 vlamstroom, 2 drukdalingsproef
  const [idx, setIdx] = useState(0);
  const [gekozen, setGekozen] = useState(null);

  const inProef = stap === 2;
  const lijst = inProef ? R5_PROEF : R5_VLAMSTROOM;
  const item = lijst[idx];
  const laatsteVanLijst = idx === lijst.length - 1;

  const kies = (id, e) => {
    if (gekozen !== null) return;
    setGekozen(id);
    if (id === item.goed) beoordeel("goed", e);
    else beoordeel("fout", e);
  };

  const volgende = () => {
    setGekozen(null);
    if (!laatsteVanLijst) {
      setIdx((v) => v + 1);
      return;
    }
    if (!inProef) {
      setStap(2);
      setIdx(0);
      return;
    }
    onDone();
  };

  if (stap === 0) {
    return (
      <RondeIntro
        title="Ronde 3: De vlamstroom"
        intro="Tot slot twee controles waarbij je zelf de knoop doorhakt, zonder hulp:"
        onStart={() => setStap(1)}
        buttonText="Open het servicemenu"
      >
        <UitlegItem term="Vlamstroom (GM008)">bij de Avanta Ace lees je de ionisatiestroom uit via servicemenuparameter GM008, met het toestel via de schoorsteenvegerfunctie op minimaal vermogen (laaglast). Is de vlamstroom daar kleiner dan 4 uA, dan vervang je de detectie-/ontstekingselektrode.</UitlegItem>
        <UitlegItem term="Drukdalingsproef">de gasdichtheid controleer je op werkdruk: bij aardgas meet je 180 seconden. De installatie is voldoende gasdicht als het lekverlies kleiner is dan 5 dm3/h.</UitlegItem>
      </RondeIntro>
    );
  }

  const knoppen = inProef
    ? [{ id: "dicht", label: "Gasdicht" }, { id: "lek", label: "Niet gasdicht" }]
    : [{ id: "ok", label: "In orde" }, { id: "vervangen", label: "Elektrode vervangen" }];

  return (
    <div className="flex-1 flex flex-col items-center p-6">
      <StepBanner step={1} />
      <h2 className="text-xl font-bold italic mb-1 text-center" style={{ color: C.brownText }}>
        {inProef ? "De drukdalingsproef" : "Lees GM008 af en beslis"}
      </h2>
      <p className="text-sm mb-4 text-center font-medium" style={{ color: C.brown }}>
        {inProef ? `Proef ${idx + 1} van ${R5_PROEF.length}` : `Uitlezing ${idx + 1} van ${R5_VLAMSTROOM.length}`}
      </p>

      <div className="border-2 rounded-2xl p-5 max-w-md w-full shadow-md flex flex-col items-center" style={{ backgroundColor: C.bgCard, borderColor: C.brownText }}>
        {inProef ? (
          <ServiceDisplay
            regel1="Drukdalingsproef · werkdruk"
            regel2="aardgas · meettijd 180 seconden"
            groot={item.lek}
            eenheid="dm3/h lekverlies"
          />
        ) : (
          <ServiceDisplay
            regel1="Servicemenu · GM008"
            regel2="schoorsteenvegerfunctie · laaglast"
            groot={item.waarde}
            eenheid="uA"
          />
        )}

        <div className="flex gap-2 w-full mt-4">
          {knoppen.map((k) => {
            const toon = gekozen !== null;
            const isGoed = k.id === item.goed;
            return (
              <button
                key={k.id}
                onClick={(e) => kies(k.id, e)}
                className="flex-1 px-2 py-3 rounded-xl border-2 text-sm font-bold transition-all"
                style={{
                  backgroundColor: toon && isGoed ? C.green : toon && gekozen === k.id ? C.red : C.bgCard,
                  borderColor: toon && isGoed ? C.green : toon && gekozen === k.id ? C.red : C.beigeMid,
                  color: toon && (isGoed || gekozen === k.id) ? "white" : C.brownText,
                  cursor: toon ? "default" : "pointer",
                }}
              >
                {k.label}
              </button>
            );
          })}
        </div>

        {gekozen !== null && (
          <div className="mt-4 w-full">
            <p className="text-sm italic font-medium mb-3" style={{ color: gekozen === item.goed ? C.green : C.red }}>
              {item.uitleg}
            </p>
            <GameButton onClick={volgende} variant="green" className="w-full">
              {inProef && laatsteVanLijst ? "Naar de laatste controlevraag" : "Volgende"}
            </GameButton>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── STARTSCHERM ───

function StartScreen({ onStart }) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="py-4 px-5 text-center" style={{ backgroundColor: C.bgHeader }}>
        <img src="/brand/logo-light.png" alt="PractiQ" className="mx-auto mb-2" style={{ height: 30 }} />
        <div className="text-white font-bold italic text-lg">De Gereedschapskist</div>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center gap-5 p-8">
        <div className="rounded-full p-7 border-4" style={{ backgroundColor: C.beigeLight, borderColor: C.brownText }}>
          <Wrench className="w-20 h-20" style={{ color: C.brownText }} />
        </div>
        <h1 className="text-3xl font-bold italic text-center" style={{ color: C.brownText }}>De Gereedschapskist</h1>
        <p className="max-w-sm text-center font-medium" style={{ color: C.brown }}>
          Meten is weten, maar alleen met de juiste meter en een waarde die je kunt vertrouwen.
          Eerst pak je je koffer in: welke meter hoort bij welke parameter?
          Daarna meet je aan de ketel en beoordeel je wat de meter aanwijst.
        </p>
        <div className="border-2 rounded-2xl p-4 max-w-sm w-full text-xs leading-relaxed" style={{ backgroundColor: C.bgCard, borderColor: C.beigeMid, color: C.brownText }}>
          <p className="font-bold mb-1">Zo werkt het</p>
          <p className="mb-1">Meestal klik of tik je op een antwoord. Bij het inpakken en het typeplaatje sleep je kaartjes (of tik je eerst op het kaartje en daarna op de plek waar het hoort).</p>
          <p>Een goede zet levert 100 punten op, een goede controlevraag ook. Een fout kost punten en een hartje. Je hebt 3 hartjes per ronde; zijn ze op, dan sluit de ronde en speel je verder met verse hartjes. Aan het eind kun je rondes herkansen. Foutloos spelen is vijf sterren.</p>
        </div>
        <GameButton onClick={onStart}>Start de game</GameButton>
      </div>
    </div>
  );
}

// ─── RONDE GEFAALD (hartjes op) ───
//
// De kern sluit de ronde bij de derde fout en geeft verse hartjes; de game
// toont alleen de uitleg. Herkansen kan aan het eind, met de beste poging.

function RondeGefaald({ onVerder }) {
  return (
    <div className="fixed inset-0 bg-black/60 z-[150] flex items-center justify-center p-4">
      <div className="rounded-2xl border-2 shadow-2xl p-6 w-full max-w-sm text-center" style={{ backgroundColor: C.bgCard, borderColor: C.red }}>
        <AlertTriangle className="w-12 h-12 mx-auto mb-3" style={{ color: C.red }} />
        <h2 className="font-bold italic text-xl mb-2" style={{ color: C.brownText }}>Je hartjes zijn op</h2>
        <p className="text-sm mb-4" style={{ color: C.brown }}>
          Geen probleem: van fouten leer je. Deze ronde sluit; je gaat verder met verse hartjes. Aan het eind kun je de ronde herkansen, en dan telt je beste poging.
        </p>
        <GameButton onClick={onVerder} className="w-full">Verder</GameButton>
      </div>
    </div>
  );
}

// ─── MAIN ───

// screen → [missie, ronde] voor de progressbar en de voortgangsmeldingen
const SCREEN_INFO = {
  m1intro: [1, 1], r1: [1, 1], r1mc: [1, 1], r2: [1, 2], r2mc: [1, 2],
  m2intro: [2, 1], r3: [2, 1], r3mc: [2, 1], r4: [2, 2], r4mc: [2, 2],
  r5: [2, 3], r5mc: [2, 3],
};

// De kern van de leerdoelen: staat altijd op het eindscherm.
const LEERMOMENTEN = [
  "Elke parameter heeft zijn eigen instrument: druk(verschil)meter, rookgasmeter, universeelmeter, stopwatch met gasmeter en gasdetector",
  "De rookgasmeter meet temperatuur, CO en O2; het CO2-gehalte wordt berekend",
  "Meet alleen met een gekalibreerd en onderhouden instrument, en reken de meetonzekerheid mee voordat je een waarde goed- of afkeurt",
  "Drukgrenzen: werkdruk 23,4 tot 30 mbar, voordruk 20 tot 30 mbar (beide nominaal 25), sluitdruk maximaal 35 mbar",
  "Aansluitdruk van het typeplaatje: G20 20 mbar, G25.3 25 mbar, G31 30 tot 50 mbar; meten op het drukmeetpunt van het gasblok",
  "Vlamstroom via GM008 op laaglast kleiner dan 4 uA: elektrode vervangen; drukdalingsproef 180 seconden op werkdruk, lekverlies kleiner dan 5 dm3/h",
];

const RONDE_SCHERMEN = ["r1", "r2", "r3", "r4", "r5"];
const MC_NAAR_RONDE = { r1mc: "r1", r2mc: "r2", r3mc: "r3", r4mc: "r4", r5mc: "r5" };

export default function MeterkeuzeGame({ initialScreen = "start" }) {
  const [screen, setScreen] = useState(initialScreen);
  const [aandacht, setAandacht] = useState([]);
  const juice = useGameJuice();
  const { sessie, stand, herstart } = useSessie(maakOpzet, { zender });

  // controlemenu-sprong: speel de kern door tot het gevraagde scherm
  useState(() => doorspelenTot(sessie, initialScreen));

  // onthoudt waar deze speler de mist in ging; elk punt maar een keer
  const noteer = useCallback((les) => {
    if (!les) return;
    setAandacht((prev) => (prev.includes(les) ? prev : [...prev, les]));
  }, []);

  // De ronde begint zodra het rondescherm in beeld komt
  // (startRonde is idempotent zolang de ronde al bezig is).
  useEffect(() => {
    if (RONDE_SCHERMEN.includes(screen)) sessie.startRonde();
  }, [screen, sessie]);

  // Een ronde meldt alleen wat de speler deed; de kern bepaalt de punten en
  // de levens, en sluit de ronde als hij vol of gefaald is.
  const beoordeel = useCallback(
    (uitkomst, point, opties) => {
      const gevolg = sessie.beoordeel(uitkomst, opties);
      if (uitkomst === "fout") juice.triggerWrong(gevolg.punten, point);
      else juice.triggerCorrect(gevolg.punten, point);
    },
    [sessie, juice]
  );

  // Staat de kern op het eind (ook direct na een herkansing), dan wint dat
  // van het eigen schermpje; zo is er nooit een los eind-effect nodig.
  const scherm = stand.fase === "eind" ? "end" : screen;

  const resetGame = () => {
    herstart();
    setScreen("start");
    setAandacht([]);
  };

  useEffect(() => {
    if (scherm === "end") {
      juice.triggerLevelUp();
      meldVoortgang({
        missie: 2,
        ronde: 3,
        score: Math.max(0, sessie.stand.punten),
        maxScore: sessie.stand.haalbaar,
        completed: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scherm]);

  const showProgress = !["start", "end"].includes(scherm);
  const [missie, ronde] = SCREEN_INFO[scherm] ?? [1, 1];
  // derde fout: de kern sloot de ronde als gefaald en gaf verse levens
  const gefaald = stand.fase === "rondeklaar" && stand.ronde?.status === "gefaald";

  // Een ronde is af: door naar de controlevraag. Sluit de kernronde ook als
  // er handelingen open bleven (een fout consumeert hier het scenario).
  const rondeAf = (mcScreen) => {
    sessie.rondeKlaar();
    if (sessie.stand.fase === "rondeklaar") sessie.verder();
    if (sessie.stand.fase === "kennisvraag") setScreen(mcScreen);
  };

  const mc = (pool, next, opts = {}) => (
    <div className="flex-1 flex flex-col items-center p-6">
      <StepBanner step={2} />
      <MCControle
        pool={pool}
        beantwoord={(goed) => {
          if (sessie.stand.fase !== "kennisvraag" || sessie.stand.kennisvraag?.beantwoord) return;
          sessie.beantwoordKennisvraag(goed);
          if (goed) juice.triggerCorrect(100);
          else juice.triggerWrong();
        }}
        noteer={noteer}
        onComplete={() => {
          meldVoortgang({
            missie,
            ronde,
            score: Math.max(0, sessie.stand.punten),
            maxScore: sessie.stand.haalbaar,
            completed: false,
          });
          sessie.volgendeKennisvraag();
          if (next !== "end") setScreen(next);
        }}
        {...opts}
      />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden" style={{ backgroundColor: C.bgPage }}>
      <juice.JuiceOverlay />
      <DragProvider>
        <div
          className="max-w-[800px] w-full mx-auto flex flex-col min-h-screen shadow-lg overflow-x-hidden"
          style={{ backgroundColor: C.bgPage, animation: juice.shaking ? "shake 0.3s ease-in-out" : "none" }}
        >
          {showProgress && (
            <ProgressBar currentMission={missie} currentRound={ronde} score={Math.max(0, stand.punten)} lives={stand.levens} />
          )}

          {scherm === "start" && <StartScreen onStart={() => setScreen("m1intro")} />}

          {scherm === "m1intro" && (
            <IntroScreen title="Missie 1: Kies je meter" buttonText="Aan de slag" onNext={() => setScreen("r1")}>
              <div className="leading-relaxed" style={{ color: C.brownText }}>
                <p className="mb-2 flex justify-center"><Wrench className="w-8 h-8" style={{ color: C.olive }} /></p>
                <p className="mb-2">
                  Een goede meting begint bij het juiste <b>instrument</b>. In deze missie pak je je meetkoffer in: welke meter hoort bij welke <b>parameter</b>? En daarna de vraag die vaak vergeten wordt: kun je de waarde op het display eigenlijk wel <b>vertrouwen</b>?
                </p>
                <p>Twee rondes: eerst de koffer, dan kalibratie en miswijzing.</p>
              </div>
            </IntroScreen>
          )}

          {scherm === "r1" && <RondeKoffer beoordeel={beoordeel} onDone={() => rondeAf("r1mc")} />}
          {scherm === "r1mc" && mc(POOL_R1, "r2")}

          {scherm === "r2" && <RondeMeterVertrouwen beoordeel={beoordeel} onDone={() => rondeAf("r2mc")} />}
          {scherm === "r2mc" && mc(POOL_R2, "m2intro")}

          {scherm === "m2intro" && (
            <IntroScreen title="Missie 2: Meet aan de ketel" buttonText="Naar de ketel" onNext={() => setScreen("r3")}>
              <div className="leading-relaxed" style={{ color: C.brownText }}>
                <p className="mb-2 flex justify-center"><Gauge className="w-8 h-8" style={{ color: C.olive }} /></p>
                <p className="mb-2">
                  De koffer is ingepakt. Nu ga je meten en <b>beoordelen</b>: wijst de manometer een waarde aan die past bij de <b>werkdruk</b>, de <b>voordruk</b> of de <b>sluitdruk</b>? Wat zegt het <b>typeplaatje</b> over de gassoort? En wat vertelt <b>GM008</b> je over de vlamdetectie?
                </p>
                <p>Drie rondes: de drukmeting, het typeplaatje, en als afsluiter zonder hulp: de vlamstroom en de gasdichtheid.</p>
              </div>
            </IntroScreen>
          )}

          {scherm === "r3" && <RondeDrukmeting beoordeel={beoordeel} onDone={() => rondeAf("r3mc")} />}
          {scherm === "r3mc" && mc(POOL_R3, "r4")}

          {scherm === "r4" && <RondeTypeplaatje beoordeel={beoordeel} onDone={() => rondeAf("r4mc")} />}
          {scherm === "r4mc" && mc(POOL_R4, "r5")}

          {scherm === "r5" && <RondeVlamstroom beoordeel={beoordeel} onDone={() => rondeAf("r5mc")} />}
          {scherm === "r5mc" && mc(POOL_R5, "end", { lastRound: true })}

          {scherm === "end" && (
            <EindschermKern
              sessie={sessie}
              stand={stand}
              tekst="Sterk werk! Je pakt voortaan de juiste meter voor elke parameter, je vertrouwt alleen op een gekalibreerd instrument en je rekent de meetonzekerheid mee. En aan de ketel weet je precies wat de manometer, het typeplaatje en GM008 je vertellen."
              rondeNamen={RONDE_NAMEN}
              leermomenten={LEERMOMENTEN}
              aandacht={aandacht}
              onHerkans={(rondeId) => setScreen(rondeId)}
              onOpnieuw={resetGame}
            />
          )}

          {gefaald && <RondeGefaald onVerder={() => rondeAf(`${stand.ronde.id}mc`)} />}

          <div className="py-2 text-center text-[10px]" style={{ color: C.brown }}>
            PractiQ · Vakmanschap CO · MicroGame · De Gereedschapskist · eindterm 8.3, leerdoelen 16 en 17
          </div>
        </div>
      </DragProvider>
    </div>
  );
}
