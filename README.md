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

committet alle Änderungen und schiebt sie zu GitHub. Nach etwa einer Minute ist
der neue Stand unter der Live-Adresse abrufbar.

## Technik

- `.nojekyll` schaltet die Jekyll-Verarbeitung ab, damit Dateien wie
  `assets/` unverändert ausgeliefert werden.
- `robots.txt` und `<meta name="robots">` halten die Seite aus Suchmaschinen
  heraus. Das ist kein Zugriffsschutz: wer die Adresse kennt, kann die Seite
  lesen.
