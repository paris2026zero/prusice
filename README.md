# 📦 Błędy Kurierów — System zarządzania zgłoszeniami

Prosta aplikacja webowa do zarządzania błędami kurierów w dwóch biurach logistycznych.
**Jeden plik HTML** — zero instalacji, zero serwera, zero zależności. Otwierasz w przeglądarce i działa.
**Synchronizacja P2P** — oba biura wymieniają się danymi bezpośrednio (plikiem JSON lub współdzielonym folderem).

---

## 🚀 Jak uruchomić

### Sposób 1 — po prostu otwórz plik (najprostszy)
1. Pobierz plik **`index.html`**
2. Kliknij dwukrotnie — otworzy się w domyślnej przeglądarce
3. Gotowe 🎉

### Sposób 2 — lokalny serwerek (opcjonalnie)
Jeśli wolisz mieć porządny URL:
```bash
# w folderze z plikiem
python3 -m http.server 8000
# albo
npx serve .
```
Potem otwórz `http://localhost:8000`.

### Sposób 3 — wrzuć na hosting
Plik jest w pełni statyczny. Możesz go wrzucić na Netlify / Vercel / GitHub Pages / S3 — wszędzie tam, gdzie da się hostować statyczne pliki.

---

## 👥 Konta demo (kliknij na ekranie logowania)

| Rola | Użytkownik | Co widzi |
|------|-----------|----------|
| **Administrator** | Anna Kowalska | Wszystko + panel admina z wykresami i eksportem |
| **Logistyk** | Piotr Nowak (Wrocław), Magdalena Wójcik (Prusice) | Zgłoszenia w swoim biurze + tworzenie nowych |
| **Kurier** | Jan Kowalski, Marek Wiśniewski (Wrocław), Adam Nowak, Krzysztof Kamiński (Prusice) | Tylko własne zgłoszenia |
| **Manager** | Tomasz Lewandowski | Zgłoszenia ze swojego biura + panel admina |

---

## ✨ Co jest w środku

### 4 role + widoki
- **Administrator** — pełny dostęp, dashboard z wykresami, eksport Excel, historia audytowa
- **Logistyk** — tworzenie zgłoszeń, filtrowanie, komentarze
- **Kurier** — tylko swoje zgłoszenia, dodawanie komentarzy, załączników, oznaczanie „Naprawione"
- **Manager** — dashboard biura + raporty

### Zgłoszenie
- Numer (auto: `BG-2026-0001`)
- Kurier, biuro, kategoria
- Opis, priorytet (Niski/Średni/Wysoki/Krytyczny)
- **Termin poprawy liczony automatycznie z kategorii** (np. „Uszkodzenie" → 24h, „Zagubiona paczka" → 72h)
- Komentarze
- Załączniki (zdjęcia/pliki, do 4 MB na plik, base64 w localStorage)
- Pełna historia zmian

### Statusy z kolorami
| Status | Kolor |
|--------|-------|
| 🟠 Nowe | pomarańczowy |
| 🟡 W trakcie poprawy | żółty |
| 🟢 Naprawione | zielony |
| 🔴 Przeterminowane | czerwony (auto po terminie) |

### Licznik czasu (real-time)
Przy każdym zgłoszeniu widoczny jest licznik typu:
- `2d 5h 12m` — tyle zostało
- `⛔ 0d 3h 45m po terminie` — jeśli przeterminowane
- `✓ zakończone` — dla naprawionych
Aktualizuje się co 30 sekund, bez odświeżania strony.

### Powiadomienia
- 🔔 **W aplikacji** — dzwonek w prawym górnym rogu, toasty na dole
- 📧 **E-mail** — w trybie demo logowany do konsoli + zapisywany w audycie. W produkcji można podpiąć Resend / SMTP (patrz niżej).

Powiadomienia wysyłane przy:
- Utworzeniu zgłoszenia
- Zmianie statusu
- Dodaniu komentarza
- **24h przed terminem** (przypomnienie)
- Przekroczeniu terminu

### Panel admina
- 📊 Wykresy (Chart.js): statusy, błędy wg kuriera, ranking biur, wg kategorii
- 🏆 Ranking kurierów (od najmniej „problematycznych")
- 📜 Historia audytowa (ostatnie 20 zdarzeń + pełny eksport)
- 📥 **Eksport Excel** — zgłoszenia i audyt osobno (xlsx)

### Filtrowanie
Po biurze, kurierze, kategorii, statusie, priorytecie, dacie i wyszukiwaniu pełnotekstowym.

---

## 🛠️ Stack techniczny

| Element | Technologia |
|---------|-------------|
| UI | **Tailwind CSS** (CDN) |
| Reaktywność | **Alpine.js** (CDN) |
| Wykresy | **Chart.js** (CDN) |
| Excel | **SheetJS** (CDN) |
| Dane | `localStorage` (dane przeżywają odświeżenie strony) |
| Ikony | SVG inline (Heroicons-style) |

Wszystko przez CDN — po pierwszym załadowaniu strona działa też offline.

---

## 📧 Podpięcie prawdziwego e-maila (opcjonalne)

Domyślnie „e-maile" tylko logują się do konsoli. Aby naprawdę wysyłać, w pliku zamień funkcję `sendEmail`:

```js
sendEmail(to, subject, body) {
  return fetch('/api/send-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, subject, body })
  });
}
```

A po stronie backendu możesz podpiąć Resend / SendGrid / Postmark. W pliku jest już miejsce na `RESEND_API_KEY` w `.env` (kiedy dorzucisz Next.js).

---

## 💾 Gdzie są dane?

Wszystko siedzi w `localStorage` przeglądarki pod kluczami:
- `cek_users`, `cek_offices`, `cek_categories`
- `cek_reports` (zgłoszenia)
- `cek_audit` (historia zmian i komentarze)
- `cek_notif` (powiadomienia)
- `cek_session_user` (aktualna sesja)

Aby **zresetować do danych demo** — kliknij „Reset danych demo" na ekranie logowania lub w konsoli:
```js
['cek_users','cek_offices','cek_categories','cek_reports','cek_audit','cek_notif','cek_session_user']
  .forEach(k => localStorage.removeItem(k)); location.reload();
```

---

## 🔄 Synchronizacja między biurami

Aplikacja działa **całkowicie offline** na każdym komputerze. Żeby oba biura miały to samo, w panelu admina są **dwie sekcje synchronizacji** z wieloma trybami.

### 🟣 Sekcja 1: „Synchronizacja między biurami" (lokalnie / P2P / folder)

#### 📤📥 Tryb ręczny — eksport/import pliku (działa ZAWSZE)

1. W **biurze A** → kliknij **„Eksport pakiet"** → pobierze się plik `sync-off_waw-2026-07-07.json`
2. Wyślij ten plik do **biura B** — jak chcesz:
   - 📧 e-mailem (załącznik)
   - 💬 przez komunikator (Teams, Slack, WhatsApp)
   - 💾 pendrive / dysk zewnętrzny
   - 🗂 dysk sieciowy (SMB/NFS udział)
   - ☁️ chmura (Dropbox / OneDrive / Google Drive — ręcznie wrzuć i pobierz)
3. W **biurze B** → kliknij **„Import pakiet"** → wybierz plik → system pokaże podgląd → potwierdź
4. Powtórz w drugą stronę (biuro B → biuro A), żeby obie strony miały to samo

**Co robi system przy imporcie:**
- ➕ dodaje nowe zgłoszenia, których nie ma lokalnie
- 🔄 aktualizuje istniejące zgłoszenia **tylko jeśli przychodzący pakiet jest nowszy** (porównanie po `updatedAt`)
- 💬 scala komentarze (nie duplikuje, po ID)
- 📎 scala załączniki (nie duplikuje, po ID)
- 📜 scala historię audytową (append-only)
- 👥 scala użytkowników i biura (bez ruszania ról lokalnych)
- ⚠️ raportuje konflikty w historii synchronizacji

#### 📁 Tryb auto-sync przez folder (Chrome/Edge, wymaga HTTPS lub localhost)

Idealny jeśli oba biura mają **zamontowany ten sam folder** (Dropbox, OneDrive, Google Drive, NAS):
1. W każdym biurze → kliknij **„Auto-sync (folder)"** → wybierz ten sam folder sieciowy
2. Aplikacja utworzy tam plik `sync-off_waw.json` (w biurze A) i `sync-off_krk.json` (w biurze B)
3. Co **60 sekund** aplikacja:
   - zapisuje swój aktualny pakiet do folderu
   - wczytuje pakiety z innych biur
   - scala dane
4. Zero klikania — synchronizacja w tle

⚠️ File System Access API działa tylko w **Chrome / Edge** i wymaga HTTPS lub `localhost`. Przy `file://` nie zadziała — wtedy zostaje tryb ręczny.

### 🔵 Sekcja 2: „Sync przez sieć / serwer" (OneDrive / SharePoint / własny serwer / webhook)

Cztery tryby do wyboru. Po wybraniu trybu aplikacja automatycznie (debounce 2s) wysyła webhook/push przy każdej zmianie lokalnej, a polling (domyślnie co 60s) obsługuje pull.

#### 🔵 Tryb HTTP (push + pull) — dla własnego serwera

Aplikacja robi `PUT {baseUrl}/sync-{officeId}.json` i `GET {baseUrl}/sync-{otherOffices}.json`.

**Mini serwer w Pythonie (15 linii)** — uruchom na dowolnym kompie w sieci:
```python
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
    def do_OPTIONS(self): self.send_response(204); self._cors(); self.end_headers()
    def do_GET(self):
        p='files'+self.path
        if os.path.exists(p):
            self.send_response(200); self._cors()
            self.send_header('Content-Type','application/json'); self.end_headers()
            self.wfile.write(open(p,'rb').read())
        else: self.send_response(404); self._cors(); self.end_headers()
    def do_PUT(self):
        ln=int(self.headers.get('Content-Length',0)); body=self.rfile.read(ln)
        os.makedirs('files', exist_ok=True)
        open('files'+self.path,'wb').write(body)
        self.send_response(200); self._cors(); self.end_headers()
print('Sync server on :8765'); HTTPServer(('0.0.0.0',8765),H).serve_forever()
```

Uruchom: `python3 sync_server.py`. W aplikacji: tryb **HTTP**, base URL `http://localhost:8765` (albo IP innego kompa w sieci LAN). Aplikacja wyśle i pobierze automatycznie co 60s.

**Alternatywy dla własnego serwera:**
- **Node.js + Express** (~10 linii, snippet w panelu admina → Presety)
- **Cloudflare Worker** (darmowy, globalny, KV/R2 storage)
- **Vercel/Netlify Functions** (serverless, darmowy tier)
- **n8n / Make.com / Zapier** (gotowe webhooki)

#### 🔵 Tryb OneDrive/SharePoint (przez Power Automate) — najprostszy dla M365

Bezpośrednie wywołania PUT/GET z przeglądarki do OneDrive wymagają OAuth, więc **prościej przez Power Automate**:

1. Zaloguj się na [make.powerautomate.com](https://make.powerautomate.com)
2. Nowy flow → **„Automated cloud flow"**
3. Trigger: **„When an HTTP request is received"**
4. W Request Body JSON Schema wklej: `{}`
5. Akcja: **„OneDrive for Business" → „Create file"**
   - Folder: `/Documents/Sync`
   - File Name: `sync-data.json`
   - File Content: `triggerOutputs()['body']`
6. Zapisz → skopiuj **HTTP POST URL** triggera
7. W aplikacji: tryb **„Webhook"**, wklej URL → **Uruchom auto-sync**

Przy każdej zmianie lokalnej aplikacja POSTuje dane → Power Automate zapisuje plik do OneDrive. **Bez CORS-ów, bez OAuth, bez serwera.**

Dla SharePoint identycznie, tylko akcja **„SharePoint" → „Create file"** i wybierz swoją bibliotekę dokumentów.

#### 🔵 Inne tryby

- **Tylko push** — wysyła pakiet do URL przy każdej zmianie, nie pobiera
- **Tylko pull** — pobiera pakiety z innych biur z URL, nie wysyła
- **Webhook** — POST do URL przy każdej zmianie (tryb no-cors, przechodzi prawie zawsze — dla Zapier/Make/n8n)

#### ⚠️ Ważne o CORS

Jeśli widzisz błąd **„Failed to fetch"** lub **„CORS policy"** — serwer, do którego się łączysz, nie zwraca nagłówka `Access-Control-Allow-Origin`. Rozwiązania:
- Dodaj ten nagłówek na swoim serwerze (przykład wyżej)
- Użyj trybu **Webhook** (wysyła z `mode: 'no-cors'` — przechodzi prawie zawsze)
- Użyj **Power Automate / Zapier / Make** (one mają włączone CORS)

#### 🔁 Auto-resume

Konfiguracja sync (URL, token, tryb) jest zapisywana w localStorage. Po odświeżeniu strony lub ponownym otwarciu aplikacji sync wznawia się automatycznie.

---

## 🔄 Migracja do Supabase / bazy danych

Plik HTML celowo trzyma logikę w jednym miejscu. Jeśli chcesz podpiąć Supabase:
1. Funkcje `createReport`, `addComment`, `setStatus`, `markFixed`, `deleteReport`, `login`, itp. zamień na wywołania Supabase client SDK
2. `loadFromStorage()` i `save()` zamień na `supabase.from('reports').select()`
3. Reszta UI zostaje bez zmian

Daj znać, jeśli chcesz — mogę wygenerować wersję z Supabase w osobnym pliku.

---

## 🆕 Co nowego (v11)

### 1. Koniec z powracającymi starymi zgłoszeniami
- Aplikacja **nie zawiera już żadnych zgłoszeń demo** — startuje z całkowicie czystą bazą.
- Przy pierwszym uruchomieniu nowej wersji baza jest resetowana, a **KV Workera jest jednorazowo czyszczone** (usuwane pliki `sync-*.json`).
- Auto-sync jest wstrzymywany na 60 s po czyszczeniu, żeby stare dane nie wróciły z serwera.
- Jeśli mimo to widzisz stare dane: na ekranie logowania kliknij **„Wyczyść wszystko (lokalne + serwer)"**, a w razie potrzeby usuń ręcznie klucze KV w panelu Cloudflare.

### 2. Kary za przeterminowane zgłoszenia
- Każda kategoria ma **kwotę kary** (edytowalna w Panelu admina → Zarządzanie kategoriami).
- Gdy kurier nie poprawi błędu w terminie, zgłoszenie automatycznie dostaje status **„Zgłoszenie przeterminowane"** i **nalicza się kara**.
- Zakładka **Kary** pokazuje cennik wg kategorii oraz **sumę kar per kurier** (kary się sumują). Kurier widzi tylko własne kary.
- Domyślne kwoty (zł): Błędne doręczenie 150 · Rozliczenie DOR/Ident 100 · Pobranie bez listy 120 · D12 200 · Status odmowy 100 · COD 250.

### 3. Automatyczne e-maile
- W **Ustawieniach sync → Automatyczne e-maile** włącz wysyłkę i podaj URL endpointu.
- E-maile wychodzą przy: nowym zgłoszeniu, zmianie statusu, przeterminowaniu (z kwotą kary), komentarzu.
- Bez konfiguracji e-maile trafiają tylko do dziennika audytu (log w konsoli + historia).

#### Konfiguracja wysyłki e-mail przez Cloudflare Worker (Resend)
1. Załóż darmowe konto na [resend.com](https://resend.com), pobierz **API key**.
2. W Cloudflare → Twój Worker → **Settings → Variables and Secrets** dodaj:
   - `RESEND_API_KEY` = twój klucz Resend (jako Secret)
   - `EMAIL_FROM` = np. `Błędy Kurierów <noreply@twojadomena.pl>` (adres z domeny zweryfikowanej w Resend; bez własnej domeny użyj `onboarding@resend.dev`)
3. Wgraj zaktualizowany `cloudflare_worker.js` (zawiera trasę `POST /send-email`).
4. W aplikacji ustaw **URL endpointu e-mail** na:
   `https://TWOJ-WORKER.workers.dev/send-email?t=GlsTransport2026-Sync`
   (token `t=` musi być w URL, bo aplikacja wysyła w trybie `no-cors`).

---

## 📝 Licencja

MIT — użyj jak chcesz.