#!/usr/bin/env node
/**
 * Hivemind MCP Server
 *
 * A file-based shared knowledge store for the Vegapunk Hivemind.
 * Stores entries as NDJSON (one JSON object per line) in a single file.
 *
 * Tools:
 * - hivemind_read: Read recent entries or filter by kind/agent
 * - hivemind_append: Add a new entry to the shared knowledge
 * - hivemind_search: Search entries by text or metadata
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import * as fs from "fs";
import * as path from "path";

// Types
interface HivemindEntry {
  id: string;
  agent_id: string;
  kind: string;
  content: string;
  created_at: string;
}

// Configuration
const DATA_DIR = process.env.HIVEMIND_DATA_DIR || "./data/hivemind";
const ENTRIES_FILE = path.join(DATA_DIR, "entries.ndjson");

// Ensure data directory exists
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ENTRIES_FILE)) {
    fs.writeFileSync(ENTRIES_FILE, "", "utf-8");
  }
}

// Read all entries from the NDJSON file
function readAllEntries(): HivemindEntry[] {
  ensureDataDir();
  const content = fs.readFileSync(ENTRIES_FILE, "utf-8");
  if (!content.trim()) {
    return [];
  }
  const lines = content.trim().split("\n");
  const entries: HivemindEntry[] = [];
  for (const line of lines) {
    if (line.trim()) {
      try {
        entries.push(JSON.parse(line));
      } catch {
        // Skip malformed lines
      }
    }
  }
  return entries;
}

// Append an entry to the NDJSON file
function appendEntry(entry: HivemindEntry): void {
  ensureDataDir();
  const line = JSON.stringify(entry) + "\n";
  fs.appendFileSync(ENTRIES_FILE, line, "utf-8");
}

// Generate a simple unique ID
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// Tool definitions
const tools: Tool[] = [
  {
    name: "hivemind_read",
    description:
      "Read entries from the hivemind shared knowledge store. Returns recent entries, optionally filtered by kind or agent_id.",
    inputSchema: {
      type: "object" as const,
      properties: {
        limit: {
          type: "number",
          description: "Maximum number of entries to return (default: 20)",
        },
        kind: {
          type: "string",
          description: "Filter by entry kind (e.g., 'decision', 'finding', 'note')",
        },
        agent_id: {
          type: "string",
          description: "Filter by agent ID (e.g., 'shaka', 'lilith')",
        },
      },
    },
  },
  {
    name: "hivemind_append",
    description:
      "Add a new entry to the hivemind shared knowledge store. Use this to record decisions, findings, and important information for other satellites.",
    inputSchema: {
      type: "object" as const,
      properties: {
        agent_id: {
          type: "string",
          description: "ID of the agent adding this entry (e.g., 'shaka')",
        },
        kind: {
          type: "string",
          description: "Type of entry (e.g., 'decision', 'finding', 'note', 'task')",
        },
        content: {
          type: "string",
          description: "The content of the entry",
        },
      },
      required: ["agent_id", "kind", "content"],
    },
  },
  {
    name: "hivemind_search",
    description:
      "Search the hivemind shared knowledge store by text content or metadata.",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description: "Text to search for in entry content",
        },
        kind: {
          type: "string",
          description: "Filter by entry kind",
        },
        agent_id: {
          type: "string",
          description: "Filter by agent ID",
        },
        limit: {
          type: "number",
          description: "Maximum number of results (default: 20)",
        },
      },
    },
  },
];

// Tool handlers
function handleHivemindRead(args: {
  limit?: number;
  kind?: string;
  agent_id?: string;
}): string {
  const limit = args.limit ?? 20;
  let entries = readAllEntries();

  // Apply filters
  if (args.kind) {
    entries = entries.filter((e) => e.kind === args.kind);
  }
  if (args.agent_id) {
    entries = entries.filter((e) => e.agent_id === args.agent_id);
  }

  // Return most recent entries
  const result = entries.slice(-limit).reverse();

  if (result.length === 0) {
    return "No entries found matching the criteria.";
  }

  return result
    .map(
      (e) =>
        `[${e.created_at}] ${e.agent_id} (${e.kind}): ${e.content}\n  id: ${e.id}`
    )
    .join("\n\n");
}

function handleHivemindAppend(args: {
  agent_id: string;
  kind: string;
  content: string;
}): string {
  const entry: HivemindEntry = {
    id: generateId(),
    agent_id: args.agent_id,
    kind: args.kind,
    content: args.content,
    created_at: new Date().toISOString(),
  };

  appendEntry(entry);

  return `Entry added to hivemind:\n  id: ${entry.id}\n  agent: ${entry.agent_id}\n  kind: ${entry.kind}\n  time: ${entry.created_at}`;
}

function handleHivemindSearch(args: {
  query?: string;
  kind?: string;
  agent_id?: string;
  limit?: number;
}): string {
  const limit = args.limit ?? 20;
  let entries = readAllEntries();

  // Apply filters
  if (args.kind) {
    entries = entries.filter((e) => e.kind === args.kind);
  }
  if (args.agent_id) {
    entries = entries.filter((e) => e.agent_id === args.agent_id);
  }
  if (args.query) {
    const queryLower = args.query.toLowerCase();
    entries = entries.filter((e) =>
      e.content.toLowerCase().includes(queryLower)
    );
  }

  // Return most recent matching entries
  const result = entries.slice(-limit).reverse();

  if (result.length === 0) {
    return "No entries found matching the search criteria.";
  }

  return result
    .map(
      (e) =>
        `[${e.created_at}] ${e.agent_id} (${e.kind}): ${e.content}\n  id: ${e.id}`
    )
    .join("\n\n");
}

// Main server setup
async function main(): Promise<void> {
  const server = new Server(
    {
      name: "hivemind-mcp",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Handle list tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      let result: string;

      switch (name) {
        case "hivemind_read":
          result = handleHivemindRead(args as Parameters<typeof handleHivemindRead>[0]);
          break;
        case "hivemind_append":
          result = handleHivemindAppend(args as Parameters<typeof handleHivemindAppend>[0]);
          break;
        case "hivemind_search":
          result = handleHivemindSearch(args as Parameters<typeof handleHivemindSearch>[0]);
          break;
        default:
          return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
          };
      }

      return {
        content: [{ type: "text", text: result }],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  });

  // Start the server with stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("Hivemind MCP server started");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
