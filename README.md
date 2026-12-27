# InkLite

Lokalna biblioteka svetova i priča, napravljena da izgleda kao iluminirani rukopis. Sve živi na tvom računaru: nema naloga, nema interneta, nema oblaka.

## Šta ume

- **Više knjiga**: svaka knjiga je jedan svet, sa svojom koricom (kožna ili tvoja slika) i animacijom otvaranja.
- **Unosi** u odeljcima: likovi, narodi i vrste, mesta, redovi i kraljevstva, predanja i predmeti. Svaki unos ima podnaslov, podatke i tekst sa iluminiranim inicijalom.
- **Portreti** za likove i **galerije slika** za sve unose, sa potpisima.
- **Veze** između unosa, sa posebnim nazivom za svaki smer (roditelj / dete) ili samo u jednom smeru.
- **Mapa sveta**: tvoja nacrtana mapa na prvoj strani, sa oznakama koje vode na mesta.
- **Hronika**: ere (i one koje teku unazad), događaji po godinama i ko je u njima učestvovao.
- **Beleške na margini** za svaki unos i za celu knjigu.
- **Pretraga** cele knjige (Ctrl+K): imena, tekstovi, podaci i događaji, bez obzira na kvačice (`djordje` nalazi „Đorđe”).
- **Izvoz u PDF**: cela knjiga složena na A4 strane, sa koricom, sadržajem, mapom i hronikom.
- **Kopije**: jedan zip sa bazom i svim slikama, ručno ili samo jednom dnevno.

## Tehnologije

- backend: Spring Boot, JPA, H2 (baza u fajlu), Flyway (`backend/`)
- frontend: Angular (`frontend/`)
- podaci: `~/inklite/` (`data/` baza, `media/` slike, `backups/` kopije, `logs/` logovi, `app/` instalirana aplikacija)

## Svakodnevno korišćenje

Instalacija, i posle svake izmene koju želiš u instaliranoj aplikaciji:

```bash
./scripts/install.sh
```

Posle toga je **InkLite** u meniju aplikacija i otvara se u Firefoxu. Desni klik na ikonicu ima i **Ugasi InkLite**.
Aplikacija radi na http://localhost:8765. Otvara se samo na računaru na kom je pokrenuta; drugi uređaji u mreži (telefon, tuđi laptop) ne mogu da joj pristupe. Instalirati je možeš na koliko god računara hoćeš.

Drugi pregledač: `INKLITE_BROWSER=chromium ~/inklite/app/inklite.sh`.

## Windows

Potrebni su Java 21 ili novija (npr. [Eclipse Temurin](https://adoptium.net)), Node.js LTS i Git.
Kloniraj repo, pa dupli klik na `scripts\windows\install.cmd` (ili u PowerShellu `scripts\windows\install.ps1`).
Posle toga je **InkLite** na radnoj površini i u Start meniju, a u Start meniju je i **Ugasi InkLite**.

Podaci su u `C:\Users\ime\inklite\`. Svaki računar ima svoju biblioteku: knjige prenosiš tako što kopiju sa jednog
računara vratiš na drugom (vidi „Kopije i vraćanje”).

## PDF

Na prvoj strani knjige klikni **izvoz u PDF**, pa **sačuvaj kao PDF** i u prozoru za štampu izaberi **Sačuvaj u PDF**.
Ako vidiš bele ivice ili nema boje pergamenta: **Više podešavanja**, margine **Nijedne** i uključi **Štampaj pozadine**.

## Kopije i vraćanje

Svaka kopija je jedan zip u `~/inklite/backups/`, a čuva se poslednjih 10. Pravi se iz glavnog menija, ili sama pri pokretanju ako je poslednja starija od jednog dana.

Vraćanje iz kopije:

```bash
~/inklite/app/inklite-stop.sh
cd /tmp && rm -rf inklite-restore && mkdir inklite-restore && cd inklite-restore
unzip ~/inklite/backups/IME-KOPIJE.zip
mv ~/inklite/data ~/inklite/data.staro && mkdir ~/inklite/data
unzip database.zip -d ~/inklite/data
mv ~/inklite/media ~/inklite/media.staro && cp -r media ~/inklite/media
```

Kad proveriš da je sve na mestu, obriši `data.staro` i `media.staro`.

## Razvoj

Dva terminala:

```bash
cd backend && ./mvnw spring-boot:run
cd frontend && npx ng serve
```

pa http://localhost:4200. Instalirana aplikacija i razvoj koriste isti port (8765), pa ugasi jedno pre nego što pokreneš drugo (`~/inklite/app/inklite-stop.sh`).

Promene u bazi idu kao nove Flyway migracije u `backend/src/main/resources/db/migration/` (`V9__...sql` i dalje). Postojeće migracije se ne menjaju.
