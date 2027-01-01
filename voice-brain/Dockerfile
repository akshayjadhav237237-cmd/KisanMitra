FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY kisanmitra_brain ./kisanmitra_brain

ENV PYTHONPATH=/app
ENV BRAIN_MODE=cortex

CMD ["python", "-m", "kisanmitra_brain.server", "--mode", "cortex"]
