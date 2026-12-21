// Resolve tokens for ECharts and standalone SVG exports.
export function chartColor(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim();
}

export function chartTheme() {
  const token = chartColor;
  const palette = {
    series: [token('accent'), token('purple'), token('warning')],
    panel: token('panel'),
    text: token('text'),
    secondary: token('secondary'),
    grid: token('chart-grid'),
  };
  const base = {
    animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    backgroundColor: 'transparent',
    color: palette.series,
    textStyle: {color: palette.secondary, fontFamily: 'system-ui', fontSize: 12},
    tooltip: {
      trigger: 'item' as const,
      backgroundColor: palette.panel,
      borderColor: token('control-border'),
      textStyle: {color: palette.text},
      transitionDuration: 0,
      confine: true,
    },
    grid: {left: 65, right: 25, top: 30, bottom: 55},
  };
  return {base, palette};
}
