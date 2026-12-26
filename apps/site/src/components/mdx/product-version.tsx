import { resolveProductVersion } from '@/lib/upstream-markdown';

export interface ProductVersionProps {
  readonly product: 'inquest';
  readonly artifact?: 'mcp' | 'extension' | 'liveChrome';
}

export function ProductVersion({ product, artifact }: ProductVersionProps) {
  const version = resolveProductVersion(product, artifact);

  return <span className="tabular-nums">{version}</span>;
}
