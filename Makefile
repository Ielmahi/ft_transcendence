all: up

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

ps:
	docker compose ps

clean:
	docker compose down -v --rmi local --remove-orphans

re: clean up

# Demo data (safe to run twice). Goes through Vault for DATABASE_URL.
seed:
	docker compose exec backend node /repo/backend/scripts/with-vault.mjs \
		npx prisma db seed --schema prisma/schema.prisma

# One backup now (the backup service also runs one every day).
backup:
	docker compose exec backup sh /scripts/backup.sh

backups:
	docker compose exec backup ls -lh /backups

# make restore FILE=db-2026-11-01T120000Z.dump   (or FILE=latest)
restore:
	docker compose exec backup sh /scripts/restore.sh $(or $(FILE),latest)

# Should print 403: the WAF blocks a basic SQL injection.
waf-test:
	@curl -sk -o /dev/null -w "SQLi -> %{http_code}\n" "https://localhost/api/v1/ping?id=1'%20OR%20'1'='1"
	@curl -sk -o /dev/null -w "XSS  -> %{http_code}\n" "https://localhost/?q=<script>alert(1)</script>"
	@curl -sk -o /dev/null -w "OK   -> %{http_code}\n" "https://localhost/api/v1/ping"

# Browse the database in the browser (http://localhost:5555). Studio runs on
# this machine, not in Docker, so the "postgres" host from .env (the
# container's name, only known inside Docker) becomes localhost here.
studio:
	DATABASE_URL="$$(grep '^DATABASE_URL=' .env | cut -d= -f2- | sed 's/@postgres:/@localhost:/')" npx prisma studio --schema backend/prisma/schema.prisma

# Open the database inside its container (only Docker needed): lists the
# tables, then leaves you at the psql prompt. Try:
#   select * from users;      \d users   (a table's columns)      \q   (quit)
psql:
	docker compose exec postgres sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB" -c "\\dt" && psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'


.PHONY: all up down logs ps clean re seed backup backups restore waf-test studio psql
