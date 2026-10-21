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

.PHONY: all up down logs ps clean re studio psql
