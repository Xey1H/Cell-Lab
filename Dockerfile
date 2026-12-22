FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=2 CELL_LAB_STORAGE=/var/lib/cellcyclelab
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY artifacts/ artifacts/
COPY scripts/weights.py scripts/weights.py
RUN python scripts/weights.py
COPY backend/ backend/
COPY examples/ examples/
COPY --from=ui /ui/dist frontend/dist
RUN python -c "from backend.main import health; assert health()['model_ready'] and health()['fluorescence_ready'] and health()['joint_ready']"
EXPOSE 8011
CMD ["python","-m","uvicorn","backend.web:app","--host","0.0.0.0","--port","8011"]
