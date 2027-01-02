# The server's container image (B0.4, D10). One image runs both the server (`python -m api`)
# and the job worker (`python -m api.jobs.worker`). Built from the repository root:
#   docker build -f infra/deploy/Dockerfile -t arcazar-api .
# The core's Python module is compiled from the Rust source in the first stage, so the server
# runs exactly the core in this commit.

FROM ghcr.io/astral-sh/uv:0.13.13-python3.14-trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends curl build-essential ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY rust-toolchain.toml /src/rust-toolchain.toml
RUN curl -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain none
ENV PATH="/root/.cargo/bin:${PATH}" UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never \
    UV_PYTHON=python3.14
WORKDIR /src
COPY . /src
RUN rustup show active-toolchain || rustup toolchain install
RUN uv sync --locked --no-dev --package api --extra cloud --no-editable

FROM ghcr.io/astral-sh/uv:0.13.13-python3.14-trixie-slim
RUN useradd --create-home --uid 10001 arcazar
COPY --from=build /src/.venv /app/.venv
COPY infra/migrations /app/infra/migrations
COPY packs/skills /app/packs/skills
COPY infra/deploy/start.sh /app/start.sh
ENV PATH="/app/.venv/bin:${PATH}" ARCAZAR_HOST=0.0.0.0 ARCAZAR_PORT=8000 \
    ARCAZAR_MIGRATIONS=/app/infra/migrations ARCAZAR_SKILLS=/app/packs/skills PYTHONUNBUFFERED=1
USER arcazar
WORKDIR /app
EXPOSE 8000
ENTRYPOINT ["/bin/sh", "/app/start.sh"]
CMD ["server"]
