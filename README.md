# InkLite

Lokalna biblioteka svetova i priča: knjige, likovi, mesta, narodi, predanja, veze, slike i kopije, sve na tvom računaru.

- backend: Spring Boot + H2 + Flyway (`backend/`)
- frontend: Angular (`frontend/`)
- podaci: `~/inklite/` (baza, slike, kopije, logovi)

## Svakodnevno korišćenje

Instalacija (i posle svake izmene koju želiš u instaliranoj aplikaciji):

```bash
./scripts/install.sh
```

Posle toga je **InkLite** u meniju aplikacija. Desni klik na ikonicu ima i **Ugasi InkLite**.
Aplikacija radi na http://localhost:8765 i dostupna je samo sa ovog računara.

## Razvoj

Dva terminala:

```bash
cd backend && ./mvnw spring-boot:run
cd frontend && npx ng serve
```

pa http://localhost:4200. Instalirana aplikacija i razvoj koriste isti port (8765), pa ugasi jedno pre nego što pokreneš drugo.

## Kopije

Svaka kopija je jedan zip u `~/inklite/backups/` (baza i sve slike). Pravi se iz menija ili sama, jednom dnevno, pri pokretanju.
