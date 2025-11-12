#!/bin/bash
# Script to load environment variables from .env file
# Usage: source load-env.sh

if [ -f .env ]; then
  export $(cat .env | grep -v '^#' | xargs)
  echo "✅ Environment variables loaded from .env"
else
  echo "❌ Error: .env file not found"
  exit 1
fi

