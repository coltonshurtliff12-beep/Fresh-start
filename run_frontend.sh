#!/bin/bash

# Run frontend dev server
cd "$(dirname "$0")/frontend"

# Check if node_modules exists, if not install
if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

# Run the dev server
echo "Starting frontend dev server on http://localhost:5173"
npm run dev
