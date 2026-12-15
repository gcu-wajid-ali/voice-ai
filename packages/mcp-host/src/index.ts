import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export interface McpHostOptions {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export interface ToolCallResult {
  ok: boolean;
  text: string;
  isError: boolean;
}

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export class McpHost {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;

  constructor(private readonly options: McpHostOptions) {}

  async connect(): Promise<void> {
    if (this.client) return;

    this.transport = new StdioClientTransport({
      command: this.options.command,
      args: this.options.args ?? [],
      env: {
        ...process.env,
        ...this.options.env,
      } as Record<string, string>,
    });

    this.client = new Client({ name: 'voice-ai', version: '0.1.0' });
    await this.client.connect(this.transport);
  }

  async listTools(): Promise<string[]> {
    const defs = await this.listToolDefs();
    return defs.map((tool) => tool.name);
  }

  async listToolDefs(): Promise<McpToolDef[]> {
    const client = await this.requireClient();
    const result = await client.listTools();
    return result.tools.map((tool) => ({
      name: tool.name,
      description: tool.description ?? tool.name,
      inputSchema: (tool.inputSchema as Record<string, unknown>) ?? {
        type: 'object',
        properties: {},
      },
    }));
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<ToolCallResult> {
    const client = await this.requireClient();
    const result = await client.callTool({ name, arguments: args });
    const content = Array.isArray(result.content) ? result.content : [];
    const text = content
      .map((part) => {
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text: string }).text);
        }
        return JSON.stringify(part);
      })
      .join('\n')
      .trim();

    return {
      ok: !result.isError,
      text: text || JSON.stringify(result),
      isError: Boolean(result.isError),
    };
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
    this.transport = null;
  }

  private async requireClient(): Promise<Client> {
    if (!this.client) {
      await this.connect();
    }
    if (!this.client) {
      throw new Error('MCP client failed to connect');
    }
    return this.client;
  }
}

export function defaultToolsCommand(): { command: string; args: string[] } {
  const custom = process.env.VOICE_AI_MCP_COMMAND?.trim();
  if (custom) {
    const parts = custom.split(' ').filter(Boolean);
    return { command: parts[0], args: parts.slice(1) };
  }

  // Prefer Folio DS when the user points at it; otherwise use the built-in tools MCP.
  const folio = process.env.FOLIO_MCP_PATH?.trim();
  if (folio) {
    return { command: 'node', args: [folio] };
  }

  return {
    command: 'node',
    args: [fileURLToPath(new URL('../../tools-mcp/dist/index.js', import.meta.url))],
  };
}
