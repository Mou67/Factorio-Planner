# Factorio-Planer

**Zur Seite: https://mou67.github.io/Factorio-Planner/**

Webseite für Factorio 2.1 (Grundspiel, ohne Space Age). Produkt und Menge pro Minute wählen, dann zeigt sie:

- **Stückliste:** alle Maschinen, Bänder, Greifarme, Rohstoffe und der Strombedarf
- **Bauplan:** 2D-Karte der fertigen Fabrik, als Blueprint ins Spiel kopierbar
- **Ablauf:** welches Material in welchen Schritt fließt
- **Tricks:** 40 Anleitungen, 19 davon mit Zeichnung und Blueprint

Deutsch und Englisch, hell und dunkel, auch auf dem Handy. Der Link in der Adresszeile enthält den ganzen Plan und lässt sich teilen.

## Auf GitHub Pages stellen

1. Repository anlegen und alle Dateien nach `main` schieben.
2. Im Repository **Settings → Pages** öffnen.
3. Bei **Source** „Deploy from a branch“ wählen, dann `main` und `/ (root)`.
4. Nach etwa einer Minute steht die Seite unter `https://<name>.github.io/<repository>/`.

Mit GitHub Pro darf das Repository privat sein. Die Webseite selbst ist trotzdem für jeden mit dem Link offen.

## Lokal starten

Ein Doppelklick auf `index.html` reicht nicht, der Browser braucht einen Webserver:

```
npx http-server -p 8123
```

## Echte Spielgrafik

Die Lizenz von Factorio verbietet, die Originalbilder weiterzugeben. Deshalb liegen sie nicht in diesem Repository.
Wer das Spiel hat, lädt sie einmal pro Browser aus dem eigenen Spielordner:

1. Auf der Seite **Echte Spielgrafik einschalten** anklicken. Die Anleitung für Windows, Mac und Linux steht im Fenster.
2. In Steam: Rechtsklick auf Factorio, **Verwalten → Lokale Dateien durchsuchen**.
3. Nur auf dem Mac: Rechtsklick auf `factorio`, **Paketinhalt zeigen**, dann `Contents` öffnen.
4. Den Ordner `data` in das Fenster der Seite ziehen.

Zurück zur Zeichnung geht es mit **Ansicht**. Die Bilder bleiben im Browser dieses Geräts und werden nicht hochgeladen.

Die kleinen Symbole lädt der Browser direkt von [wiki.factorio.com](https://wiki.factorio.com). Das Wiki sieht dabei wie bei jedem Besuch die IP-Adresse.

## Daten nach einem Spiel-Update erneuern

```
factorio --dump-data
node tools/extract.mjs <Pfad zu data-raw-dump.json> <Pfad zu Factorio/data>
node --test
```

`data-raw-dump.json` liegt danach im Ordner `script-output` der Factorio-Nutzerdaten. Das Skript schreibt `data/factorio.json` und `data/sprites.json` (nur Zahlen und Dateinamen).

Kein offizielles Projekt. Factorio gehört Wube Software.
