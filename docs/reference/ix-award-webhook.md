# IX Award 2027: Forms → Notion en Slack (AUT-17)

## Contract

- URL: `https://bot.ciiic.nl/webhook/ix-award`, POST, zonder querystring, Content-Type application/json.
- Header: `X-CIIIC-IX-Award-Signature`, lowercase hex HMAC-SHA256 over de UTF-8 bytes van `POST\n/webhook/ix-award\n` direct gevolgd door de ongewijzigde JSON-body.
- Secret: `IX_AWARD_WEBHOOK_SECRET` in Coolify relaybot, zelfde waarde in forms (eigen runtime-env en WP-configconstante). Op 18 december aangemaakt, runtime-only, read-back geverifieerd. Kopieer in de forms-sessie rechtstreeks tussen de Coolify-apps via de geautoriseerde API zonder waarde te tonen. Sla de waarde nooit op in git of logs.
- Body: de Gravity Forms entry als JSON-object, met `form_id: 53` en `id` (positieve entry-ID, numeriek of decimale string). Overige keys zijn de GF veld-ID's als strings. Field 1 bevat `zelf` of `nominatie`; 7 en 18 zijn verplicht. Tekstvelden zijn strings, optionele velden mogen weg of leeg zijn. Checkboxen 31–35 gebruiken de subkeys (bijv. `"35.1": "akkoord"`), beeld 29/30 een JSON-array van upload-URL's of de GF JSON-string daarvan. De veld-ID's staan in forms `scripts/forms/ix-award-2027.php`.
- Bij een succesvolle nieuwe Notion-rij antwoordt de route 201 met `ok: true, slack: true`, bij Slack-fout 200 met `ok: true, slack: false`, bij bestaande entry 200 met `ok: true, duplicate: true`. Ongeldige handtekening 403, ongeldige inzending 400, ontbrekende configuratie of tijdelijke Notion/receipts-fout 503. Een 503 mag worden herhaald.

## Productieconfiguratie

Notion: [Nominaties CIIIC IX Impact Award 2027](https://app.notion.com/p/43a11fb08c9e81c2929cf6ca6cd23d00) onder Toepassers Award; data source `43a11fb0-8c9e-8158-9649-000b64380f13`, Coolify `IX_AWARD_NOTION_DATA_SOURCE_ID`. Geïntegreerd via bestaande `NOTION_SECRET` (pdf-maker), Notion API 2025-09-03. 24 eigenschappen incl. Entry-ID, Forms-link, statusopties Nieuw/Compleet/Aanvulling gevraagd. De lange antwoorden en beeldlinks staan in de pagina-body. Voor een eigen aanmelding worden nominatorvelden leeg gelaten; bij nominatie wordt de toepasselijke set contactvelden gebruikt.

Slack: `SLACK_BOT_TOKEN` (CIIIC Agent), `IX_AWARD_SLACK_CHANNEL` = channel-ID van #ix-award; bot uitnodigen in dat kanaal. De melding bevat uitsluitend het vaste routelabel (Eigen aanmelding of Nominatie) en een titelvrije Notion-link opgebouwd uit de gevalideerde UUID van de pagina, zonder previews of mrkdwn. Organisatie en toepassing blijven volledig in Notion: de gewenste labels uit velden 7 en 18 kunnen als vrije tekst persoonsgegevens bevatten, evenals de titelslug in de door Notion geretourneerde URL. Bij een Slack-fout of onbruikbaar pagina-ID blijft de rij staan; log vermeldt de entry-ID. Er wordt geen automatische nieuwe melding gepost bij herhaalde inzendingen.

Ontvangstregister: `IX_AWARD_DB_PATH` (default /data/ix-award.sqlite) op het bestaande duurzame volume. Slaat alleen de entry-ID en ontvangststatus op. Een lease van twee minuten verhindert concurrerende writes op een gedeeld volume. Voor een onbekende entry wordt eerst Notion geraadpleegd; na ontvangst wordt de entry gemarkeerd vóór de Slack-call. Als een proces uitvalt tijdens de Notion-call, doet een volgende aanroep na de lease opnieuw een query. Als Slack de melding heeft ontvangen maar het antwoord verloren gaat, of het proces uitvalt tussen ontvangstregistratie en Slack-call, wordt niet automatisch opnieuw gepost. Controleer in dat geval Notion en Slack aan de hand van de log.

## Productieproef na onafhankelijke review

1. Controleer kanaal #ix-award en botlidmaatschap; vul het kanaal-ID in Coolify relaybot in. Controleer de aanwezige Award-envnamen en het persistente /data-volume. Na merge de Coolify-deploy op de goedgekeurde SHA afwachten en /health controleren.
2. Gebruik een gereserveerde synthetische entry-ID die nooit in echte GF entries voorkomt. Zend een synthetische body, controleer dat de handtekeningcontrole afwijst zonder geldige header. Verifieer vervolgens één Notion-rij en één Slack-melding met een geldige header; herhaal exact dezelfde body en controleer beide aantallen.
3. Gebruik ook in velden 7 en 18 synthetische persoonsgegevens. Controleer de eigenschappen en inhoud van de pagina, de werking van de titelvrije Slack-link en dat de hele Slack-melding uitsluitend het vaste routelabel en de link bevat. Verwijder vervolgens alleen de synthetische Slack-melding en archiveer alleen de synthetische Notion-rij. Bewaar geen persoonsgegevens of sleutels in het bewijs.
4. Lever AUT-17 met bewijs per criterium en geef forms vrij voor het toevoegen van de feed en de volledige ketenproef. Controleer ook dat JW-104 (sleutelregister) geleverd is.

## Productiecontrole 18 december 2026, 14:05–14:07 CET

[PR #12](https://github.com/CIIICnl/ciiic-automator/pull/12) gemerged als `432e4c1`. Coolify relaybot op `3ce3823`, deploy `sj622ln6ni1t42hdbkjg7ops` finished, /health healthy. Persistent volume /data bevestigd. Secret en data source aanwezig. Kanaal-ID in Slack vastgesteld, deelname van CIIIC Agent gezien, IX_AWARD_SLACK_CHANNEL ingesteld en teruggelezen. Zonder handtekening en met onjuiste HMAC 403. Geldig getekende onvolledige body 400.

Twee synthetische inzendingen direct naar bot.ciiic.nl, één per route. Beide gaven 201 met slack true. Dezelfde bytes opnieuw gaven per route 200 met duplicate true. Twee controles op Entry-ID vonden per route precies één rij. Contactvelden, nominator, verklaringen, status Nieuw, Forms-link, vrije labels met fictieve persoonsgegevens en de blokken met tekst, onderbouwing en beeld gecontroleerd. Slack toonde precies twee berichten van CIIIC Agent, elk met alleen het vaste routelabel en één titelvrije link, zonder preview of persoonsgegevens. Beide links vanuit Slack geopend en op de bijbehorende Entry-ID en route gecontroleerd.

Alleen de twee botberichten verwijderd via chat.delete met bevestigde kanaal- en bericht-ID. Beide proefpagina's gearchiveerd na controle van UUID en inhoud. Nieuwe query gaf tweemaal nul actieve rijen. De ontvangstregistraties voor de gereserveerde test-ID's blijven behouden. De daadwerkelijke feed van formulier 53 en de proef vanuit Forms vallen onder FRM-31.
