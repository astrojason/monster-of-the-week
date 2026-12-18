FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.12 /uv /bin/uv
WORKDIR /app
ENV HOST=0.0.0.0 UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-cache
# changelog.txt is written by scripts/deploy_to_server.sh; the glob lets other builds go without it.
COPY *.py VERSION changelog.tx[t] ./
EXPOSE 8766
CMD [".venv/bin/python", "server.py"]
