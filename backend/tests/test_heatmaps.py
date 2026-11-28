"""The heat maps: where a player was on the field (engine/heatmaps.py), on the
demo data (tests/conftest.py)."""

from fastapi.testclient import TestClient

from app.core.sports import SPORTS
from app.engine import heatmaps

RAYAN = 1
COLS, ROWS = 20, 12


def _mean(grid: list[list[float]]) -> tuple[float, float]:
    """The centre of mass of a grid, in percent of the length (x) and of the
    width (y)."""
    total = sum(sum(row) for row in grid)
    x = sum(cell * (c + 0.5) * 100 / COLS for row in grid for c, cell in enumerate(row))
    y = sum(cell * (r + 0.5) * 100 / ROWS for r, row in enumerate(grid) for cell in row)
    return x / total, y / total


def _share_before(grid: list[list[float]], x: float) -> float:
    """The share of the mass of a grid in the columns before `x` percent."""
    columns = round(x / 100 * COLS)
    total = sum(sum(row) for row in grid)
    return sum(sum(row[:columns]) for row in grid) / total


def _assert_grid(grid: list[list[float]]) -> None:
    assert len(grid) == ROWS
    assert all(len(row) == COLS for row in grid)
    assert all(0 <= cell <= 1 for row in grid for cell in row)
    assert max(max(row) for row in grid) == 1


def _season(client: TestClient, position: str) -> list[list[float]]:
    players = client.get("/api/players", params={"sport": "football", "position": position}).json()
    assert players
    heat = client.get(f"/api/players/{players[0]['id']}").json()["heatmaps"]
    assert (heat["cols"], heat["rows"]) == (COLS, ROWS)
    _assert_grid(heat["season"])
    return heat["season"]


def test_a_profile_has_its_season_and_its_matches(client: TestClient) -> None:
    heat = client.get(f"/api/players/{RAYAN}").json()["heatmaps"]
    assert (heat["cols"], heat["rows"]) == (COLS, ROWS)
    _assert_grid(heat["season"])
    assert len(heat["matches"]) == 5
    dates = [m["date"] for m in heat["matches"]]
    assert dates == sorted(dates, reverse=True)
    for match in heat["matches"]:
        assert {"match_id", "date", "opponent", "grid"} <= set(match)
        _assert_grid(match["grid"])
    # Two matches are not the same map.
    assert heat["matches"][0]["grid"] != heat["matches"][1]["grid"]
    # A striker plays in the other half.
    x, _ = _mean(heat["season"])
    assert x > 60


def test_a_full_back_plays_on_his_side(client: TestClient) -> None:
    _, left = _mean(_season(client, "FB:left"))
    _, right = _mean(_season(client, "FB:right"))
    assert left < 40
    assert right > 60


def test_a_goalkeeper_stays_in_his_third(client: TestClient) -> None:
    assert _share_before(_season(client, "GK"), 100 / 3) > 0.8


def test_the_roles_of_every_sport() -> None:
    """Drawn straight from the engine: a pivot on the 6 m line, a rugby wing
    on his touchline, a point guard in both halves."""

    def grid(sport: str, position: str, variant: str | None) -> list[list[int]]:
        return heatmaps.draw(SPORTS[sport], position, variant, 3, 40, SPORTS[sport].minutes, [])

    pivot = grid("handball", "P", None)
    assert sum(sum(row) for row in pivot) == heatmaps.SAMPLES
    x, y = _mean(pivot)
    assert 35 <= y <= 65
    # Most of his attack within a few metres of the 6 m line (80 %): 70 to 85 %,
    # hardly inside the goal area.
    attack = sum(sum(row[COLS // 2 :]) for row in pivot)
    near_line = sum(sum(row[14:17]) for row in pivot)
    assert near_line / attack > 0.75

    _, wing_left = _mean(grid("rugby", "WG", "left"))
    _, wing_right = _mean(grid("rugby", "WG", "right"))
    assert wing_left < 25 and wing_right > 75

    guard = grid("basketball", "PG", None)
    assert 0.3 < _share_before(guard, 50) < 0.7

    # Fewer minutes, fewer samples.
    half = heatmaps.draw(SPORTS["football"], "ST", None, 3, 40, 45, [])
    assert sum(sum(row) for row in half) == heatmaps.SAMPLES // 2


def test_a_match_detail_has_a_map_per_player(client: TestClient) -> None:
    detail = client.get("/api/matches/1").json()
    assert detail["players"]
    for row in detail["players"]:
        _assert_grid(row["heatmap"])


def test_a_locked_profile_keeps_the_season_only(client: TestClient, free_plan: None) -> None:
    own = client.get(f"/api/players/{RAYAN}").json()["heatmaps"]
    locked = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert locked["locked"] is True
    assert locked["heatmaps"]["season"] == own["season"]
    assert locked["heatmaps"]["matches"] == []
    assert "opponent" not in str(locked["heatmaps"])


def test_the_maps_leave_the_ratings_as_they_were(client: TestClient) -> None:
    """The heat maps have a draw of their own: after a fresh seed, the story
    of the demo striker is the one it always was."""
    assert client.post("/api/demo/reset").json() == {"status": "ok"}
    profile = client.get(f"/api/players/{RAYAN}").json()
    assert profile["player"]["card"]["overall"] == 74
    assert [point["overall"] for point in profile["history"]] == [63.6, 67.0, 69.6, 71.1, 74.2]
