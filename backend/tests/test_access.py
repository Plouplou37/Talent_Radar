"""Who reads what: anonymity per player, the pages of a club for its own
members, and the free plan of a recruiter (tests/conftest.py).

A club, or one of its players, reads its own club by name and every other
player anonymous, exactly as a free recruiter does: a club never pays, so it
must not be a way round Scout Pro.
"""

from fastapi.testclient import TestClient

# The club and the player of the demo personas: the first of the data set.
CLUB = 1
RAYAN = 1


def _players(client: TestClient, viewer: str, **params: object) -> list[dict]:
    return client.get("/api/players", params={"viewer": viewer, "limit": 300, **params}).json()


def _other_club_match(client: TestClient) -> dict:
    """A match of another club than the persona's, read with Scout Pro."""
    listed = client.get("/api/matches", params={"viewer": "recruiter"}).json()
    return next(match for match in listed if match["club"]["id"] != CLUB)


def test_the_club_list_is_part_of_scout_pro(client: TestClient, free_plan: None) -> None:
    # One club per region: the list would name the club of an anonymous card.
    listed = client.get("/api/clubs", params={"viewer": "recruiter"})
    assert listed.status_code == 402
    assert "Scout Pro" in listed.json()["detail"]
    assert client.get("/api/clubs/1", params={"viewer": "recruiter"}).status_code == 402

    # A club and its players see their own club only.
    for viewer in ("club", "player"):
        own = client.get("/api/clubs", params={"viewer": viewer}).json()
        assert [club["id"] for club in own] == [CLUB]


def test_the_club_list_with_the_package(client: TestClient, pro_plan: None) -> None:
    assert len(client.get("/api/clubs", params={"viewer": "recruiter"}).json()) == 8
    client.post("/api/recruiter/plan/reset")


def test_a_club_reads_its_own_squad_named_and_the_others_anonymous(
    client: TestClient, free_plan: None
) -> None:
    for viewer in ("club", "player"):
        players = _players(client, viewer)
        own = [p for p in players if not p["anonymous"]]
        others = [p for p in players if p["anonymous"]]
        assert own and others
        assert all(p["club"]["id"] == CLUB for p in own)
        assert all(p["first_name"] for p in own)
        # Exactly as a free recruiter reads them.
        for player in others:
            assert player["first_name"] == "" and player["last_name"] == ""
            assert player["full_name"] == f"Prospect {player['code']}"
            assert player["club"]["id"] is None
            assert player["club"]["name"] == "Verified club"
            assert player["jersey_number"] is None

    # A search by name finds the own club's players, never the others'.
    assert [p["full_name"] for p in _players(client, "club", q="rayan")] == ["Rayan Morel"]
    assert _players(client, "club", q="Port-Clair") == []

    # Another club's squad is not listed by club for a club viewer.
    asked = _players(client, "club", club_id=2)
    assert all(p["anonymous"] or p["club"]["id"] == CLUB for p in asked)
    assert all(p["visible"] for p in asked)


def test_a_free_recruiter_reads_everyone_anonymous(client: TestClient, free_plan: None) -> None:
    assert all(p["anonymous"] for p in _players(client, "recruiter"))


def test_scout_pro_reads_everyone_named(client: TestClient, pro_plan: None) -> None:
    players = _players(client, "recruiter")
    assert players and not any(p["anonymous"] for p in players)
    assert len({p["club"]["id"] for p in players}) == 8
    match = _other_club_match(client)
    assert (
        client.get(f"/api/matches/{match['id']}", params={"viewer": "recruiter"}).status_code == 200
    )
    assert client.get("/api/clubs/2", params={"viewer": "recruiter"}).status_code == 200
    client.post("/api/recruiter/plan/reset")


def test_another_clubs_pages_are_for_its_members(client: TestClient, free_plan: None) -> None:
    # Read with Scout Pro first, to know a match of another club.
    client.post("/api/recruiter/plan/reset")
    order = client.post(
        "/api/recruiter/checkout", json={"plan": "scout_pro", "return_url": "http://localhost:5273"}
    ).json()["order"]
    client.post(f"/api/recruiter/checkout/{order}/pay")
    other = _other_club_match(client)
    client.post("/api/recruiter/plan/reset")

    for viewer in ("club", "player"):
        refused = client.get(f"/api/matches/{other['id']}", params={"viewer": viewer})
        assert refused.status_code == 404
        assert refused.json()["detail"] == "This match belongs to another club"
        page = client.get("/api/clubs/2", params={"viewer": viewer})
        assert page.status_code == 404
        assert page.json()["detail"] == "This club page is for its own members"

        listed = client.get("/api/matches", params={"viewer": viewer}).json()
        assert listed and all(match["club"]["id"] == CLUB for match in listed)
        # Asking for another club changes nothing.
        asked = client.get("/api/matches", params={"viewer": viewer, "club_id": 2}).json()
        assert [m["id"] for m in asked] == [m["id"] for m in listed]
        assert (
            client.get(f"/api/matches/{listed[0]['id']}", params={"viewer": viewer}).status_code
            == 200
        )
        own = client.get(f"/api/clubs/{CLUB}", params={"viewer": viewer}).json()
        assert own["squad"] and not any(p["anonymous"] for p in own["squad"])

    # A match that does not exist is still "not found".
    assert client.get("/api/matches/99999", params={"viewer": "club"}).json()["detail"] == (
        "Match not found"
    )
    # A free recruiter is asked to upgrade, not told it does not exist.
    assert (
        client.get(f"/api/matches/{other['id']}", params={"viewer": "recruiter"}).status_code == 402
    )


def test_a_locked_profile_carries_no_match_log(client: TestClient, free_plan: None) -> None:
    own = client.get(f"/api/players/{RAYAN}", params={"viewer": "club"}).json()
    assert own["locked"] is False and own["lock"] is None
    assert own["matches"] and own["highlights"]

    locked = client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).json()
    assert locked["locked"] is True and locked["lock"] == "scout_pro"
    assert locked["matches"] == []
    assert locked["highlights"] == []
    assert locked["history"]
    assert {h["opponent"] for h in locked["history"]} == {"Opponent hidden"}
    assert locked["season"] == own["season"]

    # Another club's player, for a club: locked, with nothing to buy.
    stranger = next(p for p in _players(client, "club") if p["anonymous"])
    other = client.get(f"/api/players/{stranger['id']}", params={"viewer": "club"}).json()
    assert other["locked"] is True and other["lock"] == "other_club"
    assert other["player"]["anonymous"] is True
    assert other["matches"] == [] and other["highlights"] == []
    assert {h["opponent"] for h in other["history"]} == {"Opponent hidden"}
    assert "contact" not in other


def test_hidden_profiles_stay_with_their_club(client: TestClient, free_plan: None) -> None:
    # A profile its player does not show is read by his own club only.
    own_hidden = client.patch(f"/api/players/{RAYAN}/visibility", json={"visible": False})
    assert own_hidden.status_code == 200
    try:
        squad = _players(client, "club", club_id=CLUB)
        assert RAYAN in [p["id"] for p in squad]
        assert RAYAN not in [p["id"] for p in _players(client, "club")]
        assert client.get(f"/api/players/{RAYAN}", params={"viewer": "club"}).status_code == 200
        assert (
            client.get(f"/api/players/{RAYAN}", params={"viewer": "recruiter"}).status_code == 404
        )
    finally:
        client.patch(f"/api/players/{RAYAN}/visibility", json={"visible": True})

    # Another club's hidden player does not exist for a club.
    stranger = next(p for p in _players(client, "club") if p["anonymous"])["id"]
    client.patch(f"/api/players/{stranger}/visibility", json={"visible": False})
    try:
        assert client.get(f"/api/players/{stranger}", params={"viewer": "club"}).status_code == 404
        assert stranger not in [p["id"] for p in _players(client, "club", club_id=2)]
    finally:
        client.patch(f"/api/players/{stranger}/visibility", json={"visible": True})


def test_players_rated_counts_what_a_recruiter_can_find(
    client: TestClient, free_plan: None
) -> None:
    discover = _players(client, "recruiter")
    for viewer in ("recruiter", "club", "player"):
        overview = client.get("/api/overview", params={"viewer": viewer}).json()
        assert overview["counts"]["players"] == len(discover)
    as_recruiter = client.get("/api/overview", params={"viewer": "recruiter"}).json()
    assert as_recruiter["recent_matches"] == []
    assert all(p["anonymous"] for p in as_recruiter["top"])


def test_the_demo_shortlist_compares_two_football_attackers(
    client: TestClient, free_plan: None
) -> None:
    shortlist = client.get("/api/recruiter").json()["shortlist"]
    assert len(shortlist) == 2 and RAYAN in shortlist
    client.post("/api/recruiter/plan/reset")
    order = client.post(
        "/api/recruiter/checkout", json={"plan": "scout_pro", "return_url": "http://localhost:5273"}
    ).json()["order"]
    client.post(f"/api/recruiter/checkout/{order}/pay")
    try:
        cards = client.get("/api/recruiter/shortlist").json()
        assert {card["sport"] for card in cards} == {"football"}
        rival = next(card for card in cards if card["id"] != RAYAN)
        assert rival["club"]["id"] != CLUB
        assert rival["position"] in ("ST", "W")
        assert rival["visible"] and rival["card"]
    finally:
        client.post("/api/recruiter/plan/reset")
