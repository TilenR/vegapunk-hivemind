# Vegapunk Hivemind

A Docker-based deployment of six OpenClaw satellite agents with a file-based shared knowledge store ("hivemind").

Inspired by Vegapunk's satellite system from One Piece, this setup creates a collective of AI agents that share knowledge through a common store.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Docker Compose                          │
│                                                             │
│  ┌──────────────────┐    ┌─────────────────────────────┐   │
│  │  OpenClaw        │    │  6 Satellite Agents          │   │
│  │  Gateway         │───▶│  Shaka, Lilith, Edison,     │   │
│  │                  │    │  Pythagoras, Atlas, York    │   │
│  └────────┬─────────┘    └─────────────────────────────┘   │
│           │                                                 │
│           ▼                                                 │
│  ┌──────────────────┐    ┌─────────────────────────────┐   │
│  │  Hivemind MCP    │───▶│  File-based Store           │   │
│  │  Server          │    │  (NDJSON)                   │   │
│  └──────────────────┘    └─────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
         ▲
         │
    Telegram / WhatsApp / etc.
```

## Satellites

| Satellite | Role |
|-----------|------|
| **Shaka** | Logic and Strategy |
| **Lilith** | Research and Knowledge |
| **Edison** | Engineering and Building |
| **Pythagoras** | Mathematics and Analysis |
| **Atlas** | Operations and Coordination |
| **York** | Creativity and Communication |

## Prerequisites

- **Docker Engine 24+** with Docker Compose v2
- **Ubuntu 22.04+** (or any Linux with Docker)

Install Docker on Ubuntu:

```bash
# Option 1: Quick install
curl -fsSL https://get.docker.com | sh

# Option 2: Via apt
sudo apt update
sudo apt install docker.io docker-compose-plugin
```

## Quick Start

### 1. Clone the repository

```bash
git clone <your-repo-url> vegepunk-hivemind
cd vegepunk-hivemind
```

### 2. Create `.env` from the example

```bash
cp .env.example .env
```

Edit `.env` and set a strong gateway token:

```bash
# Generate a secure token
openssl rand -hex 32
```

Update `.env`:

```
OPENCLAW_GATEWAY_TOKEN=<your-generated-token>
```

### 3. Set directory ownership

The container runs as user `node` (uid 1000). Set ownership for mounted directories:

```bash
sudo chown -R 1000:1000 config workspaces data hivemind-mcp
```

### 4. Build and start

```bash
# Build the OpenClaw image and start the gateway
docker compose up -d

# View logs
docker compose logs -f openclaw-gateway
```

### 5. Access the Control UI

The gateway binds to `127.0.0.1:18789` by default.

**Local access:**

Open http://127.0.0.1:18789 in your browser.

**Remote access (via SSH tunnel):**

```bash
ssh -L 18789:127.0.0.1:18789 user@your-vm-ip
```

Then open http://127.0.0.1:18789 locally.

### 6. Run onboarding

```bash
docker compose run --rm openclaw-cli onboard
```

Follow the prompts to:
- Configure model providers (API keys)
- Set up channels (Telegram, WhatsApp, etc.)

### 7. Connect a channel

**Telegram:**

```bash
docker compose run --rm openclaw-cli channels add --channel telegram --token "YOUR_BOT_TOKEN"
```

**WhatsApp:**

```bash
docker compose run --rm openclaw-cli channels login
```

Scan the QR code with WhatsApp.

## Project Structure

```
vegepunk-hivemind/
├── docker-compose.yml      # Gateway and CLI services
├── .env.example            # Environment variables template
├── .env                    # Your environment variables (git-ignored)
├── config/
│   └── openclaw.json       # OpenClaw config: agents, bindings, MCP
├── workspaces/
│   ├── shaka/              # Shaka's workspace
│   ├── lilith/             # Lilith's workspace
│   ├── edison/             # Edison's workspace
│   ├── pythagoras/         # Pythagoras's workspace
│   ├── atlas/              # Atlas's workspace
│   └── york/               # York's workspace
├── hivemind-mcp/           # MCP server for shared knowledge
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── index.ts        # MCP server implementation
├── data/
│   └── hivemind/           # Shared knowledge store (NDJSON)
│       └── entries.ndjson  # All hivemind entries
└── README.md
```

## Hivemind MCP Tools

All satellites have access to these tools for shared knowledge:

| Tool | Description |
|------|-------------|
| `hivemind_read` | Read recent entries, optionally filtered by kind or agent |
| `hivemind_append` | Add a new entry (decision, finding, note, etc.) |
| `hivemind_search` | Search entries by text content or metadata |

### Building the MCP server

The MCP server needs to be built before first use:

```bash
cd hivemind-mcp
npm install
npm run build
cd ..
```

Or build inside a container:

```bash
docker compose run --rm openclaw-cli sh -c "cd /home/node/hivemind-mcp && npm install && npm run build"
```

## Configuration

### Adding/modifying agents

Edit `config/openclaw.json` to:
- Change agent models
- Modify bindings (route messages to different agents)
- Add new channels

### Routing messages

By default, all messages go to Shaka. To route by channel or peer:

```json
{
  "bindings": [
    { "agentId": "shaka", "match": { "channel": "telegram" } },
    { "agentId": "lilith", "match": { "channel": "whatsapp" } }
  ]
}
```

### Agent-to-agent messaging

Enabled by default. Agents can message each other directly via the OpenClaw `agentToAgent` tools.

## Troubleshooting

### Permission denied errors

```bash
sudo chown -R 1000:1000 config workspaces data hivemind-mcp
```

### View gateway logs

```bash
docker compose logs -f openclaw-gateway
```

### Rebuild the image

```bash
docker compose build --no-cache
docker compose up -d
```

### Reset and start fresh

```bash
docker compose down -v
rm -rf data/hivemind/entries.ndjson
docker compose up -d
```

## License

MIT
