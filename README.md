# 2026-12 Valheim

Statische Informationsseite für die gemeinsame Valheim-Runde, veröffentlicht
über GitHub Pages.

- Live: <https://telany.github.io/2026-12-valheim/>
- Veröffentlichung: Branch `main`, Ordner `/ (root)`

## Bearbeiten

`index.html` ist die Startseite, `assets/` enthält Stile und Bilder. Die Seite
besteht aus reinen statischen Dateien; es gibt keinen Build-Schritt.

```bat
publish.cmd
```

committet alle Änderungen und schiebt sie zu GitHub. Vorher die geänderten
Dateien prüfen. Bereits vorgemerkte Änderungen führen zum Abbruch, damit sie
nicht versehentlich mitveröffentlicht werden. Der neue Stand ist nach Abschluss
des GitHub-Pages-Builds unter der Live-Adresse abrufbar.

Die Commit-Identität ist lokal auf `telany <telanytest@gmail.com>` gesetzt.
Das Remote `origin` verweist auf <https://github.com/telany/2026-12-valheim>.
Für den Push muss der GitHub-Account `telany` angemeldet sein.

## Ersteinrichtung

Noch ausstehend: erster Push und Aktivierung von GitHub Pages. In den
Repository-Einstellungen unter **Pages** die Quelle **Deploy from a branch**,
Branch `main` und Ordner `/ (root)` auswählen.

## Technik

- `.nojekyll` schaltet die Jekyll-Verarbeitung ab, damit Dateien wie
  `assets/` unverändert ausgeliefert werden.
- `robots.txt` und `<meta name="robots">` bitten Suchmaschinen, die Seite nicht
  zu indexieren. Das ist kein Zugriffsschutz: wer die Adresse kennt, kann die Seite
  lesen.
