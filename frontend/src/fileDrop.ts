import { ref } from 'vue';

export function useFileDrop(accept: (files: File[]) => void) {
  const active = ref(false);
  let depth = 0;
  const isFileDrag = (event: DragEvent) => event.dataTransfer?.types.includes('Files');
  const reset = () => { depth = 0; active.value = false; };

  return {
    active,
    reset,
    events: {
      dragenter(event: DragEvent) {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        depth += 1;
        active.value = true;
      },
      dragover(event: DragEvent) {
        if (!isFileDrag(event)) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      },
      dragleave() {
        if (--depth <= 0) reset();
      },
      drop(event: DragEvent) {
        event.preventDefault();
        reset();
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length) accept(files);
      },
    },
  };
}
