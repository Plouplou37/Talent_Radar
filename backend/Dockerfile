# Talent Radar backend: the FastAPI application, run by uvicorn.
# Built by docker-compose.yml (service `backend`).

FROM python:3.12.16-slim-trixie

# uv installs the dependencies from uv.lock: the version that wrote the lock
# file, so that `--locked` reads it as it is.
COPY --from=ghcr.io/astral-sh/uv:0.13.9 /uv /bin/uv

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

# The dependencies first: this layer is only rebuilt when uv.lock changes, not
# at every change of the code. The project itself is not a package
# (pyproject.toml, [tool.uv] package = false): there is nothing else to install.
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked --no-dev

COPY . .

# Not root. The one place the application writes to is the footage folder
# (UPLOAD_DIR, a volume in docker-compose.yml): created here, owned by the
# user, so that a new volume takes that owner.
RUN useradd --system --uid 10001 --no-create-home talentradar \
    && mkdir -p /data/uploads \
    && chown -R talentradar /data
USER talentradar

EXPOSE 8000

# The schema is created at startup, and the demo data loaded when the database
# is empty. Behind the proxy, the client's address and scheme come in its
# headers: only the proxy can reach this port, so they are trusted.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
