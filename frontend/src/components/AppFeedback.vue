<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-vue-next';
import { answerConfirmation, confirmation, dismissToast, toasts } from '../feedback';

const dialog = ref<HTMLDialogElement>();
const icons = { success: CheckCircle2, warning: AlertTriangle, error: AlertCircle };
watch(confirmation, async pending => {
  await nextTick();
  if (pending && !dialog.value?.open) dialog.value?.showModal();
  if (!pending && dialog.value?.open) dialog.value.close();
});
</script>

<template>
  <Teleport to="body">
    <div class="toast-stack" aria-label="操作消息">
      <div v-for="toast in toasts" :key="toast.id" class="toast" :class="toast.tone"
           :role="toast.tone === 'error' ? 'alert' : 'status'">
        <component :is="icons[toast.tone]" :size="17" aria-hidden="true" />
        <span>{{ toast.message }}</span>
        <button type="button" aria-label="关闭消息" @click="dismissToast(toast.id)"><X :size="16" /></button>
      </div>
    </div>
    <dialog ref="dialog" class="app-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-message"
            @cancel.prevent="answerConfirmation(false)">
      <template v-if="confirmation">
        <h2 id="confirm-title">{{ confirmation.title }}</h2>
        <p id="confirm-message">{{ confirmation.message }}</p>
        <div class="dialog-actions">
          <button type="button" class="secondary" autofocus @click="answerConfirmation(false)">取消</button>
          <button type="button" class="danger-button" @click="answerConfirmation(true)">{{ confirmation.action }}</button>
        </div>
      </template>
    </dialog>
  </Teleport>
</template>
