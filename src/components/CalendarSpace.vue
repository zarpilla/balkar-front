<script setup lang="ts">
/**
 * Calendar tab of a course (learning space option showCalendar): the community
 * events as a month calendar or as a list. ?event=<uid> opens an event, so its
 * link can be shared.
 */
import { Api } from '@/service/api'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import VueMarkdown from 'vue-markdown-render'
import LearningSpaceHeader from '@/components/LearningSpaceHeader.vue'
import LearningSpaceBanner from '@/components/LearningSpaceBanner.vue'
import LearningSpaceTheme from '@/components/LearningSpaceTheme.vue'
import { useAuthStore } from '@/stores/auth'
import { getApiBase } from '@/utils/config'
import { spaceHome } from '@/utils/space-sections'

interface CalendarEvent {
  id: number
  uid: string
  title: string
  description: string
  start: Date
  end: Date | null
  allDay: boolean
  image: { url: string; alternativeText: string; formats?: any } | null
}

const props = defineProps<{
  uid: string
}>()

const { locale } = useI18n()
const router = useRouter()
const authStore = useAuthStore()
const base = getApiBase()

const loaded = ref(false)
const space = ref<any>(null)
const events = ref<CalendarEvent[]>([])

const isMidnight = (d: Date) => d.getHours() === 0 && d.getMinutes() === 0

const load = async () => {
  const response = await Api.learningSpaces.get(props.uid, locale.value)
  space.value = response.data
  if (!space.value?.showCalendar) {
    router.replace(spaceHome(props.uid, space.value))
    return
  }
  try {
    const { data } = await Api.events.space(props.uid, locale.value)
    events.value = (data.data || []).map((e: any) => {
      const start = new Date(e.start)
      const end = e.end ? new Date(e.end) : null
      return {
        ...e,
        start,
        end,
        // Time left at 00:00 in the admin: an all-day event
        allDay: isMidnight(start) && (!end || isMidnight(end))
      }
    })
  } catch (error) {
    console.error('Could not load the calendar', error)
    events.value = []
  }
  loaded.value = true
}

load()

// --- View (calendar or list), remembered on this device ---
const view = ref<'calendar' | 'list'>(
  localStorage.getItem('calendar.view') === 'list' ? 'list' : 'calendar'
)
watch(view, (v) => localStorage.setItem('calendar.view', v))

// --- Date formatting in the interface language ---
const fmt = (options: Intl.DateTimeFormatOptions) => (d: Date) =>
  new Intl.DateTimeFormat(locale.value, options).format(d)
const formatDay = (d: Date) =>
  fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })(d)
const formatMonthShort = (d: Date) => fmt({ month: 'short' })(d).replace('.', '')
const formatTime = (d: Date) => fmt({ hour: '2-digit', minute: '2-digit' })(d)
const monthTitle = computed(() => fmt({ month: 'long', year: 'numeric' })(month.value))

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** "Monday, 3 March 2027 · 18:00 – 20:00", "3 Mar – 5 Mar", … */
const when = (e: CalendarEvent) => {
  if (e.allDay) {
    if (!e.end || sameDay(e.start, e.end)) return formatDay(e.start)
    return `${formatDay(e.start)} – ${formatDay(e.end)}`
  }
  if (!e.end) return `${formatDay(e.start)} · ${formatTime(e.start)}`
  if (sameDay(e.start, e.end)) {
    return `${formatDay(e.start)} · ${formatTime(e.start)} – ${formatTime(e.end)}`
  }
  return `${formatDay(e.start)} ${formatTime(e.start)} – ${formatDay(e.end)} ${formatTime(e.end)}`
}

// --- Month calendar (weeks start on Monday) ---
const today = new Date()
const month = ref(new Date(today.getFullYear(), today.getMonth(), 1))
const changeMonth = (delta: number) => {
  month.value = new Date(month.value.getFullYear(), month.value.getMonth() + delta, 1)
}
const goToToday = () => {
  month.value = new Date(today.getFullYear(), today.getMonth(), 1)
}

const weekdays = computed(() => {
  // 1 January 2024 was a Monday
  return Array.from({ length: 7 }, (_, i) => fmt({ weekday: 'short' })(new Date(2024, 0, 1 + i)))
})

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** Events on a day: those starting that day, and the ones lasting several days. */
const eventsOn = (day: Date) =>
  events.value.filter((e) => {
    const first = startOfDay(e.start)
    // An end at 00:00 belongs to the day before (e.g. "until midnight")
    const lastRaw = e.end && e.end > e.start ? new Date(e.end.getTime() - (isMidnight(e.end) ? 1 : 0)) : e.start
    const last = startOfDay(lastRaw)
    return day >= first && day <= last
  })

const weeks = computed(() => {
  const first = month.value
  const offset = (first.getDay() + 6) % 7
  const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - offset)
  const result: { date: Date; inMonth: boolean; isToday: boolean; events: CalendarEvent[] }[][] = []
  for (let w = 0; w < 6; w++) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + w * 7 + d)
      week.push({
        date,
        inMonth: date.getMonth() === first.getMonth(),
        isToday: sameDay(date, today),
        events: eventsOn(date)
      })
    }
    // No trailing week made only of next month's days
    if (w > 3 && !week.some((day) => day.inMonth)) break
    result.push(week)
  }
  return result
})

// --- List: upcoming first, past ones on demand ---
const now = new Date()
const isPast = (e: CalendarEvent) => (e.end || e.start) < (e.allDay ? startOfDay(now) : now)
const upcoming = computed(() => events.value.filter((e) => !isPast(e)))
const past = computed(() => events.value.filter(isPast).reverse())
const showPast = ref(false)

// --- Event detail (dialog) ---
const selected = computed(() => {
  const uid = router.currentRoute.value.query.event
  return events.value.find((e) => e.uid === uid) || null
})
const openEvent = (e: CalendarEvent) => {
  router.replace({ query: { ...router.currentRoute.value.query, event: e.uid } })
}
const closeEvent = () => {
  const query = { ...router.currentRoute.value.query }
  delete query.event
  router.replace({ query })
}
const onKey = (ev: KeyboardEvent) => {
  if (ev.key === 'Escape' && selected.value) closeEvent()
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))

// The month of an event opened from a link
watch(selected, (e) => {
  if (e) month.value = new Date(e.start.getFullYear(), e.start.getMonth(), 1)
})

const imageUrl = (e: CalendarEvent, size: 'small' | 'medium' | 'large' | null = null) => {
  if (!e.image) return ''
  const url = (size && e.image.formats?.[size]?.url) || e.image.url
  return url.startsWith('/') ? base + url : url
}

const authenticated = computed(() => !!authStore.isAuthenticated())
</script>

<template>
  <div class="learning-space mb-5" v-if="loaded && space">
    <LearningSpaceTheme :theme-styles="space.theme?.styles" />

    <LearningSpaceBanner :space="space" :base="base" :authenticated="authenticated" template="small" />

    <LearningSpaceHeader :space="space" :uid="uid" :authenticated="authenticated" selected="calendar" />

    <div class="container mt-5 calendar-space">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <h2 class="mb-0">{{ $t('calendar') }}</h2>
        <div class="btn-group" role="group" :aria-label="$t('calendar')">
          <button
            type="button"
            class="btn btn-sm"
            :class="view === 'calendar' ? 'btn-primary' : 'btn-outline-primary'"
            :aria-pressed="view === 'calendar'"
            @click="view = 'calendar'"
          >
            {{ $t('calendar-view-calendar') }}
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :class="view === 'list' ? 'btn-primary' : 'btn-outline-primary'"
            :aria-pressed="view === 'list'"
            @click="view = 'list'"
          >
            {{ $t('calendar-view-list') }}
          </button>
        </div>
      </div>

      <!-- Month calendar -->
      <div v-if="view === 'calendar'">
        <div class="d-flex align-items-center gap-2 mb-3">
          <button type="button" class="nav-button" :aria-label="$t('calendar-previous-month')" @click="changeMonth(-1)">
            <span aria-hidden="true">‹</span>
          </button>
          <button type="button" class="nav-button" :aria-label="$t('calendar-next-month')" @click="changeMonth(1)">
            <span aria-hidden="true">›</span>
          </button>
          <button type="button" class="today-button" @click="goToToday">{{ $t('calendar-today') }}</button>
          <h3 class="month-title my-0 ms-2">{{ monthTitle }}</h3>
        </div>

        <div class="month-grid" role="table" :aria-label="monthTitle">
          <div class="month-row weekdays" role="row">
            <div v-for="name in weekdays" :key="name" class="weekday" role="columnheader">{{ name }}</div>
          </div>
          <div v-for="(week, i) in weeks" :key="i" class="month-row" role="row">
            <div
              v-for="day in week"
              :key="day.date.toISOString()"
              class="day"
              :class="{ 'other-month': !day.inMonth, today: day.isToday }"
              role="cell"
            >
              <div class="day-number">{{ day.date.getDate() }}</div>
              <button
                v-for="e in day.events"
                :key="e.uid"
                type="button"
                class="event-chip"
                :title="e.title"
                @click="openEvent(e)"
              >
                <span v-if="!e.allDay && sameDay(e.start, day.date)" class="chip-time">{{ formatTime(e.start) }}</span>
                {{ e.title }}
              </button>
            </div>
          </div>
        </div>
        <p v-if="!events.length" class="mt-4 text-muted">{{ $t('calendar-no-events') }}</p>
      </div>

      <!-- List -->
      <div v-else class="row">
        <div class="col-12 col-lg-8 offset-lg-2">
          <h3 class="list-title mb-3">{{ $t('calendar-upcoming') }}</h3>
          <p v-if="!upcoming.length" class="text-muted">
            {{ events.length ? $t('calendar-no-upcoming') : $t('calendar-no-events') }}
          </p>
          <article v-for="e in upcoming" :key="e.uid" class="event-item">
            <div class="event-date" aria-hidden="true">
              <div class="event-date-day">{{ e.start.getDate() }}</div>
              <div class="event-date-month">{{ formatMonthShort(e.start) }}</div>
            </div>
            <div class="event-body">
              <h4 class="event-title">
                <button type="button" class="link-button" @click="openEvent(e)">{{ e.title }}</button>
              </h4>
              <div class="event-when">{{ when(e) }}</div>
              <img v-if="e.image" :src="imageUrl(e, 'medium')" :alt="e.image.alternativeText" class="event-image mt-3" />
              <vue-markdown
                v-if="e.description"
                class="event-description mt-3"
                :source="e.description"
                :options="{ html: true }"
                :linkify="true"
              ></vue-markdown>
            </div>
          </article>

          <div v-if="past.length" class="mt-5">
            <button type="button" class="btn btn-sm btn-outline-primary" :aria-expanded="showPast" @click="showPast = !showPast">
              {{ showPast ? $t('calendar-hide-past') : $t('calendar-show-past', { count: past.length }) }}
            </button>
            <div v-if="showPast" class="mt-4">
              <h3 class="list-title mb-3">{{ $t('calendar-past') }}</h3>
              <article v-for="e in past" :key="e.uid" class="event-item past">
                <div class="event-date" aria-hidden="true">
                  <div class="event-date-day">{{ e.start.getDate() }}</div>
                  <div class="event-date-month">{{ formatMonthShort(e.start) }}</div>
                </div>
                <div class="event-body">
                  <h4 class="event-title">
                    <button type="button" class="link-button" @click="openEvent(e)">{{ e.title }}</button>
                  </h4>
                  <div class="event-when">{{ when(e) }}</div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Event detail -->
    <Teleport to="body">
      <div v-if="selected" class="event-dialog-backdrop" @click.self="closeEvent">
        <div class="event-dialog" role="dialog" aria-modal="true" :aria-label="selected.title">
          <button type="button" class="btn-close event-dialog-close" :aria-label="$t('calendar-close')" @click="closeEvent"></button>
          <img v-if="selected.image" :src="imageUrl(selected, 'large')" :alt="selected.image.alternativeText" class="event-dialog-image" />
          <div class="p-4">
            <h3 class="event-dialog-title">{{ selected.title }}</h3>
            <div class="event-when mb-3">{{ when(selected) }}</div>
            <vue-markdown
              v-if="selected.description"
              class="event-description"
              :source="selected.description"
              :options="{ html: true }"
              :linkify="true"
            ></vue-markdown>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.month-title,
.list-title {
  font-size: 22px;
  font-weight: 700;
}
/* "desembre de 2026" → "Desembre de 2026" (capitalize would change every word) */
.month-title::first-letter {
  text-transform: uppercase;
}
.nav-button,
.today-button {
  height: 36px;
  border: 1px solid rgba(0, 0, 0, 0.25);
  background: #fff;
  color: #000;
  font-weight: 600;
  cursor: pointer;
}
.nav-button {
  width: 36px;
  border-radius: 50%;
  font-size: 20px;
  line-height: 1;
  padding: 0 0 3px;
}
.today-button {
  border-radius: 18px;
  padding: 0 14px;
  font-size: 14px;
}
.nav-button:hover,
.today-button:hover,
.nav-button:focus-visible,
.today-button:focus-visible {
  background: rgba(var(--theme-primary-rgb, 68, 176, 142), 0.15);
}

/* Month grid */
.month-grid {
  border: 1px solid rgba(0, 0, 0, 0.15);
  border-radius: 12px;
  overflow: hidden;
}
.month-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
.weekday {
  padding: 8px;
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: #555;
  background: rgba(0, 0, 0, 0.03);
  border-bottom: 1px solid rgba(0, 0, 0, 0.15);
}
.day {
  min-height: 110px;
  padding: 6px;
  border-right: 1px solid rgba(0, 0, 0, 0.08);
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.month-row .day:last-child {
  border-right: none;
}
.day.other-month {
  background: rgba(0, 0, 0, 0.025);
}
.day.other-month .day-number {
  color: #aaa;
}
.day-number {
  font-size: 14px;
  font-weight: 600;
  width: 26px;
  height: 26px;
  line-height: 26px;
  text-align: center;
  border-radius: 50%;
}
.day.today .day-number {
  background: var(--theme-primary, #44b08e);
  color: #fff;
}
.event-chip {
  display: block;
  width: 100%;
  text-align: left;
  border: none;
  border-radius: 6px;
  padding: 3px 6px;
  font-size: 13px;
  line-height: 1.3;
  background: rgba(var(--theme-primary-rgb, 68, 176, 142), 0.15);
  color: #000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.event-chip:hover,
.event-chip:focus-visible {
  background: rgba(var(--theme-primary-rgb, 68, 176, 142), 0.3);
}
.chip-time {
  font-weight: 600;
  margin-right: 2px;
}
@media (max-width: 768px) {
  .day {
    min-height: 70px;
    padding: 3px;
  }
  .weekday {
    padding: 6px 2px;
    font-size: 11px;
    text-align: center;
  }
  .event-chip {
    font-size: 11px;
    padding: 2px 3px;
  }
  .chip-time {
    display: none;
  }
}

/* List */
.event-item {
  display: flex;
  gap: 20px;
  padding: 24px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.1);
}
.event-date {
  flex: 0 0 64px;
  height: 64px;
  border-radius: 12px;
  background: var(--theme-secondary, #f0c05a);
  color: #000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.event-item.past .event-date {
  background: rgba(0, 0, 0, 0.08);
}
.event-date-day {
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
}
.event-date-month {
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
}
.event-body {
  flex: 1;
  min-width: 0;
}
.event-title {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 4px;
}
.link-button {
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.link-button:hover,
.link-button:focus-visible {
  text-decoration: underline;
}
.event-when {
  color: #555;
  font-weight: 500;
}
.event-image {
  width: 100%;
  max-height: 320px;
  object-fit: cover;
  border-radius: 12px;
}

/* Dialog */
.event-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 5vh 16px;
  overflow-y: auto;
}
.event-dialog {
  position: relative;
  width: 100%;
  max-width: 640px;
  background: #fff;
  border-radius: 16px;
  overflow: hidden;
}
.event-dialog-close {
  position: absolute;
  top: 12px;
  right: 12px;
  background-color: #fff;
  border-radius: 50%;
  padding: 10px;
  opacity: 0.9;
}
.event-dialog-image {
  width: 100%;
  max-height: 340px;
  object-fit: cover;
}
.event-dialog-title {
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 6px;
  padding-right: 32px;
}
.event-description :deep(img) {
  max-width: 100%;
}
.event-description :deep(a) {
  color: inherit;
  text-decoration: underline;
  font-weight: 600;
}
</style>
