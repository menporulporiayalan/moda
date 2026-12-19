FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MODA_DB=/data/moda.sqlite3

RUN python -m pip install --no-cache-dir gunicorn==27.0.1 \
 && groupadd --gid 10001 moda \
 && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin moda \
 && install -d -m 0700 -o moda -g moda /data

WORKDIR /app
COPY production.py accounts.py server.py invite.py drape.html ./
COPY assets/ ./assets/
COPY web/ ./web/

VOLUME ["/data"]
USER 10001:10001
EXPOSE 8000
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "1", "--threads", "4", "--timeout", "90", "--umask", "0077", "production:create_app()"]
