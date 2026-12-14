# OEM connectivity — Brazil — 2026-12-14

## Verified public evidence
- BYD Dolphin Mini owner manual, DiLink addendum, section 8: https://www.byd.com/material/__CN/byd-site/br/manuais-p%C3%B3s-vendas/updates-03-11-2026/DOLPHIN_M_MP_26106_Site.pdf#page=168 — 3 GB courtesy for 2 years; OEM remote app and OTA 500 MB/month for 10 years, subject to coverage and quota. Do not extrapolate these terms to the 2023 Yuan.
- BYD Brazil / TIM announcement 2026-11-10: https://bydbrasil.com.br/byd-avanca-em-conectividade-no-brasil-com-tecnologia-para-a-sua-frota-de-veiculos-leves-e-infraestrutura-5g-no-complexo-industrial-de-camacari/ — embedded connectivity and eSIM partnership; not a developer API or retrofit promise.
- Yuan manual: https://www.byd.com/content/dam/byd-site/br/manuais-auto-byd/updates-05-05-2025/YUAN_MP_25045_Site.pdf#page=106 — OEM remote telemetry exists subject to configuration and country.
- BYD Connect independent service https://bydconnect.com/compatibility claims international BYD app account support and verified Atto 3, Dolphin, Dolphin Surf models. No verified OEM authorization, integration API for Fleet, exact Brazil model coverage, or immobilization capability established. Do not collect OEM account passwords or replicate private authentication.
- Mobway https://docs.mobway.cloud/compatible — published Brazil model list does not list BYD and explicitly does not guarantee integration. No confirmed BYD support.
- BYD Fleet https://play.google.com/store/apps/details?hl=pt_BR&id=br.com.ituranmob.mobfleet.byd — reservations/checklists, not evidence of telemetry API.
- BYD EU Data Act notice https://www.byd.com/eu/data-act-notice — EU data access context, not proof of Brazil access.

## Field evidence
Yuan 2023 Android API29, default SIM ready, slot0 ready, slot1 absent, cellular transport but no validated Internet. Operator corrected that website loaded only over Wi-Fi, with multimedia quota exhausted. OEM app reportedly still works. No proof of Fleet access to OEM data path.

## Go/no-go for integration
Require provider documentation explicitly authorizing commercial third-party access, supported Brazilian model/year, consent/revocation, pricing, timestamps and refresh limitations. Read-only pilot first: compare fresh OEM observations with official app while multimedia Wi-Fi off and quota exhausted; then parked/off test, without changing SIM or vehicle configuration. Separate last OEM vehicle observation from last provider response and Fleet heartbeat; no cached values treated as live. No passwords in chat/repo, no private endpoints, no reserved APN changes. Any immobilization requires separately documented OEM-approved stationary drive-inhibit and safety/recovery validation; remote door lock is not immobilization.

## Current decision
No confirmed provider/API satisfying all requirements. No additional APK, deployment, account creation, purchase, or production changes. Local recording and SIM state remain possible without Internet; remote alert on loss of Fleet contact requires a server-side heartbeat and prior enrollment, and cannot identify cause or guarantee delivery of a final SIM event. No remote communication can be guaranteed when all vehicle network paths are lost.
