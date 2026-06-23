#!/bin/bash

# VioScan AI Startup Script
# Serves frontend on http://localhost:5500 and runs FastAPI backend on http://localhost:8000

echo "🚀 Starting VioScan AI..."

# Install requirements
echo "📦 Checking and installing backend dependencies..."
pip install -r backend/requirements.txt

# Start backend on port 8000 in background
echo "⚡ Starting FastAPI backend on port 8000..."
cd backend
python3 main.py &
BACKEND_PID=$!
cd ..

# Wait for backend to spin up
sleep 2

# Start frontend on port 5500 in foreground
echo "🖥️ Starting Frontend server on http://localhost:5500..."
python3 -m http.server 5500

# Cleanup backend process on exit
trap "echo 'Stopping servers...'; kill $BACKEND_PID" EXIT
