import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface CatalogProp {
  name: string;
  type: string;
  required: boolean;
}

export interface CatalogComponent {
  name: string;
  description: string;
  props: CatalogProp[];
  example: string;
}

export interface CatalogToken {
  path: string;
  value: string;
}

export interface Catalog {
  name: string;
  version: string;
  description: string;
  components: CatalogComponent[];
  tokens: CatalogToken[];
}

function resolveCatalogPath(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, 'data', 'catalog.json'),
    join(here, '..', 'data', 'catalog.json'),
  ];
  for (const candidate of candidates) {
    try {
      readFileSync(candidate, 'utf8');
      return candidate;
    } catch {
      // try next
    }
  }
  throw new Error('catalog.json not found');
}

export function loadCatalog(): Catalog {
  return JSON.parse(readFileSync(resolveCatalogPath(), 'utf8')) as Catalog;
}

export function findComponent(catalog: Catalog, name: string): CatalogComponent | undefined {
  const needle = name.trim().toLowerCase();
  return catalog.components.find((item) => item.name.toLowerCase() === needle);
}

export function searchTokens(catalog: Catalog, query: string, limit = 20): CatalogToken[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return catalog.tokens.slice(0, limit);
  return catalog.tokens
    .filter(
      (token) =>
        token.path.toLowerCase().includes(needle) ||
        token.value.toLowerCase().includes(needle),
    )
    .slice(0, limit);
}
