#!/bin/bash

# Run backend server
cd "$(dirname "$0")/backend"

# Check if venv exists, if not create it
if [ ! -d "venv" ]; then
  echo "Creating Python virtual environment..."
  python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install requirements
echo "Installing dependencies..."
pip install -q -r requirements.txt

# Run the server
echo "Starting backend server on http://localhost:8000"
echo "API docs available at http://localhost:8000/docs"
python3 main.py
