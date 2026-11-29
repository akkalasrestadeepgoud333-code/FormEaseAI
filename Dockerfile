FROM node:24-alpine AS frontend
WORKDIR /frontend
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1
ENV PORT=7860
ENV OLLAMA_MODEL=llama3.2:3b
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/* \
    && curl -fsSL https://ollama.com/install.sh | sh
WORKDIR /app
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt
COPY backend /app/backend
COPY datasets/rag /app/datasets/rag
COPY datasets/models /app/datasets/models
COPY scripts/docker-entrypoint.sh /app/docker-entrypoint.sh
COPY --from=frontend /frontend/dist /app/dist
RUN chmod +x /app/docker-entrypoint.sh
EXPOSE 7860
CMD ["/app/docker-entrypoint.sh"]
