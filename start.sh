#!/bin/bash

# YouTube Multi-Channel Manager - Startup Script
# Usage: ./start.sh [dev|build|prod]

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check if Node.js is installed
check_node() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed!"
        echo "Please install Node.js from https://nodejs.org/"
        exit 1
    fi
    print_success "Node.js $(node -v) detected"
}

# Check if .env file exists
check_env() {
    if [ ! -f ".env" ]; then
        print_warning ".env file not found!"
        print_info "Creating .env from .env.example..."
        cp .env.example .env
        print_warning "Please edit .env file with your Google OAuth credentials!"
        echo ""
        echo "You need to:"
        echo "1. Go to https://console.cloud.google.com/"
        echo "2. Enable YouTube Data API v3"
        echo "3. Create OAuth 2.0 credentials"
        echo "4. Add redirect URI: http://localhost:3000/auth/google/callback"
        echo "5. Copy Client ID and Secret to .env file"
        echo ""
        read -p "Press Enter after you've configured .env..."
    else
        print_success ".env file found"
    fi
}

# Check if node_modules exists
check_dependencies() {
    if [ ! -d "node_modules" ]; then
        print_info "Installing dependencies..."
        npm install
        print_success "Dependencies installed"
    else
        print_success "Dependencies already installed"
    fi
}

# Build TypeScript
build_typescript() {
    print_info "Building TypeScript..."
    npm run build
    print_success "Build completed"
}

# Start development server
start_dev() {
    print_info "Starting development server..."
    echo ""
    print_success "YouTube Multi-Channel Manager"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "🚀 Server: http://localhost:3000"
    echo "📊 Dashboard: Ready to manage your channels"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "Press Ctrl+C to stop the server"
    echo ""
    npm run dev
}

# Start production server
start_prod() {
    print_info "Starting production server..."
    if [ ! -d "dist" ]; then
        build_typescript
    fi
    echo ""
    print_success "YouTube Multi-Channel Manager (Production)"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "🚀 Server: http://localhost:3000"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    node dist/server.js
}

# Main script
clear
echo ""
echo "╔═══════════════════════════════════════╗"
echo "║  YouTube Multi-Channel Manager        ║"
echo "║  Dashboard Startup Script             ║"
echo "╚═══════════════════════════════════════╝"
echo ""

# Run checks
check_node
check_env
check_dependencies

# Determine mode
MODE="${1:-dev}"

case "$MODE" in
    dev)
        start_dev
        ;;
    build)
        build_typescript
        ;;
    prod|production)
        start_prod
        ;;
    *)
        print_error "Invalid mode: $MODE"
        echo "Usage: $0 [dev|build|prod]"
        echo ""
        echo "Modes:"
        echo "  dev         - Start development server (default)"
        echo "  build       - Build TypeScript only"
        echo "  prod        - Start production server"
        exit 1
        ;;
esac
