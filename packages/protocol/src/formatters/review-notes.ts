import type { ComponentSourceHint } from '../component-source.ts';
import type { ReviewNote } from '../review-notes.ts';

function formatSourceLocation(hint: ComponentSourceHint) {
  if (hint.filePath === undefined || hint.filePath.length === 0) {
    return `${hint.componentName} (${hint.framework}, ${hint.sourceConfidence})`;
  }

  const linePart = hint.line !== undefined ? `:${hint.line}` : '';
  const columnPart = hint.line !== undefined && hint.column !== undefined ? `:${hint.column}` : '';

  return `${hint.componentName} · \`${hint.filePath}${linePart}${columnPart}\` (${hint.framework}, ${hint.sourceConfidence})`;
}

export function formatReviewNotesForAgent(notes: readonly ReviewNote[]) {
  const header = `## Review Notes (${notes.length})`;

  if (notes.length === 0) {
    return `${header}\n- None`;
  }

  const lines = [header];

  for (const note of notes) {
    const statusLabel = note.status.toUpperCase();
    const detachedBadge = note.detached ? ' [DETACHED]' : '';

    lines.push(
      `- **#${note.index} [${statusLabel}]${detachedBadge}** \`${note.id}\` (\`${note.selector}\`): ${note.note}`,
    );

    if (note.sourceHint !== undefined) {
      lines.push(`  - Source: ${formatSourceLocation(note.sourceHint)}`);
    }

    if (note.resolutionNote !== undefined && note.resolutionNote.length > 0) {
      lines.push(`  - Resolution: ${note.resolutionNote}`);
    }
  }

  return lines.join('\n');
}
