#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { findComponent, loadCatalog, searchTokens } from './catalog.js';

const catalog = loadCatalog();

const server = new McpServer({
  name: catalog.name,
  version: catalog.version,
});

server.registerTool(
  'list_components',
  {
    title: 'List components',
    description: 'List design-system components available to the agent',
    inputSchema: {
      query: z.string().optional().describe('Optional name filter'),
    },
  },
  async ({ query }) => {
    const needle = query?.trim().toLowerCase() ?? '';
    const items = catalog.components
      .filter((item) => !needle || item.name.toLowerCase().includes(needle))
      .map((item) => ({ name: item.name, description: item.description }));
    return {
      content: [{ type: 'text', text: JSON.stringify({ count: items.length, items }, null, 2) }],
    };
  },
);

server.registerTool(
  'get_component_api',
  {
    title: 'Get component API',
    description: 'Return props and description for one component',
    inputSchema: {
      name: z.string().describe('Component name, e.g. Button'),
    },
  },
  async ({ name }) => {
    const component = findComponent(catalog, name);
    if (!component) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              error: `Unknown component "${name}". Call list_components first.`,
            }),
          },
        ],
        isError: true,
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(component, null, 2) }],
    };
  },
);

server.registerTool(
  'generate_usage',
  {
    title: 'Generate usage',
    description: 'Return a usage snippet for a component',
    inputSchema: {
      name: z.string().describe('Component name'),
    },
  },
  async ({ name }) => {
    const component = findComponent(catalog, name);
    if (!component) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              error: `Unknown component "${name}". Call list_components first.`,
            }),
          },
        ],
        isError: true,
      };
    }
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              name: component.name,
              example: component.example,
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.registerTool(
  'search_tokens',
  {
    title: 'Search tokens',
    description: 'Search design tokens by path or value',
    inputSchema: {
      query: z.string().describe('Token query, e.g. color or space'),
    },
  },
  async ({ query }) => {
    const items = searchTokens(catalog, query);
    return {
      content: [{ type: 'text', text: JSON.stringify({ count: items.length, items }, null, 2) }],
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
