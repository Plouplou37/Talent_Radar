"""Test settings, set before the application is imported: a throwaway SQLite
file and upload folder, the analysis without its pauses, no payment provider.

Environment variables win over backend/.env, so the tests never reach the
database or the keys of a real run.
"""

import os
import tempfile
from collections.abc import Iterator
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="talent-radar-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = (_TMP / "uploads").as_posix()
os.environ["ANALYSIS_STAGE_SECONDS"] = "0"
os.environ["SEED_ON_START"] = "true"
os.environ["MOLLIE_API_KEY"] = ""
# The AI scout is off; its tests set a key and stand in for OpenAI.
os.environ["OPENAI_API_KEY"] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> Iterator[TestClient]:
    """The application, started once: the tables and the demo data."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def free_plan(client: TestClient) -> None:
    """The recruiter back on the free plan."""
    client.post("/api/recruiter/plan/reset")


@pytest.fixture()
def pro_plan(client: TestClient) -> None:
    """The recruiter on Scout Pro, through the demo checkout."""
    client.post("/api/recruiter/plan/reset")
    order = client.post(
        "/api/recruiter/checkout", json={"plan": "scout_pro", "return_url": "http://localhost:5273"}
    ).json()["order"]
    assert client.post(f"/api/recruiter/checkout/{order}/pay").json()["plan"] == "pro"
