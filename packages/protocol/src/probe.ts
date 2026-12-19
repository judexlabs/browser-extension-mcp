export * from './page-state.ts';

export * from './probe/index.ts';

export * from './probe/tech-stack.ts';

export * from './theme-patch.ts';

export interface ProbeState {
  active: boolean;
  pinned: boolean;
  targetSelector: string | null;
}

export function createIdleProbeState() {
  return {
    active: false,
    pinned: false,
    targetSelector: null,
  } satisfies ProbeState;
}
