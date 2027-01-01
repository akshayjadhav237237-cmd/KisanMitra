FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY kisanmitra_brain ./kisanmitra_brain

ENV PYTHONPATH=/app
ENV BRAIN_MODE=hybrid
ENV PORT=10000

EXPOSE 10000

CMD ["sh", "-c", "python -m kisanmitra_brain.server --mode ${BRAIN_MODE:-hybrid} --host 0.0.0.0 --port ${PORT:-10000}"]
