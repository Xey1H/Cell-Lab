import { computed, ref, watch, type Ref } from 'vue';

type Position = { x: number; y: number };
type Size = { width: number; height: number };

export function useImageView(svg: Ref<SVGSVGElement | undefined>, size: Readonly<Ref<Size>>) {
  const zoom = ref(1);
  const offset = ref<Position>({ x: 0, y: 0 });
  const panLimits = computed(() => ({
    x: size.value.width * (1 - 1 / zoom.value) / 2,
    y: size.value.height * (1 - 1 / zoom.value) / 2,
  }));
  const viewBox = computed(() => {
    const { width, height } = size.value;
    return [panLimits.value.x + offset.value.x, panLimits.value.y + offset.value.y,
      width / zoom.value, height / zoom.value].join(' ');
  });

  function setOffset({ x, y }: Position) {
    const limit = panLimits.value;
    offset.value = { x: Math.max(-limit.x, Math.min(limit.x, x)), y: Math.max(-limit.y, Math.min(limit.y, y)) };
  }

  function point(event: MouseEvent, transform = svg.value?.getScreenCTM()?.inverse()) {
    return transform ? new DOMPoint(event.clientX, event.clientY).matrixTransform(transform) : null;
  }

  function wheel(event: WheelEvent) {
    if (!event.deltaY) return;
    event.preventDefault();
    const anchor = point(event);
    const previous = zoom.value;
    const next = Math.max(1, Math.min(4, previous * (event.deltaY < 0 ? 1.2 : 1 / 1.2)));
    zoom.value = next;
    if (anchor) {
      const { width, height } = size.value;
      const centerX = width / 2 + offset.value.x, centerY = height / 2 + offset.value.y;
      setOffset({
        x: anchor.x + (centerX - anchor.x) * previous / next - width / 2,
        y: anchor.y + (centerY - anchor.y) * previous / next - height / 2,
      });
    }
  }

  function panFrom(event: PointerEvent) {
    const transform = svg.value?.getScreenCTM()?.inverse();
    const start = point(event, transform);
    const original = offset.value;
    return (move: PointerEvent) => {
      const end = point(move, transform);
      if (start && end) setOffset({ x: original.x + start.x - end.x, y: original.y + start.y - end.y });
    };
  }

  function reset() { zoom.value = 1; offset.value = { x: 0, y: 0 }; }
  watch(panLimits, () => setOffset(offset.value));
  return { zoom, viewBox, point, wheel, panFrom, reset };
}
