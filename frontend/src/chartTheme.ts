// ECharts needs resolved colors for its SVG painter and interpolated heatmap.
export function chartTheme() {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue('--' + name).trim();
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
