# Flourish

Flourish is a planned API-first chronic condition tracking platform, starting with migraines. The goal is to combine low-friction check-ins, free-text notes, and multi-window pattern analysis to spot compounding flare-up triggers early and suggest practical prevention tactics.

## Local Database

PostgreSQL runs locally through Docker Compose.

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL:

   ```bash
   docker compose up -d
   ```

3. Check that the container is healthy:

   ```bash
   docker compose ps
   ```

4. Stop PostgreSQL when finished (data is kept in the `postgres_data` volume):

   ```bash
   docker compose down
   ```
