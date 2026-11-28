"""The AI scout (services/ai_scout.py), on the demo data, without OpenAI: the
tests set a key and stand in for the model, so nothing leaves the machine."""

import json
import re
from collections.abc import Callable
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlmodel import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models import Club, Player
from app.services import ai_scout

URL = "/api/recruiter/ai-search"
BRIEF = "a fast left-back under 19 who defends well"

Interpret = dict[str, Any]


def _interpret(**fields: Any) -> Interpret:
    answer: Interpret = {
        "summary": "A young left-back who defends well.",
        "sport": None,
        "position": None,
        "profile": None,
        "attribute_minimums": [],
        "max_age": None,
        "min_overall": None,
        "region": None,
        "sort": "overall",
    }
    answer.update(fields)
    return answer


class FakeModel:
    """Stands in for `_ask_model`: the filters it is given, then a ranking of
    the candidates in reverse order, each with a reason naming its code."""

    def __init__(self, interpret: Interpret):
        self.interpret = interpret
        self.calls: list[dict[str, Any]] = []

    def __call__(self, name: str, system: str, user: str, schema: dict[str, Any]) -> dict:
        self.calls.append({"name": name, "system": system, "user": user, "schema": schema})
        if name == "talent_radar_filters":
            return self.interpret
        codes = [c["code"] for c in json.loads(user)["candidates"]]
        return {"picks": [{"code": code, "reason": f"Reason for {code}."} for code in codes[::-1]]}


@pytest.fixture()
def with_key(monkeypatch) -> None:
    monkeypatch.setattr(settings, "openai_api_key", SecretStr("sk-test"))


@pytest.fixture()
def fake_model(monkeypatch, with_key: None) -> Callable[[Interpret], FakeModel]:
    def install(interpret: Interpret) -> FakeModel:
        model = FakeModel(interpret)
        monkeypatch.setattr(ai_scout, "_ask_model", model)
        return model

    return install


def test_without_a_key_the_ai_scout_is_off(client: TestClient) -> None:
    meta = client.get("/api/meta").json()
    assert meta["ai"] == {"enabled": False, "model": settings.openai_model}

    response = client.post(URL, params={"viewer": "recruiter"}, json={"query": BRIEF})
    assert response.status_code == 503
    assert "OPENAI_API_KEY" in response.json()["detail"]


def test_the_brief_must_say_something(client: TestClient, fake_model) -> None:
    fake_model(_interpret())
    assert client.get("/api/meta").json()["ai"]["enabled"] is True
    for query in ("", "  ab  ", "x" * 501):
        response = client.post(URL, json={"query": query})
        assert response.status_code == 400
        assert response.json() == {"detail": ai_scout.QUERY_ERROR}


def test_a_brief_becomes_filters_and_a_ranking(client: TestClient, fake_model) -> None:
    model = fake_model(
        _interpret(
            sport="football",
            position="FB:left",
            profile="defensive",
            attribute_minimums=[{"key": "defending", "min": 70}],
            max_age=19,
            sort="potential",
        )
    )
    response = client.post(URL, params={"viewer": "club"}, json={"query": f"  {BRIEF} "})
    assert response.status_code == 200
    result = response.json()
    assert result["query"] == BRIEF
    assert result["summary"] == "A young left-back who defends well."
    assert result["model"] == settings.openai_model

    filters = result["filters"]
    assert list(filters) == [
        "sport", "position", "profile", "attrs", "max_age", "min_overall", "region", "sort",
    ]  # fmt: skip
    assert filters["sport"] == "football"
    assert filters["position"] == "FB:left"
    assert filters["max_age"] == 19
    assert filters["sort"] == "potential"
    assert filters["min_overall"] is None and filters["region"] is None

    # The labels follow the final filters, in order.
    labels = {item["key"]: item["label"] for item in result["applied"]}
    assert [item["key"] for item in result["applied"]][:2] == ["sport", "position"]
    assert labels["sport"] == "Football" and labels["position"] == "Left-back"
    assert labels["max_age"] == "19 and under"
    assert ("profile" in labels) == (filters["profile"] == "defensive")
    if filters["profile"]:
        assert labels["profile"] == "Defensive"
    if filters["attrs"]:
        minimum = int(filters["attrs"].split(":")[1])
        assert labels["attr:defending"] == f"Defending ≥ {minimum}"
    # A relaxation is said for each filter that moved.
    if filters["attrs"] != "defending:70" or filters["profile"] is None:
        assert result["relaxed"] and result["relaxed"][0].startswith("No exact match: ")

    players = result["players"]
    assert players and len(players) <= ai_scout.PICKS
    assert all(p["position_label"] == "Left-back" and p["age"] <= 19 for p in players)
    # The model's order, and its reasons.
    candidates = [c["code"] for c in json.loads(model.calls[1]["user"])["candidates"]]
    assert [p["code"] for p in players] == candidates[::-1][: ai_scout.PICKS]
    assert all(p["ai_reason"] == f"Reason for {p['code']}." for p in players)
    # The player view of /api/players, with the reason.
    assert {"id", "code", "full_name", "card", "club", "anonymous"} <= set(players[0])

    # No name nor place went to the model.
    sent = "\n".join(call["user"] for call in model.calls)
    # Every name and place of the database, read there: what the API shows
    # depends on who asks.
    with SessionLocal() as db:
        people = db.execute(select(Player.first_name, Player.last_name)).all()
        places = db.execute(select(Club.name, Club.city)).all()
    words = {name for row in people for name in row} | {word for row in places for word in row}
    leaked = [word for word in words if re.search(rf"\b{re.escape(word)}\b", sent)]
    assert leaked == []


def test_what_the_model_invents_is_dropped(client: TestClient, fake_model) -> None:
    fake_model(
        _interpret(
            sport="curling",
            position="ZZ:left",
            profile="wizard",
            attribute_minimums=[{"key": "telepathy", "min": 80}, {"key": "speed", "min": 99}],
            max_age=300,
            region="Atlantis",
            sort="alphabetical",
        )
    )
    result = client.post(URL, json={"query": "someone magical"}).json()
    filters = result["filters"]
    assert filters["sport"] is None and filters["position"] is None
    assert filters["profile"] is None and filters["region"] is None
    assert filters["sort"] == "overall"
    # Speed is an attribute of several sports: kept, clamped to 85, then relaxed if need be.
    assert filters["attrs"] is None or filters["attrs"].startswith("speed:")
    assert "telepathy" not in json.dumps(result)
    assert filters["max_age"] is None or filters["max_age"] <= ai_scout.AGE_MAX + 2

    # A position of the wrong sport goes; a side of the wrong position goes too.
    validate = ai_scout._validate
    wrong = validate(_interpret(sport="basketball", position="FB"), [])
    assert wrong.sport == "basketball" and wrong.position is None
    side = validate(_interpret(sport="football", position="ST:left"), [])
    assert side.position == "ST"
    inferred = validate(_interpret(position="FB:left"), [])
    assert inferred.sport == "football" and inferred.position == "FB:left"
    other_sport = validate(
        _interpret(sport="football", attribute_minimums=[{"key": "rebounding", "min": 70}]), []
    )
    assert other_sport.attributes == {}
    region = validate(_interpret(region="auvergne-rhone-alpes"), ["Auvergne-Rhône-Alpes"])
    assert region.region == "Auvergne-Rhône-Alpes"


def test_an_impossible_brief_is_relaxed(client: TestClient, fake_model) -> None:
    fake_model(_interpret(sport="handball", min_overall=99, region="Occitanie"))
    result = client.post(URL, json={"query": "the best handball player in the world"}).json()
    assert result["relaxed"]
    assert result["relaxed"][0] == "No exact match: Dropped the minimum overall of 99."
    assert result["filters"]["min_overall"] is None
    assert result["players"]
    assert all(p["sport"] == "handball" for p in result["players"])


def test_a_ranking_with_unknown_codes_falls_back_to_the_search(
    client: TestClient, fake_model, monkeypatch
) -> None:
    model = fake_model(_interpret(sport="rugby", sort="potential"))

    def ranking(name: str, system: str, user: str, schema: dict) -> dict:
        if name == "talent_radar_filters":
            return model.interpret
        return {"picks": [{"code": "XX-0000", "reason": "Not a candidate."}]}

    monkeypatch.setattr(ai_scout, "_ask_model", ranking)
    result = client.post(URL, json={"query": "a rugby prospect"}).json()
    found = client.get(
        "/api/players", params={"sport": "rugby", "sort": "potential", "limit": ai_scout.PICKS}
    ).json()
    assert [p["code"] for p in result["players"]] == [p["code"] for p in found]
    assert all(p["ai_reason"] is None for p in result["players"])


def test_openai_failing_is_a_502(client: TestClient, with_key: None, monkeypatch) -> None:
    """The real `_ask_model`, with OpenAI's client replaced: what it raises or
    answers wrong stays in the logs."""

    class Client:
        def __init__(self, answer: Any):
            self.responses = SimpleNamespace(create=lambda **kwargs: answer(kwargs))

    def failing(_kwargs: dict) -> Any:
        raise RuntimeError("secret provider detail")

    for answer in (
        failing,
        lambda _kwargs: SimpleNamespace(output_text="not json"),
        lambda _kwargs: SimpleNamespace(output_text='{"summary": "missing fields"}'),
    ):
        monkeypatch.setattr(ai_scout, "OpenAI", lambda answer=answer, **_: Client(answer))
        response = client.post(URL, json={"query": BRIEF})
        assert response.status_code == 502
        assert response.json() == {"detail": ai_scout.FAILED_ERROR}

    # What is asked of OpenAI: the model of the settings, a strict schema, no temperature.
    seen: list[dict] = []

    def answering(kwargs: dict) -> Any:
        seen.append(kwargs)
        return SimpleNamespace(output_text=json.dumps({"picks": []}))

    monkeypatch.setattr(ai_scout, "OpenAI", lambda **_: Client(answering))
    assert ai_scout._ask_model("test", "system", "user", ai_scout.RANK_SCHEMA) == {"picks": []}
    assert seen[0]["model"] == settings.openai_model
    assert seen[0]["text"]["format"]["strict"] is True
    assert "temperature" not in seen[0]


def test_a_free_recruiter_gets_anonymous_players(
    client: TestClient, fake_model, free_plan: None
) -> None:
    fake_model(_interpret(sport="football", sort="potential"))
    result = client.post(
        URL, params={"viewer": "recruiter"}, json={"query": "a football prospect"}
    ).json()
    assert result["players"]
    for player in result["players"]:
        assert player["anonymous"] is True
        assert player["full_name"].startswith("Prospect")
        assert player["first_name"] == "" and player["club"]["city"] is None
