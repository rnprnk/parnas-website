# Website parnas.ai

De map `website/` is de complete site: gewone HTML, CSS en JavaScript. Er is geen buildstap, database of framework nodig. Zet de inhoud van `website/` in de hoofdmap van het domein.

## Doen voor livegang

1. **Contactformulier koppelen.** Vul bovenaan `top.js` bij `FORMULIER_ADRES` het adres in dat de aanvraag ontvangt. Het formulier stuurt een POST (`application/x-www-form-urlencoded`) met `naam`, `email`, `taal` (nl of en) en `website`. Dat laatste veld is verborgen en hoort leeg te zijn: is het ingevuld, dan is het spam. Een antwoord met status 2xx geldt als gelukt. Staat het adres op een ander domein, dan moet dat CORS toestaan. Zolang `FORMULIER_ADRES` leeg is, ziet de bezoeker het e-mailadres andre.klappe@parnas.ai in plaats van een bevestiging.
2. **Oude adressen doorsturen (301).** De huidige site gebruikt andere adressen:

   | Oud | Nieuw |
   |---|---|
   | `/content/rafini` | `/rafini.html` |
   | `/content/rafini/themas/ziekenhuizen` | `/ziekenhuizen.html` |
   | `/content/rafini/themas/vvt` | `/vvt.html` |
   | `/content/athio` | `/athio.html` |

3. **Foutpagina instellen.** Laat de server `404.html` tonen bij een onbekend adres, met status 404.
4. **Privacyverklaring.** Het formulier verzamelt naam en e-mailadres, maar er zit nog geen privacypagina bij. Stem de tekst af met Parnas.

## Pagina's

| Bestand | Inhoud |
|---|---|
| `index.html` | Homepage |
| `rafini.html` | Rafini, overzicht |
| `ziekenhuizen.html` | Rafini voor ziekenhuizen, 54 thema's en onderzoek |
| `vvt.html` | Rafini voor VVT, 37 thema's en onderzoek |
| `athio.html` | Athio |
| `filosofie.html` | Onze filosofie |

## Goed om te weten

- **Bestanden.** `basis.css` en `top.css` horen bij elkaar en worden in die volgorde geladen. `top.js` doet het menu, de taal, de animaties en het formulier. De homepage heeft daarnaast een eigen script in de pagina voor de berganimatie.
- **Teksten en talen.** Nederlands en Engels staan op dezelfde pagina en dus op hetzelfde adres. Alle teksten staan onderaan elke pagina in `DATA.t.nl` en `DATA.t.en`. Het script vult daarmee de elementen met `data-t`, `data-th` en `data-ta`. Een Nederlandse tekst staat ook in de HTML zelf, voor zoekmachines: pas dus beide plekken aan. Doordat Engels geen eigen adres heeft, vinden zoekmachines vooral de Nederlandse versie.
- **Lettertypen.** Poppins en IBM Plex Sans staan in `fonts/`, er gaat geen verzoek naar Google. De licentie (SIL Open Font License) staat erbij.
- **Cookies.** De site plaatst geen cookies en gebruikt geen statistieken. In de browser wordt alleen de gekozen taal bewaard (`localStorage`) en de stand van het menu tussen twee pagina's (`sessionStorage`).
- **Video.** De server moet deelverzoeken (`Range`) ondersteunen, anders spelen de video's niet af op een iPhone. De meeste servers doen dat vanzelf.
- **CSP.** Gebruikt u een Content Security Policy, dan zijn inline scripts en stijlen nodig (`'unsafe-inline'`, of hashes voor de scripts).
- **Cache.** De bestandsnamen bevatten geen versienummer. Zet de cache van css en js kort, of voeg na een wijziging een versie toe, zoals `top.css?v=2`.
- **Domein.** `canonical`, de deelafbeelding, `robots.txt` en `sitemap.xml` gaan uit van `https://parnas.ai/`. Pas dat aan als het domein met www wordt.
- **Lokaal bekijken.** Start in de map `website` bijvoorbeeld `python3 -m http.server` en open `http://localhost:8000`.
