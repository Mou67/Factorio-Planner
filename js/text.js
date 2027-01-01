export const TEXT = {
  de: {
    title: 'Factorio-Planer: Rechner und Blueprint-Generator', want: 'Ich will', perMin: 'pro Minute', addTarget: 'Weiteres Produkt', remove: 'Entfernen', change: 'Produkt ändern',
    assembler: 'Montage', furnace: 'Ofen', belt: 'Band', oil: 'Öl', oilAdvanced: 'Fortgeschritten', oilBasic: 'Einfach', oilCoal: 'Kohleverflüssigung',
    plates: 'Platten sind schon da', kovarex: 'Kovarex nutzen', language: 'Sprache',
    parts: 'Stückliste', machines: 'Maschinen', perProduct: 'Was sie bauen', exact: n => `genau ${n}`, supplyHint: '⤓ heißt: Das liefere ich an, statt es hier zu bauen.', inputs: 'Das musst du anliefern', extras: 'Bänder, Greifarme, Strom',
    supply: 'Anliefern statt bauen', build: 'Selbst bauen', power: 'Strom', miners: (n, m) => `${n} × ${m}`, perMinute: n => `${n}/min`,
    map: 'Bauplan', flow: 'Ablauf', tricks: 'Tricks', topics: 'Themen', allTricks: 'Alle', planTricks: 'Für meinen Plan', fitsPlan: 'Hilft bei deinem aktuellen Plan', sources: 'Quellen', noTricks: 'Zu diesem Plan gibt es keinen besonderen Trick. Schau unter „Alle“.', zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', fit: 'Alles zeigen',
    mapLabel: 'Bauplan der Fabrik. Ziehen verschiebt, Mausrad zoomt. Alle Zahlen stehen in der Stückliste.',
    copy: 'Blueprint kopieren', copied: 'Blueprint kopiert', save: 'Als Datei speichern', copyFail: 'Kopieren blockiert. Nimm „Als Datei speichern“.',
    howto: 'Im Spiel: Blueprint-Bibliothek (B), dann „Zeichenkette importieren“.',
    theme: 'Hell oder dunkel', look: 'Ansicht', lookDrawing: 'Zeichnung', lookGame: 'Spielgrafik', graphicsTitle: 'Echte Spielgrafik einschalten', graphicsPick: 'Ordner auswählen', graphicsReading: 'Bilder werden gelesen …',
    graphicsIntro: 'Du brauchst Factorio auf diesem Computer. Ohne das Spiel bleibt die Zeichnung, alles andere geht genauso.',
    graphicsSteps: {
      Windows: ['Rechtsklick in Steam auf Factorio, dann „Verwalten“ und „Lokale Dateien durchsuchen“. Ohne Steam: Öffne den Spielordner, meist `C:\\Program Files\\Factorio`.', 'Zieh den Ordner `data` in dieses Fenster.'],
      Mac: ['Rechtsklick in Steam auf Factorio, dann „Verwalten“ und „Lokale Dateien durchsuchen“. Ohne Steam: Öffne „Programme“.', 'Rechtsklick auf `factorio`, dann „Paketinhalt zeigen“.', 'Öffne `Contents` und zieh den Ordner `data` in dieses Fenster.'],
      Linux: ['Rechtsklick in Steam auf Factorio, dann „Verwalten“ und „Lokale Dateien durchsuchen“. Ohne Steam: Öffne den entpackten Ordner `factorio`.', 'Zieh den Ordner `data` in dieses Fenster.'],
    },
    graphicsOr: 'Ziehen klappt nicht? Nimm denselben Ordner mit „Ordner auswählen“ und klick auf „Hochladen“, wenn der Browser fragt. Auf dem Mac geht das nicht, weil das Auswahlfenster `factorio` nicht öffnet.',
    graphicsMissing: 'In diesem Ordner sind keine Factorio-Bilder. Nimm den Ordner „data“ aus dem Spielordner.',
    graphicsNote: 'Das machst du einmal pro Browser. Die Bilder bleiben auf deinem Gerät. Nichts wird übertragen, auch wenn der Browser von „Hochladen“ spricht. Mitliefern darf diese Seite sie nicht, das verbietet die Factorio-Lizenz.',
    size: 'Fläche', tiles: (w, h) => `${w} × ${h} Felder`, copies: 'Anzahl', version: 'Spielversion', once: '1 Block', times: n => `${n} Blöcke`,
    noteCopies: (n, belt) => `Bau diesen Block ${n}-mal. Ein einzelnes ${belt} schafft die Menge nicht.`, noteFaster: 'Ein schnelleres Band senkt die Anzahl.',
    noteLoose: n => `${n}: steht ohne Bänder unten im Plan. Beliefere es von Hand oder mit Robotern.`,
    noteSurplus: (n, r) => `${n}: ${r} bleiben übrig. Lagere oder verbrauche sie, sonst bleibt die Anlage stehen.`,
    noteCoalStart: 'Kohleverflüssigung braucht zum Start etwas Schweröl in der Leitung.',
    noteLaunch: 'Die Forschungspakete kommen am Frachtlandeplatz an. Davon ist nur einer pro Planet erlaubt, er gibt auch die Pakete aller anderen Blöcke aus.', notePad: rate => `Der Frachtlandeplatz im Plan gibt höchstens ${rate} aus. Für mehr setz auch an die anderen Seiten Greifarme und Bänder.`,
    noteAcid: 'Uranerz: Der Erzförderer braucht Schwefelsäure.',
    noteWarmup: 'Nach dem Bau füllen sich erst die Bänder. Große Fabriken brauchen dafür einige Minuten.',
    noPlan: 'Dafür gibt es mit der einfachen Ölverarbeitung keinen Weg. Stell Öl auf „Fortgeschritten“.', noMap: 'Für diese Kombination gibt es keinen Bauplan. Die Stückliste stimmt trotzdem.',
    onlyRaw: 'Das ist ein Rohstoff. Du förderst ihn direkt, es gibt nichts zu bauen.',
    search: 'Material suchen', none: q => `Nichts gefunden für „${q}“.`, close: 'Schließen', needs: 'Zutaten', makes: 'Ergibt', time: 'Dauer', seconds: n => `${n} s`, madeIn: 'Gebaut in', usedIn: 'Wird gebraucht für', raw: 'Rohstoff, wird gefördert oder gesammelt.', choose: 'Diesen Plan erstellen', stack: 'Stapelgröße', recipes: 'Rezepte',
    in: 'Zulauf', out: 'Produkt', hand: 'Von Hand', surplus: 'Überschuss', makesHere: 'baut', carries: 'transportiert',
  },
  en: {
    title: 'Factorio Planner: calculator and blueprint generator', want: 'I want', perMin: 'per minute', addTarget: 'Add product', remove: 'Remove', change: 'Change product',
    assembler: 'Assembler', furnace: 'Furnace', belt: 'Belt', oil: 'Oil', oilAdvanced: 'Advanced', oilBasic: 'Basic', oilCoal: 'Coal liquefaction',
    plates: 'I already have plates', kovarex: 'Use Kovarex', language: 'Language',
    parts: 'Parts list', machines: 'Machines', perProduct: 'What they make', exact: n => `exactly ${n}`, supplyHint: '⤓ means: I supply this instead of building it here.', inputs: 'You supply', extras: 'Belts, inserters, power',
    supply: 'Supply instead of building', build: 'Build it here', power: 'Power', miners: (n, m) => `${n} × ${m}`, perMinute: n => `${n}/min`,
    map: 'Blueprint', flow: 'Flow', tricks: 'Tricks', topics: 'Topics', allTricks: 'All', planTricks: 'For my plan', fitsPlan: 'Helps with your current plan', sources: 'Sources', noTricks: 'There is no special trick for this plan. See “All”.', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Show all',
    mapLabel: 'Factory blueprint. Drag to move, scroll to zoom. All numbers are in the parts list.',
    copy: 'Copy blueprint', copied: 'Blueprint copied', save: 'Save as file', copyFail: 'Copying is blocked. Use “Save as file”.',
    howto: 'In the game: blueprint library (B), then “Import string”.',
    theme: 'Light or dark', look: 'Look', lookDrawing: 'Drawing', lookGame: 'Game graphics', graphicsTitle: 'Turn on the real game graphics', graphicsPick: 'Choose folder', graphicsReading: 'Reading pictures …',
    graphicsIntro: 'You need Factorio on this computer. Without the game the drawing stays, everything else works the same.',
    graphicsSteps: {
      Windows: ['Right-click Factorio in Steam, then “Manage” and “Browse local files”. Without Steam: open the game folder, usually `C:\\Program Files\\Factorio`.', 'Drag the folder `data` into this window.'],
      Mac: ['Right-click Factorio in Steam, then “Manage” and “Browse local files”. Without Steam: open “Applications”.', 'Right-click `factorio`, then “Show Package Contents”.', 'Open `Contents` and drag the folder `data` into this window.'],
      Linux: ['Right-click Factorio in Steam, then “Manage” and “Browse local files”. Without Steam: open the unpacked folder `factorio`.', 'Drag the folder `data` into this window.'],
    },
    graphicsOr: 'Dragging does not work? Take the same folder with “Choose folder” and click “Upload” when the browser asks. This does not work on a Mac, because the chooser cannot open `factorio`.',
    graphicsMissing: 'There are no Factorio pictures in this folder. Use the folder “data” from the game folder.',
    graphicsNote: 'You do this once per browser. The pictures stay on your device. Nothing is sent, even if the browser says “upload”. This page may not ship them, the Factorio licence forbids it.',
    size: 'Area', tiles: (w, h) => `${w} × ${h} tiles`, copies: 'Quantity', version: 'Game version', once: '1 block', times: n => `${n} blocks`,
    noteCopies: (n, belt) => `Build this block ${n} times. A single ${belt} cannot carry the amount.`, noteFaster: 'A faster belt lowers the number.',
    noteLoose: n => `${n}: placed without belts at the bottom. Supply it by hand or with robots.`,
    noteSurplus: (n, r) => `${n}: ${r} left over. Store or use it, or production will stop.`,
    noteCoalStart: 'Coal liquefaction needs some heavy oil in the pipe to start.',
    noteLaunch: 'The science packs arrive at the cargo landing pad. Only one is allowed per planet, so it also hands out the packs of all other blocks.', notePad: rate => `The cargo landing pad in the plan hands out at most ${rate}. For more, put inserters and belts on its other sides too.`,
    noteAcid: 'Uranium ore: the mining drill needs sulfuric acid.',
    noteWarmup: 'After building, the belts fill up first. Large factories need several minutes for that.',
    noPlan: 'Basic oil processing cannot make this. Set oil to “Advanced”.', noMap: 'There is no blueprint for this combination. The parts list is still correct.',
    onlyRaw: 'This is a raw material. You gather it directly, there is nothing to build.',
    search: 'Search materials', none: q => `Nothing found for “${q}”.`, close: 'Close', needs: 'Ingredients', makes: 'Makes', time: 'Time', seconds: n => `${n} s`, madeIn: 'Made in', usedIn: 'Used for', raw: 'Raw material, mined or gathered.', choose: 'Create this plan', stack: 'Stack size', recipes: 'Recipes',
    in: 'Input', out: 'Product', hand: 'By hand', surplus: 'Surplus', makesHere: 'makes', carries: 'carries',
  },
};

const MAX_RATE = 1e6; // per minute
export function validRate(text) {
  const n = Number(String(text).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_RATE) : null;
}
// What a person types: "1.500" is 1500 in German and "1,500" is 1500 in English, the way the page prints it.
export function parseRate(text, lang) {
  const grouped = lang === 'de' ? /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/ : /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/;
  return validRate(grouped.test(text.trim()) ? text.replaceAll(lang === 'de' ? '.' : ',', '') : text);
}
