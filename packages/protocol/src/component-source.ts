export type ComponentFramework = 'react' | 'vue' | 'svelte' | 'astro' | 'custom-element';

export interface ComponentSourceHint {
  framework: ComponentFramework;
  componentName: string;
  componentChain: string[];
  filePath?: string;
  line?: number;
  column?: number;
  sourceConfidence: 'exact' | 'inferred';
}
