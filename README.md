# Naše igre

Adresa: https://vinka2505.github.io/igre/

## Prva objava
1. Na GitHubu napravite javni repozitorij `igre` i u njega stavite sav sadržaj ove mape (i skrivenu mapu `.github`).
2. U repozitoriju: Settings → Pages → Source → **GitHub Actions**.
3. Actions → "Objava na GitHub Pages" → Run workflow (ako se nije sama pokrenula).

## Nova igra
Dodajte mapu `games/ime-igre/` s datotekom `index.html` i po želji `game.json` (`naziv`, `opis`).
Ako igra ima `package.json`, mora imati i `package-lock.json` te `npm run build` koji stvara mapu `dist/`.

## Verzije
Svaka promjena (commit) ostaje u povijesti. Za važne verzije napravite Release (npr. `v1.0.0`) i upišite ga u CHANGELOG.md.

## Online igra
Uređaji se povezuju izravno (PeerJS). Soba postoji dok je otvorena kartica igrača koji ju je stvorio.
Ako školska mreža blokira takve veze, koristite "Lokalno" ili drugu mrežu.
