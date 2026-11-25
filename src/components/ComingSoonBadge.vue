<script setup lang="ts">
// "Coming soon" label for courses announced but not open yet (learning space
// option comingSoon), with the start date when there is one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  date?: string | null
}>()

const { locale } = useI18n()

const formattedDate = computed(() => {
  if (!props.date) return ''
  // Noon, so the day doesn't shift with the time zone
  const date = new Date(`${props.date.slice(0, 10)}T12:00:00`)
  if (isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date)
})
</script>

<template>
  <div class="coming-soon-badge">
    <span class="coming-soon-label">{{ $t('coming-soon-badge') }}</span>
    <span v-if="formattedDate" class="coming-soon-date">
      {{ $t('coming-soon-starts', { date: formattedDate }) }}
    </span>
  </div>
</template>

<style scoped>
.coming-soon-badge {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 12px;
  /* Don't inherit the title's line height inside the course banner */
  line-height: 1.5;
}
.coming-soon-label {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  /* Same colours as the secondary buttons (dark text on the theme's secondary colour) */
  background: var(--theme-secondary, #f0c05a);
  color: #000;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}
.coming-soon-date {
  font-size: 15px;
  font-weight: 500;
}
</style>
