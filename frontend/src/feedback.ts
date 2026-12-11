import { ref, shallowRef } from 'vue';

type Tone = 'success' | 'warning' | 'error';
export const toasts = ref<{ id: number; message: string; tone: Tone }[]>([]);
let toastId = 0;

export function dismissToast(id: number) {
  toasts.value = toasts.value.filter(toast => toast.id !== id);
}

export function notify(message: string, tone: Tone = 'success') {
  const id = ++toastId;
  toasts.value.push({ id, message, tone });
  if (tone !== 'error') window.setTimeout(() => dismissToast(id), tone === 'success' ? 3600 : 6500);
}

interface Confirmation {
  title: string;
  message: string;
  action: string;
  resolve: (accepted: boolean) => void;
}

export const confirmation = shallowRef<Confirmation | null>(null);

export function confirmAction(title: string, message: string, action: string) {
  if (confirmation.value) return Promise.resolve(false);
  return new Promise<boolean>(resolve => {
    confirmation.value = { title, message, action, resolve };
  });
}

export function answerConfirmation(accepted: boolean) {
  const pending = confirmation.value;
  confirmation.value = null;
  pending?.resolve(accepted);
}
