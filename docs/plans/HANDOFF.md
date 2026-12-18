# Herstel PR #12 (AUT-17), tier flagship-review

Rol: uitvoer.

## Stand bij vertrek (18 december 2026)

- [Onafhankelijke review](https://github.com/CIIICnl/ciiic-automator/pull/12#pullrequestreview-6410554811) op e26299ec418b284cd854a526112b112ad8ea67b8 vraagt wijzigingen. Geen merge of productieproef. npm test 98/98 en CI groen. Lokale proef met gemockte diensten gaf 201 en stuurde een synthetisch e-mailadres uit veld 7 en telefoonnummer uit 18 letterlijk door naar de Slack-payload. JW-104 staat nog open.
- Notion-database onder Toepassers Award aangemaakt: [Nominaties CIIIC IX Impact Award 2027](https://app.notion.com/p/43a11fb08c9e81c2929cf6ca6cd23d00). Productie-integratie pdf-maker heeft toegang, 24 eigenschappen incl. drie jury-statusopties teruggelezen.
- Coolify relaybot: IX_AWARD_WEBHOOK_SECRET en IX_AWARD_NOTION_DATA_SOURCE_ID aangemaakt en teruggelezen (runtime-only). Nog geen deployment. Kanaal-ID IX_AWARD_SLACK_CHANNEL ontbreekt; Jaap heeft de taak om #ix-award te maken en bot CIIIC Agent uit te nodigen.
- JW-104 sleutelregister gepubliceerd, FRM-31 contract gepubliceerd met blokkade AUT-17. AUT-17 blijft open tot bewijs.

## Opdracht

1. Werk op feat/ix-award-intake in PR #12. Verwerk de review in postAwardMessage. Bewaar alle gegevens in Notion. Gebruik bij ongecontroleerde vrije tekst alleen de route en een titelvrije Notion-link uit page.id in Slack. Leg de afwijking van de gewenste organisatie- en toepassingslabels vast in contract en PR.
2. Test beide routes met synthetische persoonsgegevens in velden 7 en 18 en de Notion-slug. Controleer de hele Slack-payload, de volledige Notion-inhoud en herhaling. Draai npm test en push naar dezelfde PR. Merge niet zelf.
3. Overschrijf deze handoff voor onafhankelijke review-en-merge op de nieuwe SHA, behoud de onderstaande productieopdracht en het doorgeefblok en neem de overschrijfplicht weer op als laatste genummerde stap.

## Daarna bij onafhankelijke review-en-merge


1. Review PR #12 onafhankelijk, op actuele head-SHA; loop autorisatie, raw-body signature, mapping en privacy, SQLite-receipt/concurrentie en foutafhandeling na. Draai npm test. Noteer oordeel en SHA in review. Bij wijzigingsverzoek: terug naar uitvoer.
2. Bij akkoord: merge uitsluitend de goedgekeurde SHA, wacht deploy af en controleer /health. Laad de livegang-skill plus Coolify-skill voor de productieproef. Controleer het kanaal en botlidmaatschap, configureer IX_AWARD_SLACK_CHANNEL en verifieer het duurzame /data-volume.
3. Volg de proef en cleanup in docs/reference/ix-award-webhook.md: ongeldige auth, synthetische geldige inzending, identieke herhaling, privacy van Slack, alleen synthetische rij/bericht opruimen. Controleer ook levering JW-104.
4. Registreer bewijs per Done when van AUT-17 via briefings.sh evidence/close wanneer aantoonbaar geleverd. FRM-31 wordt dan vrijgegeven aan forms voor de end-to-end feedproef. Bij blokkade laat AUT-17 open en noteer de concrete resterende stap.
5. Rond merge-housekeeping af en overschrijf deze handoff; behoud het nog wachtende werk hieronder en neem deze overschrijfplicht weer op als laatste genummerde stap.

## Terugkeer-check

- [x] **AUT-12** Beantwoord via briefing AUT-14 (`ciiic-automator--from--ciiic-nieuwsbrief--2026-12-03.md`): eerste Brevo-send donderdag 10 december, go/no-go maandag 7 december en delta woensdag 9 december. Achterhaald: de send is 7 januari 2027, go/no-go en delta 5 januari.

## Doorgeefblok: bestaande opdrachten behouden

### Go/no-go en delta dinsdag 5 januari 2027 (beslisronde, TODO #9, tier `flagship-review`)

Rol: stuur. Beslisronde met Jaap over de eerste Brevo-send van donderdag 7 januari 2027: go/no-go read-only draaien, rapport en besluit vastleggen, daarna de delta.

**Verplaatst.** De eerste Brevo-editie ging van 10 december naar 7 januari 2027 (Jaap, 10 december, bevestigd 17 december; JW-89, AUT-15). De laatste Mailchimp-editie is die van 17 december; in de kerstvakantie gaat er niets uit. **Start de go/no-go niet vóór 5 januari**: het attest is drie dagen geldig en een delta van december is dan oud. Wel nu al startbaar: de hertest bij mailbox.org (briefing AUT-16, `workhorse`) en TODO #10.

#### Stand bij vertrek (5 december)

- PR #11 (consentscopes, contract v2) gemerged als `94e7463` op de flagship-goedgekeurde SHA `ef05ec3`; Coolify-deploy finished, `/health` healthy. TODO #11 dicht, briefing AUT-11 met bewijs geleverd, terugmelding `2026-10-29--from-ciiic-automator--to-ciiic-nieuwsbrief--consent-scope-live.md` gepubliceerd (eventmails altijd via de snapshot).
- Go/no-go van 7 december, 15:02 CET (bron: briefing AUT-15): bestemming geverifieerd, nul afwijkingen, alleen het verlopen attest blokkeerde. Delta 50 suppressies, 58 toevoegingen, 5 naamupdates, 0 holds; achterhaald, alleen als referentie.
- Go/no-go van 29 oktober: `go: false` alleen door het attest van 21 oktober; delta 9 adds, 9 suppressies, 1 update, 0 hold. Rapport `docs/reports/brevo-go-no-go-2026-10-29.md`.
- Volgens briefing AUT-14 telde Brevo-lijst 20 op 3 december nog 2.163 leden, gelijk aan de baseline van 21 oktober. Gebruik voor het besluit de nieuwe delta sinds T0.
- De permissieclassifier weigert productie-reads (ssh naar de relaybot-container) vanuit de agent: Jaap draait het commando uit het doorgeefblok zelf met `! bash <script>` of plakt het.
- Coolify-API werkt via `ciiic-env` met `$COOLIFY_URL/deployments/applications/m7z1z547ie42j0d60fy0tvxx?take=2` (`COOLIFY_URL` bevat al `/api/v1`).

#### Opdracht

1. Werk op feat/ix-award-intake in PR #12. Verwerk de review in postAwardMessage. Bewaar alle gegevens in Notion. Gebruik bij ongecontroleerde vrije tekst alleen de route en een titelvrije Notion-link uit page.id in Slack. Leg de afwijking van de gewenste organisatie- en toepassingslabels vast in contract en PR.
2. Test beide routes met synthetische persoonsgegevens in velden 7 en 18 en de Notion-slug. Controleer de hele Slack-payload, de volledige Notion-inhoud en herhaling. Draai npm test en push naar dezelfde PR. Merge niet zelf.
3. Overschrijf deze handoff voor onafhankelijke review-en-merge op de nieuwe SHA, behoud de onderstaande productieopdracht en het doorgeefblok en neem de overschrijfplicht weer op als laatste genummerde stap.

## Daarna bij onafhankelijke review-en-merge


1. Laat Jaap de Automations-pagina in Brevo opnieuw bevestigen en zet een vers attest `<T>-automations.json` (0600, velden als in het doorgeefblok) in `/data/consent/migration`; via een script dat Jaap zelf draait.
2. Laat Jaap het go/no-go-commando uit het doorgeefblok draaien met `--automation-evidence` naar het nieuwe attest. Lees de uitkomst: `go`, `destination.verified`, delta-aantallen, holds, `unexpectedSuppression`. Bij een blacklist op een lid van lijst 20: adres eerst handmatig uit lijst 20, dan opnieuw.
3. Neem TODO #6 (bezorging mailbox.org) mee in het oordeel: Jaap gaf op 10 december mandaat voor één hertest (AUT-16), niet voor Brevo-support. Is herstel niet bewezen, zeg dan expliciet wat dat betekent voor mailbox.org-ontvangers op 7 januari.
4. Schrijf `docs/reports/brevo-go-no-go-2027-01-05.md` en het besluit in `done/decisions.md`; werk TODO #9 bij. Op een branch, gemerged naar main (docs-only).
5. Doe daarna dezelfde dag de delta (zelfde rol en tier; procedure in het doorgeefblok): Jaaps akkoord op het verse diff, toepassen, teruglezen, T1 naar ciiic-nieuwsbrief. Op 6 januari worden de drafts klaargezet; controleer op 7 januari vóór verzending nog eens op late Mailchimp-afmeldingen en bounces. Overschrijf dan deze handoff, behoud doorgeefblok en terugkeer-check, en neem deze overschrijfplicht weer op als laatste genummerde stap.



**Go/no-go en delta dinsdag 5 januari 2027 (TODO #9, `flagship-review`, beslisronde met Jaap).** Jaap draait de productie-reads zelf. Vervang `<T>` in het commando door de tijdstempel van het verse attest. Go/no-go read-only:

```sh
op item get "CIIIC consent export key (migratie-dry-run)" --vault CIIIC --fields password --reveal | ssh root@51.15.131.87 'c=$(docker ps --filter name=m7z1z547ie42j0d60fy0tvxx --format "{{.Names}}" | head -1); docker exec -i "$c" sh -c "read K; export CONSENT_EXPORT_KEY=\$K; cd /app; node scripts/consent-delta-import.mjs go-no-go --base-run /data/consent/migration/2026-10-21T11-01-06-771Z-dryrun.json --automation-evidence \"/data/consent/migration/<T>-automations.json\""'
```

Het attest van 21 oktober blokkeert bij `--max-age-days 3`: Jaap bevestigt de Automations-pagina opnieuw, dan een nieuw `<T>-automations.json` (0600, zelfde velden: `checkedBy`, `checkedAt`, `listName`, `scope: account-and-list`, drie `*Disabled: true`) in `/data/consent/migration`. Rapport `docs/reports/brevo-go-no-go-2027-01-05.md`, besluit in `done/decisions.md`. Bekend gedrag: een Brevo-blacklist op een lid van lijst 20 telt als `unexpectedSuppression` en zet `destination.verified` op false; dan weigert `apply` de hele delta en moet dat adres eerst handmatig uit lijst 20. Delta, ook 5 januari (rol stuur, tier `flagship-review`): dry-run, akkoordbestand `<T1>-delta-approval.json` met `t0`, `baselineT0`, `snapshotPath`, `runSha256`, `approvedBy: "Jaap"`, `approvedAt`; nieuw attest ná het akkoord; `apply` zonder en mét `--apply`; `event-log`; rapport; terugmelding T1 naar ciiic-nieuwsbrief via briefing. Stand 29 oktober: delta 9/9/1, binnen de churn-marge van 21 oktober; de delta vraagt toch een eigen akkoord op het concrete diff.

TODO #10: foutmeldingen-allowlist voor de import-CLI's (workhorse, klein).

TODO #6: Brevo-support is de aanbevolen route op basis van het RBL-rapport van 19 oktober. Een supportbericht of hertest vraagt expliciet mandaat; bewijs van herstel is `delivered` plus sender-IP voor mailbox.org. Clicktracking op de magic link vraagt een afzonderlijk besluit. Telt mee in de go/no-go van 5 januari. Mandaat sinds 10 december: één hertest (AUT-16), nog geen support.

TODO #5 vraagt afzonderlijk activatiemandaat en concrete acceptatie: autoritatieve DOI-bevestiging, CIIIC-signing-/registerconfiguratie, getekende Form43-feed7, reconciliation vóór T0 en nieuwsbriefboekhouding; pas dan `CIIIC_CONSENT_ROUTE=enabled`. Het editiecontract gaat pas live met die activatie: `NEWSLETTER_EDITION_TOKEN` in Coolify en via 1Password naar ciiic-nieuwsbrief, Brevo-marketingwebhook ook voor `delivered`/`sent`, en dan een activatiebriefing naar ciiic-nieuwsbrief. De contractbriefings van 6 oktober naar forms en ciiic-nieuwsbrief en de hubbriefing over Form43/feed7 blijven voorbereidingsopdrachten zonder activatiemandaat.

Radar-nacontrole: kijk in monitor of `springer-vr` en `nature-heritage` items opleverden sinds 9 oktober. Springer met nul items die dag kan een bot-challenge zijn.

Kleine bevinding, geen item: de code-default van `NOTION_CONTACTEN_DS_IDS` in `src/services/jaarevent.js` noemt een tweede data source (`30411fb0…`) die niet meer bestaat; de query krijgt 404 en slaat hem over.

Brevo-huishouding, geen item: lijst 19 "Contacts involved in conversations" (map 18) is door Brevo Conversations aangemaakt; vier draftcampagnes van 6 oktober staan op testlijst 3. Laten staan tot na de eerste send.

## Extra van Jaap

_(leeg)_
