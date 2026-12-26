FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY production/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt && useradd --create-home --uid 10001 union
COPY --chown=union:union production /app/production
COPY --chown=union:union assets /app/assets
USER union
EXPOSE 8000
CMD ["uvicorn","production.app:app","--host","0.0.0.0","--port","8000","--workers","2","--proxy-headers","--forwarded-allow-ips","127.0.0.1"]
