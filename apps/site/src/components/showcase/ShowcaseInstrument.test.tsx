import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { RULE_ITEMS } from '@/data/rules';
import { SHOWCASE_DEFECTS, THEME_PRESETS } from './fixtures';
import { ShowcaseInstrument } from './ShowcaseInstrument';

afterEach(() => {
  cleanup();
});

describe('ShowcaseInstrument', () => {
  it('fixture severities match canonical RULE_ITEMS', () => {
    expect(SHOWCASE_DEFECTS).toHaveLength(4);

    let vetoCount = 0;
    let warnCount = 0;

    for (const defect of SHOWCASE_DEFECTS) {
      const canonical = RULE_ITEMS.find((rule) => rule.id === defect.id);

      expect(canonical).toBeDefined();
      expect(defect.severity).toBe(canonical?.severity);
      expect(defect.standardUrl).toBe(canonical?.standards[0]?.url);

      if (defect.severity === 'veto') {
        vetoCount += 1;
      } else {
        warnCount += 1;
      }
    }

    expect(vetoCount).toBe(3);
    expect(warnCount).toBe(1);
  });

  it('defaults to 01 Inquest with completed verdict and contained viewport', () => {
    render(<ShowcaseInstrument prefersReducedMotion={true} />);

    expect(screen.getByRole('tab', { name: '01 Inquest' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByText('localhost:3000/checkout')).toBeTruthy();
    expect(screen.getByText(/3 VETO/)).toBeTruthy();
    expect(screen.getByText(/1 WARN/)).toBeTruthy();
    expect(screen.getByText(/22 rules/)).toBeTruthy();

    const viewport = screen.getByTestId('mock-checkout-viewport');

    expect(viewport.className).toContain('overflow-hidden');
    expect(viewport.getAttribute('data-fixed')).toBe('false');
  });

  it('Inquest Clear hides overlays and Re-run restores them immediately under reduced motion', () => {
    render(<ShowcaseInstrument prefersReducedMotion={true} />);

    const viewport = screen.getByTestId('mock-checkout-viewport');

    expect(within(viewport).getAllByTestId(/^defect-overlay-/)).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(within(viewport).queryAllByTestId(/^defect-overlay-/)).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Run Inquest' }));
    expect(within(viewport).getAllByTestId(/^defect-overlay-/)).toHaveLength(4);
  });

  it('Inquest clicking a finding focuses its corresponding target overlay', () => {
    render(<ShowcaseInstrument prefersReducedMotion={true} />);

    const panel = screen.getByRole('complementary', { name: 'Inquest findings panel' });
    const findingButton = within(panel).getByRole('button', {
      name: /layout\/silent-text-clipping/,
    });

    fireEvent.click(findingButton);
    expect(screen.getByTestId('defect-overlay-clipping').getAttribute('data-focused')).toBe('true');
    expect(screen.getByTestId('defect-overlay-overflow').getAttribute('data-focused')).toBe(
      'false',
    );
  });

  it('02 Probe pins target on click and displays box model and spacing diagnostics', () => {
    render(<ShowcaseInstrument initialMode="probe" prefersReducedMotion={true} />);

    const taxTarget = screen.getByTestId('probe-target-probe-tax-note');

    fireEvent.click(taxTarget);
    expect(taxTarget.getAttribute('aria-pressed')).toBe('true');

    const sidePanel = screen.getByTestId('probe-side-panel');

    expect(within(sidePanel).getByText(/2\.85:1 · WARN/)).toBeTruthy();
  });

  it('03 Theme switches presets, toggles Compare Original, and exposes :root CSS', () => {
    render(<ShowcaseInstrument initialMode="theme" prefersReducedMotion={true} />);

    const paperPreset = THEME_PRESETS.find((preset) => preset.id === 'editorial-paper');
    const viewport = screen.getByTestId('mock-checkout-viewport');

    fireEvent.click(screen.getByRole('button', { name: /Editorial Paper/ }));
    expect(viewport.getAttribute('data-theme-preset')).toBe('editorial-paper');
    expect(viewport.style.getPropertyValue('--mc-bg')).toBe(paperPreset?.cssVars['--mc-bg']);

    fireEvent.click(screen.getByRole('button', { name: 'Compare Original' }));
    expect(viewport.getAttribute('data-comparing-original')).toBe('true');
    expect(viewport.getAttribute('data-theme-preset')).toBe('obsidian-meridian');
  });

  it('04 MCP Loop steps through inspect, patch, and verified 0 VETO state', () => {
    render(<ShowcaseInstrument initialMode="mcp" prefersReducedMotion={true} />);

    fireEvent.click(screen.getByRole('button', { name: /02 Patch/ }));
    expect(screen.getByText(/4 rules patched/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /03 Verify/ }));
    expect(screen.getByTestId('mcp-verdict').textContent).toBe('0 VETO · 0 WARN · VERIFIED');
  });

  it('uses mobile-wrapping Base UI TabsList and switches all 4 modes in ZH-CN', () => {
    render(<ShowcaseInstrument locale="zh-cn" prefersReducedMotion={true} />);

    const tabList = screen.getByRole('tablist', { name: 'Inquest 扩展模式' });

    expect(tabList.className).toContain('flex-wrap');
    fireEvent.click(screen.getByRole('tab', { name: '04 MCP 闭环' }));
    fireEvent.click(screen.getByRole('button', { name: /03 验证/ }));
    expect(screen.getByTestId('mcp-verdict').textContent).toBe('0 阻断 · 0 警告 · 已验证');
  });
});
