# Talent Radar: the everyday commands. `make` alone lists them.
#
# The recipes are plain commands that run the same under sh (Linux, macOS,
# Git Bash) and cmd (make on Windows without sh). On Windows, install make
# with: winget install ezwinports.make

.DEFAULT_GOAL := help

.PHONY: help up down ps logs build install dev-backend dev-frontend test seed format

# $(info) is printed by make itself: the same output under sh and cmd. It strips
# leading spaces, hence $(indent).
empty :=
indent := $(empty)  $(empty)

help:
	$(info Talent Radar - make targets)
	$(info )
	$(info With Docker (the whole application, on http://localhost:8090):)
	$(info $(indent)make up              build the images if needed, then start everything)
	$(info $(indent)make down            stop everything (the data stays))
	$(info $(indent)make ps              the state of the services)
	$(info $(indent)make logs            follow the logs (one service: make logs s=backend))
	$(info $(indent)make build           build the images of the services)
	$(info )
	$(info By hand (development, see the README):)
	$(info $(indent)make install         install the backend and frontend dependencies)
	$(info $(indent)make dev-backend     the API on http://localhost:8100, reloaded on change)
	$(info $(indent)make dev-frontend    the interface on http://localhost:5273)
	$(info $(indent)make test            the backend tests)
	$(info $(indent)make seed            empty the database of backend/, then load the demo data)
	$(info $(indent)make format          format the backend and the frontend)
	@cd .

# --- Docker ---------------------------------------------------------------------

up:
	docker compose up -d --build

down:
	docker compose down

ps:
	docker compose ps

logs:
	docker compose logs -f $(s)

build:
	docker compose build

# --- By hand (development) --------------------------------------------------------

install:
	cd backend && uv sync
	cd frontend && npm install

dev-backend:
	cd backend && uv run uvicorn app.main:app --reload --port 8100

dev-frontend:
	cd frontend && npm run dev -- --port 5273

test:
	cd backend && uv run pytest

# The database of a run by hand (backend/talent_radar.db, or the one of backend/.env).
# With Docker, the demo is reset from the menu of the application.
seed:
	cd backend && uv run python -m app.cli seed --reset

format:
	cd backend && uv run ruff format .
	cd frontend && npm run format
