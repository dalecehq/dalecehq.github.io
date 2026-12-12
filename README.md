# Dalece: strona

Strona firmy Dalece: **https://dalece.com**

Jedna prosta strona. Na górze animowany, 1-bitowy horyzont z grubych pikseli na cały ekran, ze słońcem i statkiem pośrodku. Pod spodem tylko adres `kontakt@dalece.com` i stopka.

Lupa powiększa obraz i drobi piksel. Domyślnie stoi na statku w środku słońca: otwiera się na nim zaraz po wejściu obrazu. Dopiero w lupie widać, że statek niesie flagę z napisem DALECE (litery z czcionki Tiny5, piksel w piksel). Kursor (albo palec) może ją przejąć, a gdy zjedzie z obrazu, lupa wraca na statek. Na stronie nie ma osobnego dużego napisu; nagłówek `h1` „Dalece” jest tylko dla czytników ekranu i wyszukiwarek.

Kolory, logo, czcionki i zasady stylu są w repozytorium [dalecehq/identyfikacja](https://github.com/dalecehq/identyfikacja).

## Uruchomienie

Potrzebny Node.js 22 lub nowszy.

```bash
npm install
npm run dev        # podgląd na http://localhost:3000
npm run build      # gotowa strona w folderze out/
npm run preview    # podgląd zbudowanej strony z out/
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
| [components/dither-horizon.tsx](components/dither-horizon.tsx) | Obraz horyzontu: shader WebGL (niebo, słońce, chmury, morze, odbicie, ląd, statek z flagą DALECE w środku słońca), dither Bayera 8×8, lupa (domyślnie na statku) |
| [components/hero.tsx](components/hero.tsx) | Ekran powitalny: obraz na cały ekran i ukryty nagłówek „Dalece” |
| [components/contact.tsx](components/contact.tsx) | Adres `kontakt@dalece.com` pod obrazem (link do poczty) |
| [components/site-footer.tsx](components/site-footer.tsx) | Stopka: hasło i © |
| [app/globals.css](app/globals.css) | Kolory, wysokość ekranu powitalnego i horyzontu (`--frame-h`, `--horizon`), wygląd adresu pod obrazem |
| [app/layout.tsx](app/layout.tsx) | Czcionka (Host Grotesk), tytuł i opis strony |
| `app/icon.svg`, `app/apple-icon.png` | Ikonka w karcie przeglądarki i na ekranie telefonu (D z logo) |
| `app/opengraph-image.png`, `app/twitter-image.png` | Obrazek do podglądu linku (LinkedIn, Messenger, Slack, X), 1200×630; źródło w [identyfikacja/udostepnianie](https://github.com/dalecehq/identyfikacja/tree/main/udostepnianie) |

Wysokość horyzontu ustawia CSS (`--horizon`: 0,55 na telefonie, 0,6 na komputerze), a shader czyta ją stamtąd.

Przy ustawieniu systemu „ogranicz ruch” animacje się zatrzymują, a obraz pokazuje jedną klatkę.

## Technologia

Next.js 16 (App Router, statyczny eksport), React 19, Tailwind CSS 4, WebGL bez dodatkowych bibliotek.
