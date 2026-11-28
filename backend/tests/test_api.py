"""The API, end to end, on the demo data (tests/conftest.py).

The tests run in the order of the file and share one database: the upload
test comes first among those that write matches, and the reset comes last.
"""

import re
from datetime import date

from fastapi.testclient import TestClient
from sqlmodel import col, select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models import Player

# The player and the club of the demo: the first of the data set. They are
# also the personas of the `player` and `club` viewers (the default viewer).
RAYAN = 1
CLUB = 1
CODE = re.compile(r"^[A-Z]{2}-\d{4}$")


def _hidden_player() -> dict:
    """A player who does not show his profile to recruiters (club 2 has one),
    read in the database: no viewer of the demo reads club 2's whole squad."""
    with SessionLocal() as db:
        player_id = db.scalar(
            select(Player.id)
            .where(Player.club_id == 2, col(Player.visible) == False)  # noqa: E712
            .order_by(Player.id)
        )
    assert player_id is not None
    return {"id": player_id}


def _buy_scout_pro(client: TestClient) -> None:
    """The recruiter on Scout Pro, through the demo checkout (as `pro_plan`)."""
    client.post("/api/recruiter/plan/reset")
    order = client.post(
        "/api/recruiter/checkout", json={"plan": "scout_pro", "return_url": "http://localhost:5273"}
    ).json()["order"]
    assert client.post(f"/api/recruiter/checkout/{order}/pay").json()["plan"] == "pro"


def _named_iff_own_club(players: list[dict]) -> bool:
    """A club viewer reads its own club's players named, every other anonymous."""
    return all(p["anonymous"] is (p["club"]["id"] != CLUB) for p in players)


def test_health_and_meta(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "healthy"}

    meta = client.get("/api/meta").json()
    assert meta["app_name"] == "Talent Radar"
    assert meta["engine"] == {"name": "simulated-v0", "simulated": True}
    assert [sport["key"] for sport in meta["sports"]] == [
        "football",
        "basketball",
        "handball",
        "rugby",
    ]
    football = meta["sports"][0]
    assert len(football["attributes"]) == 6
    assert {"key", "label", "abbr"} <= set(football["attributes"][0])
    assert football["positions"] and football["stats"] and football["events"]
    assert meta["personas"]["club_id"] == CLUB
    assert meta["personas"]["player_id"] == RAYAN
    assert meta["personas"]["recruiter"]["name"]
    assert meta["plans"][0]["key"] == "scout_pro"
    assert meta["plans"][0]["amount"] == "99.00"
    assert meta["payments"] == {"provider": "demo"}
    assert meta["regions"] == sorted(meta["regions"])
    assert len(meta["regions"]) == 8


def test_overview(client: TestClient, free_plan: None) -> None:
    overview = client.get("/api/overview").json()
    assert overview["counts"]["clubs"] == 8
    assert overview["counts"]["matches"] == 40
    assert overview["counts"]["sports"] == 4
    assert overview["counts"]["players"] > 100
    assert overview["counts"]["events"] > 1000
    assert len(overview["top"]) == 8
    assert len(overview["rising"]) == 4
    assert len(overview["recent_matches"]) == 5
    assert all(match["status"] == "analysed" for match in overview["recent_matches"])
    assert all(match["events"] > 0 for match in overview["recent_matches"])
    # The club viewer (the default): its own matches, its own players named.
    assert all(match["club"]["id"] == CLUB for match in overview["recent_matches"])
    assert _named_iff_own_club(overview["top"] + overview["rising"])

    as_recruiter = client.get("/api/overview", params={"viewer": "recruiter"}).json()
    assert all(player["anonymous"] for player in as_recruiter["top"] + as_recruiter["rising"])
    assert as_recruiter["recent_matches"] == []
    assert as_recruiter["counts"] == overview["counts"]


def test_demo_ratings_tell_the_story(client: TestClient) -> None:
    """The striker of the demo climbs match after match, and the cards spread
    from the low 50s to the low 80s."""
    profile = client.get(f"/api/players/{RAYAN}").json()
    assert profile["player"]["full_name"] == "Rayan Morel"
    assert profile["player"]["position"] == "ST"
    history = [point["overall"] for point in profile["history"]]
    assert len(history) == 5
    assert all(later > earlier for earlier, later in zip(history, history[1:], strict=False))
    assert 62 <= history[0] <= 66
    assert 73 <= history[-1] <= 76

    overalls = [p["card"]["overall"] for p in client.get("/api/players?limit=300").json()]
    assert 48 <= min(overalls) <= 55
    assert 79 <= max(overalls) <= 85


def test_players_named_and_anonymous(client: TestClient, free_plan: None) -> None:
    anonymous = client.get("/api/players", params={"limit": 300, "viewer": "recruiter"}).json()
    as_club = client.get("/api/players", params={"limit": 300}).json()
    _buy_scout_pro(client)
    named = client.get("/api/players", params={"limit": 300, "viewer": "recruiter"}).json()
    client.post("/api/recruiter/plan/reset")
    # The same cards, in the same order, whoever reads them.
    assert [p["id"] for p in named] == [p["id"] for p in anonymous]
    assert [p["id"] for p in as_club] == [p["id"] for p in named]
    assert not any(p["anonymous"] for p in named)
    assert all(p["anonymous"] for p in anonymous)
    assert _named_iff_own_club(as_club)
    assert [p["code"] for p in named] == [p["code"] for p in anonymous]
    assert len({p["code"] for p in named}) == len(named)

    first = named[0]
    assert CODE.match(first["code"])
    assert first["anonymous"] is False
    assert first["first_name"] and first["last_name"]
    assert first["full_name"] == f"{first['first_name']} {first['last_name']}"
    assert first["club"]["id"] and first["club"]["city"]
    assert isinstance(first["jersey_number"], int)
    assert first["card"]["overall"] >= named[-1]["card"]["overall"]

    masked = anonymous[0]
    assert masked["anonymous"] is True
    assert masked["first_name"] == "" and masked["last_name"] == ""
    assert masked["full_name"] == f"Prospect {masked['code']}"
    assert masked["jersey_number"] is None
    assert masked["club"]["id"] is None
    assert masked["club"]["name"] == "Verified club"
    assert masked["club"]["short_name"] == ""
    assert masked["club"]["city"] is None
    assert masked["club"]["color"] == "#5B6676"
    assert masked["club"]["region"] == first["club"]["region"]
    assert masked["club"]["level"] == first["club"]["level"]
    # What a card is worth stays readable.
    assert masked["card"] == first["card"]
    assert masked["age"] == first["age"] and masked["position"] == first["position"]

    # A search by name finds the player, but never behind an anonymous card:
    # his own club finds him, a free recruiter does not.
    found = client.get("/api/players", params={"q": "rayan"}).json()
    assert [p["full_name"] for p in found] == ["Rayan Morel"]
    assert client.get("/api/players", params={"q": "rayan", "viewer": "recruiter"}).json() == []
    assert (
        client.get("/api/players", params={"q": "Rive Dorée", "viewer": "recruiter"}).json() == []
    )


def test_player_filters(client: TestClient) -> None:
    football = client.get("/api/players", params={"sport": "football", "limit": 300}).json()
    assert football and all(p["sport"] == "football" for p in football)
    strikers = client.get("/api/players", params={"sport": "football", "position": "ST"}).json()
    assert strikers and all(p["position"] == "ST" for p in strikers)
    good = client.get("/api/players", params={"min_overall": 72}).json()
    assert good and all(p["card"]["overall"] >= 72 for p in good)
    young = client.get("/api/players", params={"max_age": 17, "limit": 300}).json()
    assert young and all(p["age"] <= 17 for p in young)
    region = client.get("/api/players", params={"region": "Bretagne"}).json()
    assert region and all(p["club"]["region"] == "Bretagne" for p in region)
    potential = client.get("/api/players", params={"sort": "potential", "limit": 20}).json()
    assert [p["card"]["potential"] for p in potential] == sorted(
        (p["card"]["potential"] for p in potential), reverse=True
    )
    assert len(client.get("/api/players", params={"limit": 3}).json()) == 3
    # Filters the interface leaves blank are no filters.
    blank = client.get("/api/players?sport=&position=&min_overall=&max_age=&club_id=&q=&limit=")
    assert blank.status_code == 200 and len(blank.json()) > 100


def test_hidden_profiles_are_not_for_recruiters(client: TestClient, free_plan: None) -> None:
    hidden = _hidden_player()
    listed = client.get("/api/players", params={"limit": 300}).json()
    assert hidden["id"] not in [p["id"] for p in listed]
    # Club 2's hidden player is for club 2 only: not for another club (the
    # club viewer is club 1), even asking for club 2's players.
    other_club = client.get("/api/players", params={"club_id": 2, "limit": 300}).json()
    assert other_club and hidden["id"] not in [p["id"] for p in other_club]
    assert client.get(f"/api/players/{hidden['id']}").status_code == 404
    as_recruiter = client.get(
        "/api/players", params={"club_id": 2, "limit": 300, "viewer": "recruiter"}
    ).json()
    assert hidden["id"] not in [p["id"] for p in as_recruiter]

    denied = client.get(f"/api/players/{hidden['id']}", params={"viewer": "recruiter"})
    assert denied.status_code == 404
    assert client.put(f"/api/recruiter/shortlist/{hidden['id']}").status_code == 404
    assert client.get("/api/players/99999").status_code == 404

    # Scout Pro names the players; it does not show a profile its player hides.
    _buy_scout_pro(client)
    try:
        pro = client.get(
            "/api/players", params={"club_id": 2, "limit": 300, "viewer": "recruiter"}
        ).json()
        assert pro and hidden["id"] not in [p["id"] for p in pro]
        denied = client.get(f"/api/players/{hidden['id']}", params={"viewer": "recruiter"})
        assert denied.status_code == 404
    finally:
        client.post("/api/recruiter/plan/reset")


def test_visibility_is_the_players_choice(client: TestClient) -> None:
    player_id = 5
    off = client.patch(f"/api/players/{player_id}/visibility", json={"visible": False})
    assert off.status_code == 200 and off.json()["visible"] is False
    listed = client.get("/api/players", params={"limit": 300, "viewer": "recruiter"}).json()
    assert player_id not in [p["id"] for p in listed]
    on = client.patch(f"/api/players/{player_id}/visibility", json={"visible": True})
    assert on.json()["visible"] is True


def test_profile_locked_then_unlocked_by_the_package(client: TestClient, free_plan: None) -> None:
    # His own club (the default viewer) reads him in full.
    own = client.get(f"/api/players/{RAYAN}").json()
    assert own["locked"] is False and own["lock"] is None
    assert "contact" not in own
    assert own["matches"] and own["highlights"]
    assert own["rank"]["position"] >= 1
    assert own["season"]["matches"] == 5
    assert own["season"]["totals"]["goals"] >= 1

    locked = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert locked["locked"] is True and locked["lock"] == "scout_pro"
    assert locked["player"]["anonymous"] is True
    assert locked["player"]["full_name"].startswith("Prospect ")
    assert locked["highlights"] == []
    assert locked["contact"] is None
    # No match log behind a lock: the opponents would name the club.
    assert locked["matches"] == []
    assert {h["opponent"] for h in locked["history"]} == {"Opponent hidden"}
    # The figures are there: this is what makes a recruiter want the name.
    assert [h["overall"] for h in locked["history"]] == [h["overall"] for h in own["history"]]
    assert locked["season"] == own["season"]

    # The demo checkout: create, come back, pay, check.
    bad = client.post("/api/recruiter/checkout", json={"plan": "scout_pro", "return_url": "x"})
    assert bad.status_code == 400
    unknown = client.post(
        "/api/recruiter/checkout", json={"plan": "nope", "return_url": "http://localhost:5273"}
    )
    assert unknown.status_code == 400
    assert client.get("/api/recruiter/checkout/nope").status_code == 404

    checkout = client.post(
        "/api/recruiter/checkout", json={"plan": "scout_pro", "return_url": "http://localhost:5273"}
    ).json()
    assert checkout["provider"] == "demo"
    assert checkout["checkout_url"] == f"/checkout/demo?order={checkout['order']}"
    pending = client.get(f"/api/recruiter/checkout/{checkout['order']}").json()
    assert pending["status"] == "open" and pending["plan"] == "free"
    assert client.get("/api/recruiter").json()["plan"] == "free"

    paid = client.post(f"/api/recruiter/checkout/{checkout['order']}/pay").json()
    assert paid["status"] == "paid" and paid["plan"] == "pro"
    assert paid["package"] == {"name": "Scout Pro", "amount": "99.00", "currency": "EUR"}
    assert client.get(f"/api/recruiter/checkout/{checkout['order']}").json()["plan"] == "pro"
    assert client.get("/api/recruiter").json()["plan"] == "pro"

    unlocked = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert unlocked["locked"] is False and unlocked["lock"] is None
    assert unlocked["player"]["anonymous"] is False
    assert unlocked["player"]["full_name"] == "Rayan Morel"
    assert unlocked["player"]["club"]["name"] == "FC Rive Dorée"
    assert unlocked["highlights"]
    assert unlocked["matches"]
    assert "Opponent hidden" not in {m["opponent"] for m in unlocked["matches"]}
    assert "Opponent hidden" not in {h["opponent"] for h in unlocked["history"]}
    assert unlocked["contact"] is None
    listed = client.get("/api/players", params={"viewer": "recruiter", "limit": 5}).json()
    assert not any(p["anonymous"] for p in listed)

    assert client.post("/api/recruiter/plan/reset").json()["plan"] == "free"
    again = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert again["locked"] is True


def test_shortlist(client: TestClient, free_plan: None) -> None:
    account = client.get("/api/recruiter").json()
    assert account["plan"] == "free"
    # The demo shortlists two players, Rayan among them.
    seeded = account["shortlist"]
    assert len(seeded) == 2 and RAYAN in seeded
    # Twice is once: Rayan is already there.
    assert client.put(f"/api/recruiter/shortlist/{RAYAN}").json()["shortlist"] == seeded

    newcomer = next(
        p["id"]
        for p in client.get("/api/players", params={"viewer": "recruiter"}).json()
        if p["id"] not in seeded
    )
    added = client.put(f"/api/recruiter/shortlist/{newcomer}").json()
    assert newcomer in added["shortlist"] and len(added["shortlist"]) == 3
    assert (
        client.put(f"/api/recruiter/shortlist/{newcomer}").json()["shortlist"]
        == (added["shortlist"])
    )
    cards = client.get("/api/recruiter/shortlist").json()
    assert len(cards) == 3
    # The last one added comes first.
    assert cards[0]["id"] == newcomer
    assert all(card["anonymous"] for card in cards)

    removed = client.delete(f"/api/recruiter/shortlist/{newcomer}").json()
    assert newcomer not in removed["shortlist"]
    assert sorted(removed["shortlist"]) == sorted(seeded)
    assert client.put("/api/recruiter/shortlist/99999").status_code == 404


def test_shortlist_is_named_with_the_package(client: TestClient, pro_plan: None) -> None:
    cards = client.get("/api/recruiter/shortlist").json()
    assert cards and not any(card["anonymous"] for card in cards)
    client.post("/api/recruiter/plan/reset")


def test_contact_needs_the_package(client: TestClient, free_plan: None) -> None:
    refused = client.post("/api/recruiter/contacts", json={"player_id": RAYAN, "message": "Hello"})
    assert refused.status_code == 402
    assert refused.json()["detail"] == "Contacting a player is part of Scout Pro"
    assert client.get("/api/recruiter/contacts").json() == []
    assert client.get(f"/api/players/{RAYAN}/contacts").json() == []


def test_contact_request_accepted_by_the_player(client: TestClient, pro_plan: None) -> None:
    message = "We would like to invite you to a trial."
    created = client.post(
        "/api/recruiter/contacts", json={"player_id": RAYAN, "message": message}
    ).json()
    assert created["status"] == "pending"
    assert created["message"] == message
    assert created["responded_at"] is None
    assert created["player"]["full_name"] == "Rayan Morel"
    assert created["contact"] is None
    # One request per player.
    same = client.post("/api/recruiter/contacts", json={"player_id": RAYAN, "message": "Again"})
    assert same.json()["id"] == created["id"] and same.json()["message"] == message

    profile = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert profile["contact"] == {"id": created["id"], "status": "pending"}

    inbox = client.get(f"/api/players/{RAYAN}/contacts").json()
    assert len(inbox) == 1
    assert inbox[0]["id"] == created["id"] and inbox[0]["status"] == "pending"
    assert inbox[0]["recruiter"] == {
        "name": "Jordan Hale",
        "organisation": "Lakeshore University Athletics",
    }

    answered = client.post(f"/api/contacts/{created['id']}/respond", json={"accept": True}).json()
    assert answered["status"] == "accepted" and answered["responded_at"]
    assert answered["recruiter"]["name"] == "Jordan Hale"
    # An answer is given once.
    again = client.post(f"/api/contacts/{created['id']}/respond", json={"accept": False}).json()
    assert again["status"] == "accepted"

    sent = client.get("/api/recruiter/contacts").json()
    assert len(sent) == 1
    assert sent[0]["status"] == "accepted"
    assert sent[0]["contact"] == {
        "club": "FC Rive Dorée",
        "email": "contact@fc-rive-doree.example",
    }
    profile = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert profile["contact"] == {"id": created["id"], "status": "accepted"}

    # A second player declines; an empty message gets a default one.
    other = client.post("/api/recruiter/contacts", json={"player_id": 2, "message": " "}).json()
    assert other["message"]
    declined = client.post(f"/api/contacts/{other['id']}/respond", json={"accept": False}).json()
    assert declined["status"] == "declined"
    sent = client.get("/api/recruiter/contacts").json()
    assert [item["status"] for item in sent] == ["declined", "accepted"]
    assert sent[0]["contact"] is None

    hidden = _hidden_player()
    refused = client.post("/api/recruiter/contacts", json={"player_id": hidden["id"]})
    assert refused.status_code == 404
    assert client.post("/api/contacts/99999/respond", json={"accept": True}).status_code == 404
    assert client.get("/api/players/99999/contacts").status_code == 404
    client.post("/api/recruiter/plan/reset")


def test_clubs(client: TestClient, pro_plan: None) -> None:
    # Every club, for a recruiter on Scout Pro.
    clubs = client.get("/api/clubs", params={"viewer": "recruiter"}).json()
    assert len(clubs) == 8
    assert clubs[0]["name"] == "FC Rive Dorée"
    assert clubs[0]["players"] == 18 and clubs[0]["matches"] == 5
    assert clubs[0]["average_overall"] and clubs[0]["sport_name"] == "Football"
    other = client.get("/api/clubs/2", params={"viewer": "recruiter"}).json()
    assert other["squad"] and all(not player["anonymous"] for player in other["squad"])

    # A club reads its own club only, with its whole squad named.
    assert client.get("/api/clubs").json() == [clubs[0]]
    club = client.get(f"/api/clubs/{CLUB}").json()
    assert club["club"]["name"] == "FC Rive Dorée"
    assert len(club["squad"]) == 18
    assert len(club["matches"]) == 5
    assert all(not player["anonymous"] for player in club["squad"])
    assert client.get("/api/clubs/2").status_code == 404
    assert client.get("/api/clubs/999").status_code == 404
    assert client.get("/api/clubs/999", params={"viewer": "recruiter"}).status_code == 404
    client.post("/api/recruiter/plan/reset")


def test_upload_and_analyse_a_match(client: TestClient) -> None:
    before = client.get(f"/api/players/{RAYAN}").json()
    footage = b"\x00\x00\x00\x18ftypmp42" + bytes(range(256)) * 8

    created = client.post(
        "/api/matches",
        data={
            "club_id": str(CLUB),
            "opponent": "  FC Test-Rivage ",
            "match_date": date.today().isoformat(),
            "competition": "League - Matchday 6",
            "home": "true",
            "uploaded_by": "club",
        },
        files={"video": ("Match du dimanche.MP4", footage, "video/mp4")},
    )
    assert created.status_code == 201, created.text
    match = created.json()
    assert match["status"] == "uploaded"
    assert match["opponent"] == "FC Test-Rivage"
    assert match["has_video"] is True
    assert match["video_name"] == "Match du dimanche.MP4"
    assert match["video_size"] == len(footage)
    assert match["club"]["id"] == CLUB and match["sport"] == "football"
    match_id = match["id"]

    listed = client.get("/api/matches", params={"club_id": CLUB}).json()
    assert listed[0]["id"] == match_id and listed[0]["events"] == 0
    waiting = client.get(f"/api/matches/{match_id}").json()
    assert waiting["run"] is None and waiting["players"] == [] and waiting["events"] == []

    # The footage, whole and by ranges: the player jumps to an event.
    whole = client.get(f"/api/matches/{match_id}/video")
    assert whole.status_code == 200
    assert whole.content == footage
    assert whole.headers["content-type"] == "video/mp4"
    part = client.get(f"/api/matches/{match_id}/video", headers={"Range": "bytes=100-199"})
    assert part.status_code == 206
    assert part.content == footage[100:200]
    assert part.headers["content-range"] == f"bytes 100-199/{len(footage)}"

    started = client.post(f"/api/matches/{match_id}/analyse")
    assert started.status_code == 200, started.text
    assert started.json()["match"]["status"] == "processing"
    assert [stage["status"] for stage in started.json()["run"]["stages"]] == ["pending"] * 7
    # The test client runs the background task before it returns.
    detail = client.get(f"/api/matches/{match_id}").json()
    assert detail["match"]["status"] == "analysed"
    assert detail["match"]["score_for"] is not None
    run = detail["run"]
    assert run["status"] == "analysed" and run["progress"] == 100
    assert run["engine"] == "simulated-v0" and run["simulated"] is True
    assert [stage["key"] for stage in run["stages"]] == [
        "ingest",
        "detect",
        "track",
        "events",
        "stats",
        "calibrate",
        "cards",
    ]
    assert all(stage["status"] == "done" and stage["detail"] for stage in run["stages"])
    assert run["finished_at"]
    assert len(detail["events"]) > 20
    assert {"player_name", "minute", "t", "type", "label", "x", "y", "highlight"} <= set(
        detail["events"][0]
    )
    assert all(0 <= event["t"] <= 1 for event in detail["events"])
    assert len(detail["players"]) >= 11
    row = next(r for r in detail["players"] if r["player"]["id"] == RAYAN)
    assert row["overall_before"] == before["player"]["card"]["overall"]
    assert row["delta"] == row["overall_after"] - row["overall_before"]
    assert row["delta"] > 0
    assert row["raw_rating"] > row["rating"]
    assert set(row["scores"]) == set(before["player"]["card"]["attributes"])

    after = client.get(f"/api/players/{RAYAN}").json()
    assert after["player"]["card"]["matches"] == before["player"]["card"]["matches"] + 1
    assert after["player"]["card"]["overall"] > before["player"]["card"]["overall"]
    assert after["player"]["card"]["delta"] == row["delta"]
    assert len(after["history"]) == len(before["history"]) + 1
    assert after["matches"][0]["match_id"] == match_id
    assert any(h["match_id"] == match_id and h["has_video"] for h in after["highlights"])

    assert client.post(f"/api/matches/{match_id}/analyse").status_code == 409
    assert client.get("/api/overview").json()["counts"]["matches"] == 41


def test_match_without_footage_and_refusals(client: TestClient, monkeypatch) -> None:
    # The club viewer (club 1) uploads a match of its own and reads it back.
    form = {"club_id": str(CLUB), "opponent": "AS Test", "match_date": date.today().isoformat()}
    sample = client.post("/api/matches", data=form)
    assert sample.status_code == 201
    match = sample.json()
    assert match["has_video"] is False and match["sport"] == "football"
    assert match["competition"] == "League" and match["home"] is True
    assert client.get(f"/api/matches/{match['id']}/video").status_code == 404
    assert client.post(f"/api/matches/{match['id']}/analyse").status_code == 200
    detail = client.get(f"/api/matches/{match['id']}").json()
    assert detail["match"]["status"] == "analysed"
    assert detail["run"]["stages"][0]["detail"].startswith("sample footage")

    not_a_video = client.post("/api/matches", data=form, files={"video": ("notes.txt", b"hello")})
    assert not_a_video.status_code == 400
    empty = client.post("/api/matches", data=form, files={"video": ("empty.mp4", b"")})
    assert empty.status_code == 400
    future = client.post("/api/matches", data={**form, "match_date": "2999-01-01"})
    assert future.status_code == 400
    no_opponent = client.post("/api/matches", data={**form, "opponent": "   "})
    assert no_opponent.status_code == 400
    no_club = client.post("/api/matches", data={**form, "club_id": "999"})
    assert no_club.status_code == 404
    assert client.get("/api/matches/99999").status_code == 404
    assert client.post("/api/matches/99999/analyse").status_code == 404

    kept = sorted(path.name for path in settings.upload_path.iterdir())
    monkeypatch.setattr(settings, "max_upload_mb", 0)
    too_big = client.post("/api/matches", data=form, files={"video": ("big.mp4", b"0123456789")})
    assert too_big.status_code == 413
    # Nothing of a refused file stays in the upload folder.
    assert sorted(path.name for path in settings.upload_path.iterdir()) == kept


def test_demo_reset(client: TestClient) -> None:
    """Last: everything goes back to the demo data."""
    assert client.get("/api/overview").json()["counts"]["matches"] > 40
    assert client.post("/api/demo/reset").json() == {"status": "ok"}

    overview = client.get("/api/overview").json()
    assert overview["counts"]["matches"] == 40
    assert overview["counts"]["clubs"] == 8
    account = client.get("/api/recruiter").json()
    assert account["plan"] == "free" and len(account["shortlist"]) == 2
    assert client.get("/api/recruiter/contacts").json() == []
    assert not any(settings.upload_path.iterdir())
    profile = client.get(f"/api/players/{RAYAN}").json()
    assert profile["player"]["full_name"] == "Rayan Morel"
    assert len(profile["history"]) == 5


def test_match_and_club_pages_name_players(client: TestClient, free_plan: None) -> None:
    """A recruiter without the package reads the players anonymous: the pages
    that name them are closed, and the home page lists no match."""
    match_id = client.get("/api/matches").json()[0]["id"]
    for path in (f"/api/matches/{match_id}", "/api/matches", "/api/clubs/1"):
        response = client.get(path, params={"viewer": "recruiter"})
        assert response.status_code == 402, path
        assert "Scout Pro" in response.json()["detail"]
        assert client.get(path, params={"viewer": "club"}).status_code == 200
    overview = client.get("/api/overview", params={"viewer": "recruiter"}).json()
    assert overview["recent_matches"] == []


def test_match_pages_open_with_the_package(client: TestClient, pro_plan: None) -> None:
    match_id = client.get("/api/matches").json()[0]["id"]
    detail = client.get(f"/api/matches/{match_id}", params={"viewer": "recruiter"})
    assert detail.status_code == 200
    assert detail.json()["players"][0]["player"]["anonymous"] is False


def test_checkout_through_mollie(client: TestClient, free_plan: None, monkeypatch) -> None:
    """With a Mollie key, the payment is created at Mollie and paid on its
    checkout page; the package is granted once Mollie says "paid"."""
    import httpx
    from pydantic import SecretStr

    from app.core.config import settings

    monkeypatch.setattr(settings, "mollie_api_key", SecretStr("test_dummy_key"))
    calls: list[dict] = []
    state = {"status": "open"}

    def fake_request(method, url, json=None, headers=None, timeout=None):
        calls.append({"method": method, "url": url, "json": json, "headers": headers})
        body = {
            "id": "tr_TEST123",
            "status": state["status"],
            "_links": {
                "checkout": {"href": "https://www.mollie.com/checkout/test-mode?id=tr_TEST123"}
            },
        }
        return httpx.Response(
            201 if method == "POST" else 200, json=body, request=httpx.Request(method, url)
        )

    monkeypatch.setattr(httpx, "request", fake_request)

    created = client.post(
        "/api/recruiter/checkout",
        json={"plan": "scout_pro", "return_url": "http://localhost:5273"},
    ).json()
    assert created["provider"] == "mollie"
    assert created["checkout_url"].startswith("https://www.mollie.com/checkout/")
    sent = calls[0]
    assert sent["method"] == "POST" and sent["url"] == "https://api.mollie.com/v2/payments"
    assert sent["headers"]["Authorization"] == "Bearer test_dummy_key"
    assert sent["json"]["amount"] == {"currency": "EUR", "value": "99.00"}
    assert sent["json"]["redirectUrl"] == (
        f"http://localhost:5273/checkout/return?order={created['order']}"
    )

    # Back from Mollie before the payment is done: nothing granted yet.
    waiting = client.get(f"/api/recruiter/checkout/{created['order']}").json()
    assert waiting["status"] == "open" and waiting["plan"] == "free"
    # The demo "Pay" button does not apply to a Mollie order.
    assert client.post(f"/api/recruiter/checkout/{created['order']}/pay").status_code == 400

    state["status"] = "paid"
    paid = client.get(f"/api/recruiter/checkout/{created['order']}").json()
    assert paid["status"] == "paid" and paid["plan"] == "pro"
    assert calls[-1]["method"] == "GET" and calls[-1]["url"].endswith("/payments/tr_TEST123")


def test_filter_by_player_type_and_attribute(client: TestClient) -> None:
    """A recruiter looking for a defender: by kind of player, and by a minimum
    on one attribute of the card."""
    meta = client.get("/api/meta").json()
    football = next(s for s in meta["sports"] if s["key"] == "football")
    assert [p["key"] for p in football["profiles"]] == [
        "defensive", "attacking", "playmaker", "athlete", "all_rounder",
    ]  # fmt: skip

    everyone = client.get("/api/players", params={"sport": "football", "limit": 300}).json()
    assert all(p["card"]["profile"]["key"] for p in everyone)

    defenders = client.get(
        "/api/players", params={"sport": "football", "profile": "defensive", "limit": 300}
    ).json()
    assert defenders and all(p["card"]["profile"]["key"] == "defensive" for p in defenders)
    assert len(defenders) < len(everyone)
    # A goalkeeper or a centre-back reads defensive more often than a striker.
    assert {p["position"] for p in defenders} & {"CB", "GK"}

    strong = client.get(
        "/api/players", params={"sport": "football", "attrs": "defending:75", "limit": 300}
    ).json()
    assert strong and all(p["card"]["attributes"]["defending"] >= 75 for p in strong)
    both = client.get(
        "/api/players",
        params={"sport": "football", "attrs": "defending:75,speed:70", "limit": 300},
    ).json()
    assert all(p["card"]["attributes"]["speed"] >= 70 for p in both)
    assert len(both) <= len(strong)

    # A filter typed wrong is no filter.
    junk = client.get(
        "/api/players", params={"sport": "football", "attrs": "junk,defending:x", "limit": 300}
    ).json()
    assert len(junk) == len(everyone)


def test_positions_have_sides_where_the_sport_has_them(client: TestClient) -> None:
    """A left-back is a full-back on the left; a basketball position is played
    one way only."""
    sports = {s["key"]: s for s in client.get("/api/meta").json()["sports"]}
    full_back = next(p for p in sports["football"]["positions"] if p["key"] == "FB")
    assert [v["abbr"] for v in full_back["variants"]] == ["LB", "RB"]
    prop = next(p for p in sports["rugby"]["positions"] if p["key"] == "PR")
    assert [v["key"] for v in prop["variants"]] == ["loosehead", "tighthead"]
    assert all(not p["variants"] for p in sports["basketball"]["positions"])

    full_backs = client.get(
        "/api/players", params={"sport": "football", "position": "FB", "limit": 300}
    ).json()
    left = client.get(
        "/api/players", params={"sport": "football", "position": "FB:left", "limit": 300}
    ).json()
    assert left and len(left) < len(full_backs)
    assert all(p["position_abbr"] == "LB" and p["position_label"] == "Left-back" for p in left)
    guards = client.get("/api/players", params={"sport": "basketball", "position": "PG"}).json()
    assert all(p["position_abbr"] == "PG" and p["position_variant"] is None for p in guards)
