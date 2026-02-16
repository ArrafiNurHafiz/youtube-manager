#!/bin/bash

# YouTube Multi-Channel Manager - Stop Script
# Stops all running instances

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}Stopping YouTube Manager...${NC}"

# Find and kill node processes running the server
PIDS=$(ps aux | grep -E "(ts-node server/server.ts|node dist/server.js)" | grep -v grep | awk '{print $2}')

if [ -z "$PIDS" ]; then
    echo -e "${YELLOW}No running server found${NC}"
else
    echo "$PIDS" | while read pid; do
        kill -9 $pid 2>/dev/null
        echo -e "${GREEN}✓${NC} Stopped process $pid"
    done
fi

echo -e "${GREEN}✓${NC} YouTube Manager stopped"
