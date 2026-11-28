<p align="center"><img src="frontend/public/brand/logo-green.png" alt="Talent Radar" width="220"></p>

# Talent Radar

## Launch video

[![Watch the Talent Radar launch video (60 s)](launch-video/poster.jpg)](https://github.com/Plouplou37/Talent_Radar/releases/tag/launch-v1)

**[Watch the launch video (60 s)](https://github.com/Plouplou37/Talent_Radar/releases/tag/launch-v1)**: download
[16:9](https://github.com/Plouplou37/Talent_Radar/releases/download/launch-v1/talent-radar-launch-motion-16x9.mp4)
or [9:16](https://github.com/Plouplou37/Talent_Radar/releases/download/launch-v1/talent-radar-launch-motion-9x16.mp4).
Music: "Raving Energy" by Kevin MacLeod (incompetech.com), CC BY 4.0.


Amateur clubs and players send the footage of their matches. An analysis turns
each match into events and statistics, and each player gets a card that moves
with every match played. Recruiters browse those cards to find the talent
nobody is watching.

This repository is a hackathon proof of concept: the whole path works, from the
video sent to the contact request accepted, with one part simulated (below).

Hackathon partners: **OpenAI**, and **Mollie** for the payments (Scout Pro).
Their names appear on the home page and at the foot of every page
(`frontend/src/shared/config/partners.js`; official logo files go in
`frontend/public/partners/`).

## What is real and what is simulated

**Real**: everything around the reading of the footage.

- The upload and storage of the footage, played back in the match page.
- The analysis pipeline and its seven stages (`backend/app/engine/pipeline.py`).
- The rating rules that turn a match into a card (`backend/app/engine/ratings.py`):
  a card moves a quarter of the way towards what each match shows.
- The adjustment to the level of the league: a great match in a weak league
  counts less.
- The cards, their history, the statistics of a season, the highlights.
- Anonymity and consent: a recruiter reads cards without a name or a club, and
  a player who hides the profile is not shown to recruiters at all.
- The shortlist, the contact requests (asked by the recruiter, accepted or
  declined by the player), the checkout of the paid package.

**Simulated**: the engine that reads the footage.

- `backend/app/engine/simulated.py` draws the events and the statistics of a
  match instead of reading them from the video. The same match always gives the
  same output; nothing in it comes from the file.
- The interface says so wherever a result is shown, with the "Simulated engine"
  badge.
- The swap point is one function, `get_engine` in `backend/app/engine/base.py`:
  an engine that reads the footage implements the same `analyse` and nothing
  else changes.

## Run

### With Docker

```bash
docker compose up -d --build     # or: make up
```

Then open <http://localhost:8090>. No `.env` file is needed. The first start
creates the database and loads the demo data (8 clubs, 4 sports, about 120
players, 40 analysed matches).

`make down` stops everything, the data stays. `make logs s=backend` follows
one service.

### By hand (development)

Needs [uv](https://docs.astral.sh/uv/) and Node 24.

```bash
make install        # backend: uv sync, frontend: npm install
make dev-backend    # the API on http://localhost:8100, reloaded on change
make dev-frontend   # the interface on http://localhost:5273
```

By hand the backend writes to a SQLite file (`backend/talent_radar.db`), created and
filled at the first start. `make seed` empties it and loads the demo data
again. `make test` runs the backend tests. `make` alone lists every command.

The settings are described in [`.env.template`](.env.template).

## The three roles

There is no sign-in. The switch at the top of the application changes who is
looking:

- **Recruiter**: Jordan Hale, of a made-up university. Discover, shortlist,
  contact requests, the Scout Pro package.
- **Club**: the first club of the demo data. Its squad, its matches, the upload.
- **Player**: Rayan Morel, striker of that club. His card, his history, the
  requests he receives, who sees his profile.

## The 3-minute demo

1. **Recruiter**: open Discover. The cards are anonymous: ratings and
   statistics, no name, no club. Filter by sport, position, age.
2. Switch to **Club**: upload a match, with a video. Watch the seven stages of
   the analysis, then the cards update. Rayan Morel goes up.
3. Open his profile: the curve of his card match after match, the radar, the
   highlights that jump to the moment in the footage.
4. Back to **Recruiter**: the profile is locked. Unlock Scout Pro, pay on the
   checkout, come back: the names are revealed. Request contact.
5. Switch to **Player**: the request is there. Accept it: the recruiter now has
   the contact details.
6. Reset the demo from the menu, and it is ready for the next run.

## The business model

- Athletes and amateur clubs never pay: they bring the footage, which is the
  asset.
- A recruiter (professional club, academy, agency, university) browses
  anonymous profiles for free: cards, ratings, statistics.
- **Scout Pro**, EUR 99 a month, paid through Mollie: reveals who is behind
  each card and opens contact requests.
- The player decides: a request is accepted or declined, and nothing is shared
  before.
- Later, where sports regulation allows it: a success fee when a contract is
  signed.

## Architecture

Same conventions as Easy Diligence, the project this one borrows its structure
from.

```
browser ──► proxy ──/api──► backend ──► db
              └──── / ────► frontend
```

```
backend/app/            FastAPI, SQLModel, managed with uv
  api/routes/           one router per resource; a route reads the request,
                        calls a service and answers
  core/                 settings, database, errors, the sports (sports.py)
  engine/               base.py (what an engine is), simulated.py (today's),
                        pipeline.py (the stages), ratings.py (the card rules)
  services/             business logic and database access
  models/               one file per group of tables
  demo/                 the demo data set
frontend/src/           React 18, Vite, Tailwind 4, in Feature-Sliced Design
  app/                  router, providers, theme
  pages/                one folder per screen
  widgets/              the application bar, the analysis view
  features/             upload, upgrade, contact request, role switch
  entities/             player (the card), match, club, recruiter, viewer, meta
  shared/               api client, UI kit, helpers
proxy/                  nginx, the only published port
docker-compose.yml      db (PostgreSQL 17), backend, frontend, proxy
```

- A sport is one entry in `backend/app/core/sports.py` (attributes, positions,
  statistics, events) and its generator in the simulated engine. Football,
  basketball, handball and rugby are there.
- The schema is created at startup from the models. A product would hand it to
  migrations, as Easy Diligence does with Alembic.
- Nothing is deployed by this repository. The four images run on any container
  host, the way Easy Diligence's `infra/` runs the same layout on Azure
  Container Apps and on AWS Fargate.

## Payments with Mollie

Without a key, Scout Pro is "paid" on a demo checkout page of the application,
which says so and takes no money.

To go through Mollie's own checkout:

1. Create an account on <https://www.mollie.com>.
2. In the dashboard, copy the **test** API key (`test_...`). A test key takes
   no money either.
3. Set `MOLLIE_API_KEY` in `.env` (Docker) or `backend/.env` (by hand), and
   restart the backend.

The code is in `backend/app/services/payments.py`. The package is granted when
Mollie says "paid", never because the browser came back. The state is asked to
Mollie when the payer returns: there is no webhook yet, since Mollie cannot
call an address on localhost.

## Limits

- No sign-in: the role switch stands for three accounts, and there is a single
  demo recruiter.
- Anonymity is enforced by the API (a recruiter on the free plan never receives
  a name), but without authentication the role is the one the browser states.
- The engine is simulated: see above.
- One paid package, monthly in name only: the checkout takes a single payment.
