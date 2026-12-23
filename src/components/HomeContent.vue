<script setup lang="ts">
// Content of the home page: the lesson chosen in Administration → Home lesson
// (texts, images, videos, sliders…). Nothing is shown when none is chosen.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import SpaceContent from '@/components/SpaceContent.vue'
import { Api } from '@/service/api'

const emit = defineEmits<{ (e: 'loaded', hasContent: boolean): void }>()

const locale = useI18n().locale
const lesson = ref<any>(null)

const load = async () => {
  try {
    const { data } = await Api.site.home(locale.value)
    lesson.value = data?.lesson?.content?.length ? data.lesson : null
  } catch (e) {
    // Older backends have no /site-home
    lesson.value = null
  }
  emit('loaded', !!lesson.value)
}

watch(locale, load, { immediate: true })
</script>

<template>
  <section v-if="lesson" class="home-content">
    <div class="container">
      <h1 v-if="lesson.title" class="home-content__title">{{ lesson.title }}</h1>
      <SpaceContent :content="lesson.content" title-as="h2" />
    </div>
  </section>
</template>

<style scoped>
.home-content {
  padding: 2rem 0.75rem 0;
}
.home-content__title {
  margin-bottom: 1.5rem;
}
</style>
