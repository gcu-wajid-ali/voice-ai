/**
 * Turn tool JSON / long answers into a short line suitable for browser TTS.
 */
export function toSpeakable(options: {
  status: 'ok' | 'refused' | 'error';
  intent?: string;
  toolName?: string;
  answer: string;
}): string {
  const { status, toolName, answer } = options;

  if (status === 'refused') {
    return clip(answer || 'I cannot help with that request.', 220);
  }
  if (status === 'error') {
    return clip(answer || 'Something went wrong.', 220);
  }

  if (toolName === 'get_component_api') {
    const parsed = tryJson(answer);
    if (parsed && typeof parsed.name === 'string' && Array.isArray(parsed.props)) {
      const props = parsed.props
        .map((prop) => (prop && typeof prop === 'object' && 'name' in prop ? String((prop as { name: string }).name) : null))
        .filter(Boolean)
        .slice(0, 6);
      const list = props.length ? props.join(', ') : 'its documented props';
      return `${parsed.name} accepts ${list}.`;
    }
  }

  if (toolName === 'generate_usage') {
    const parsed = tryJson(answer);
    if (parsed && typeof parsed.name === 'string') {
      return `Here is a usage example for ${parsed.name}. Check the screen for the code snippet.`;
    }
    return 'Here is a usage example. Check the screen for the code snippet.';
  }

  if (toolName === 'list_components') {
    const parsed = tryJson(answer);
    const count = typeof parsed?.count === 'number' ? parsed.count : undefined;
    if (count != null) {
      return `I found ${count} components in the catalog.`;
    }
    return 'Here are the available components. Check the screen for the full list.';
  }

  if (toolName === 'search_tokens') {
    const parsed = tryJson(answer);
    const count = typeof parsed?.count === 'number' ? parsed.count : undefined;
    if (count != null) {
      return `I found ${count} matching design tokens.`;
    }
    return 'Here are the matching design tokens.';
  }

  return clip(stripCode(answer) || 'Done.', 220);
}

function tryJson(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text) as unknown;
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function stripCode(text: string): string {
  return text.replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim();
}

function clip(text: string, max: number): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length > max ? `${compact.slice(0, max - 1)}…` : compact;
}
