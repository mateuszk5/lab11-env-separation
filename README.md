# Lab 11 – Wydzielanie środowiska produkcyjnego od testowego

Projekt demonstruje separację środowisk **testowego** i **produkcyjnego**:
- Osobne pliki konfiguracyjne (`config/test.json`, `config/production.json`, `config/test.env`, `config/production.env`).
- Mechanizm ładowania konfiguracji zależnej od `APP_ENV` z nadpisaniem przez zmienne środowiskowe (`app/src/configLoader.js`).
- Dwa odizolowane stosy Docker Compose (`deploy/docker-compose.test.yml` na porcie `5001` i `deploy/docker-compose.prod.yml` na porcie `5002`) z osobnymi bazami PostgreSQL (`db_test` vs `db_prod`), osobnymi wolumenami, sieciami oraz osobnymi endpointami usług zewnętrznych (`external-payment-test` vs `external-payment-prod`).
- Pipeline CI/CD w GitHub Actions (`.github/workflows/ci-cd.yml`) wdrażający najpierw na `test`, a warunkowo na `production` po ręcznym zatwierdzeniu.
