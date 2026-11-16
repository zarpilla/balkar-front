<script setup lang="ts">
import { Api } from '@/service/api'
import { computed, ref } from 'vue'

const props = defineProps<{ uid: string }>()

// Same rule as the server: any address in the pasted text (lines, commas, "Name <email>"…).
const EMAIL = /[^\s<>(),;:"'[\]]+@[^\s<>(),;:"'[\]]+\.[A-Za-z]{2,}/g

const text = ref('')
const confirming = ref(false)
const sending = ref(false)
const sendError = ref(false)
const results = ref<{ email: string; status: string }[]>([])

const emails = computed(() => [
  ...new Set((text.value.match(EMAIL) || []).map((e) => e.toLowerCase()))
])

const askConfirm = () => {
  sendError.value = false
  if (emails.value.length) confirming.value = true
}

const send = async () => {
  sending.value = true
  sendError.value = false
  try {
    const response = await Api.learningSpaces.adminEnroll(props.uid, emails.value.join('\n'))
    results.value = response.data?.results || []
    text.value = ''
    confirming.value = false
  } catch (e) {
    console.error('Error enrolling', e)
    sendError.value = true
  }
  sending.value = false
}

const statusClass = (status: string) =>
  status === 'enrolled' ? 'text-success' : status === 'pre-enrolled' ? 'text-primary' : 'text-muted'
</script>

<template>
  <div class="admin-enroll">
    <h4 class="mb-3">{{ $t('admin-tab-enroll') }}</h4>
    <div class="card mb-5">
      <div class="card-body">
        <p class="small text-muted">{{ $t('admin-enroll-help') }}</p>
        <label class="form-label fw-bold" for="enroll-emails">{{ $t('admin-enroll-emails') }}</label>
        <textarea
          id="enroll-emails"
          v-model="text"
          class="form-control mb-2"
          rows="8"
          placeholder="ana@example.org&#10;joan@example.org"
          :disabled="confirming || sending"
        ></textarea>
        <div class="small text-muted mb-3">
          {{ $t('admin-enroll-found', { count: emails.length }) }}
        </div>

        <button
          v-if="!confirming"
          type="button"
          class="btn btn-primary btn-medium"
          :disabled="!emails.length"
          @click="askConfirm"
        >
          {{ $t('admin-enroll-submit') }}
        </button>
        <div v-else class="alert alert-warning mb-0">
          <p class="mb-3">{{ $t('admin-enroll-confirm', { count: emails.length }) }}</p>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-primary btn-medium" :disabled="sending" @click="send">
              {{ sending ? $t('admin-loading') : $t('admin-enroll-submit') }}
            </button>
            <button
              type="button"
              class="btn btn-tertiary btn-medium"
              :disabled="sending"
              @click="confirming = false"
            >
              {{ $t('admin-cancel') }}
            </button>
          </div>
        </div>
        <div v-if="sendError" class="small text-danger mt-2">{{ $t('admin-error-saving') }}</div>
      </div>
    </div>

    <template v-if="results.length">
      <h4 class="mb-3">{{ $t('admin-enroll-results') }}</h4>
      <div class="table-responsive mb-5">
        <table class="table">
          <tbody>
            <tr v-for="result in results" :key="result.email">
              <td>{{ result.email }}</td>
              <td :class="statusClass(result.status)">
                {{ $t(`admin-enroll-status-${result.status}`) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.card {
  border: 1px solid #dee2e6;
  border-radius: 0.5rem;
}
.btn {
  width: auto;
}
</style>
