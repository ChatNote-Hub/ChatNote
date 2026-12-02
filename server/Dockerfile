FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /srv

COPY pyproject.toml ./
COPY app ./app
RUN pip install . \
    && useradd --system --no-create-home chatnote \
    && mkdir -p /data/media /data/keys \
    && chown chatnote /data/media /data/keys \
    && chmod 700 /data/keys

ENV CHATNOTE_MEDIA_DIR=/data/media
ENV CHATNOTE_DATA_KEY_FILE=/data/keys/data.key

USER chatnote
EXPOSE 8000

CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--no-proxy-headers"]
