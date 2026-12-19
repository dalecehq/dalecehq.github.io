# Dalece: strona

Strona firmy Dalece: **https://dalece.com**

Na razie to sam ekran powitalny: animowany, 1-bitowy horyzont z grubych pikseli, który z lewej strony rozpada się w papier, i napis DALECE na linii horyzontu. Pod kursorem działa lupa, która powiększa obraz i drobi piksel.

Kolory, logo, czcionki i zasady stylu są w repozytorium [dalecehq/identyfikacja](https://github.com/dalecehq/identyfikacja).

## Uruchomienie

Potrzebny Node.js 22 lub nowszy.

```bash
npm install
npm run dev        # podgląd na http://localhost:3000
npm run build      # gotowa strona w folderze out/
npm run preview    # podgląd zbudowanej strony z out/
```

Albo w Dockerze, bez Node na Macu ([compose.yaml](compose.yaml)):

```bash
docker compose up                               # podgląd na http://localhost:3000
docker compose run --rm strona npm run lint     # sprawdzenie kodu
docker compose run --rm strona npm run build    # gotowa strona w out/
```

## Publikacja

Każdy push na `main` buduje stronę i publikuje ją na GitHub Pages ([.github/workflows/pages.yml](.github/workflows/pages.yml)). Postęp widać w zakładce **Actions**.

Publikację można też uruchomić ręcznie: **Actions → Publikacja na GitHub Pages → Run workflow** albo z terminala:

```bash
gh workflow run pages.yml -R dalecehq/dalecehq.github.io
```

Strona jest w pełni statyczna (`output: "export"` w [next.config.ts](next.config.ts)), więc nie potrzebuje serwera.

## Domena

Strona jest podpięta pod domenę **[dalece.com](https://dalece.com)** (od 8 grudnia 2026 r.).

| Co | Stan |
| --- | --- |
| `https://dalece.com` | działa, certyfikat HTTPS od GitHuba |
| `http://dalece.com` | przekierowuje na `https://dalece.com` (HTTPS wymuszone) |
| `www.dalece.com` | przekierowuje na `https://dalece.com` |

**Jak to jest ustawione:**

- Rejestrator i DNS: GoDaddy.
- `@` (dalece.com): rekordy A `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` oraz AAAA `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` (serwery GitHub Pages).
- `www`: CNAME na `dalecehq.github.io`.
- GitHub: **Settings → Pages → Custom domain** = `dalece.com`, zaznaczone **Enforce HTTPS**.

Domeny nie trzeba wpisywać w kodzie (plik `CNAME` nie jest potrzebny przy publikacji przez Actions). Adres strony w metadanych jest w [app/layout.tsx](app/layout.tsx) (`metadataBase`).

## Co gdzie jest

| Plik | Co robi |
| --- | --- |
| [components/dither-horizon.tsx](components/dither-horizon.tsx) | Obraz horyzontu: shader WebGL (niebo, słońce, chmury, morze, odbicie, ląd, daleki statek), dither Bayera 8×8, lupa pod kursorem, płynne przejście w papier |
| [components/hero.tsx](components/hero.tsx) | Układ ekranu: obraz, napis DALECE i hasło |
| [app/globals.css](app/globals.css) | Kolory, wysokość horyzontu (`--horizon`), kierunek przejścia (`--fade-dir`), wygląd i animacja napisu |
| [app/layout.tsx](app/layout.tsx) | Czcionki (Tiny5, Host Grotesk), tytuł i opis strony |
| `app/icon.svg`, `app/apple-icon.png` | Ikonka w karcie przeglądarki i na ekranie telefonu (D z logo) |
| `app/opengraph-image.png`, `app/twitter-image.png` | Obrazek do podglądu linku (LinkedIn, Messenger, Slack, X), 1200×630; źródło w [identyfikacja/udostepnianie](https://github.com/dalecehq/identyfikacja/tree/main/udostepnianie) |

Horyzont i kierunek przejścia ustawia CSS (`--horizon`, `--fade-dir`), a shader czyta je stamtąd, więc napis i obraz zawsze trafiają w tę samą linię. Na komputerze obraz wchodzi z lewej, na telefonie od dołu.

Przy ustawieniu systemu „ogranicz ruch” animacje się zatrzymują, a obraz pokazuje jedną klatkę.

## Technologia

Next.js 16 (App Router, statyczny eksport), React 19, Tailwind CSS 4, WebGL bez dodatkowych bibliotek.
