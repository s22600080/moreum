FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server server
COPY src src
COPY dist/fonts dist/fonts
RUN useradd -m app && mkdir /data && chown app /data
USER app
ENV MOREUM_DB=/data/moreum.db
VOLUME /data
EXPOSE 8000
CMD ["uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
