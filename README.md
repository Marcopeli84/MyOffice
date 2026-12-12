# MyOffice

Scrittura e fogli di calcolo per Windows, in italiano, compatibili con i file di Office.

**[Scarica l'ultima versione (MyOffice-Installa.exe)](https://github.com/Marcopeli84/MyOffice/releases/latest/download/MyOffice-Installa.exe)**
· [Tutte le versioni](https://github.com/Marcopeli84/MyOffice/releases)

L'exe non è firmato: se Windows lo blocca, "Ulteriori informazioni" > "Esegui comunque".
Istruzioni e limiti: [LEGGIMI.txt](LEGGIMI.txt).

## Pubblicare una nuova versione

1. Aumentare `version` in `package.json` e `package-lock.json` (`npm version 0.2.0 --no-git-tag-version`)
2. Riscrivere `NOVITA.md`
3. Caricare su `main`: GitHub costruisce l'exe, lo installa e lo prova su Windows, poi crea la release

Componenti di terze parti: [LICENZE-TERZE-PARTI.txt](LICENZE-TERZE-PARTI.txt).
