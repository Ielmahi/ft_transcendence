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

.PHONY: all up down logs ps clean re
