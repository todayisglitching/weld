<script>
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'

export default {
  components: { BaseLayout: DefaultTheme.Layout },
  setup() { return { lang: useData().lang } },
  data() { return { category: 'all', selected: 0, saved: new Set(), notice: '', query: '', stress: false, scroll: 0, compact: false } },
  mounted() {
    this.media = window.matchMedia('(max-width: 520px)')
    this.syncWidth()
    this.media.addEventListener('change', this.syncWidth)
  },
  beforeUnmount() { clearTimeout(this.timer); this.media.removeEventListener('change', this.syncWidth) },
  methods: {
    toggleFavorite() {
      if (this.isSaved) {
        this.saved.delete(this.key)
        this.notice = this.ru ? 'Удалено из избранного' : 'Removed from favorites'
      } else {
        this.saved.add(this.key)
        this.notice = this.ru ? 'Добавлено в избранное' : 'Added to favorites'
      }
      clearTimeout(this.timer)
      this.timer = setTimeout(() => { this.notice = '' }, 1800)
      if (this.category === 'saved') this.resetScroll()
    },
    syncWidth() { this.compact = this.media.matches },
    resetScroll() {
      this.scroll = 0
      if (this.$refs.grid) this.$refs.grid.scrollTop = 0
    },
  },
  watch: {
    category: 'resetScroll', query: 'resetScroll', compact: 'resetScroll',
    stress() {
      this.selected = 0
      this.query = ''
      this.category = 'all'
      this.notice = ''
      this.resetScroll()
    }
  },
  computed: {
    ru() { return this.lang === 'ru' },
    key() { return this.jobs[this.selected].key },
    isSaved() { return this.saved.has(this.key) },
    names() {
      return this.ru
        ? ['Медик', 'Полицейский', 'Механик', 'Повар', 'Курьер', 'Инженер',
           'Врач', 'Пожарный', 'Водитель', 'Фермер', 'Охранник', 'Бариста',
           'Фельдшер', 'Спасатель', 'Строитель', 'Продавец', 'Рыбак', 'Юрист']
        : ['Medic', 'Police officer', 'Mechanic', 'Cook', 'Courier', 'Engineer',
           'Doctor', 'Firefighter', 'Driver', 'Farmer', 'Guard', 'Barista',
           'Paramedic', 'Rescuer', 'Builder', 'Vendor', 'Fisher', 'Lawyer']
    },
    jobs() {
      return Array.from({ length: this.stress ? 1500 : this.names.length }, (_, id) => ({
        id, key: (this.stress ? 'stress-' : 'normal-') + id, label: this.names[id % this.names.length] + (this.stress ? ' #' + (id + 1) : ''),
      }))
    },
    results() {
      const term = this.query.toLowerCase()
      return this.jobs.filter(job => {
        if (this.category === 'services' && job.id % 6 >= 2) return false
        if (this.category === 'saved' && !this.saved.has(job.key)) return false
        return job.label.toLowerCase().includes(term)
      })
    },
    grid() {
      const columns = this.compact ? 2 : 3
      const step = this.compact ? 54 : 77
      const first = Math.floor(this.scroll / step)
      const rows = this.compact ? 3 : 2
      const total = Math.ceil(this.results.length / columns)
      return {
        cells: this.results.slice(first * columns, (first + rows + 1) * columns),
        height: Math.max(0, total * step - 10) + 'px',
        top: first * step + 'px',
      }
    }
  }
}
</script>

<template>
  <BaseLayout>
    <template #home-hero-image>
      <section class="demo" aria-label="weld_jobs">
        <div class="caption">
          <code>› {{ stress ? 'weld_jobs_stress' : 'weld_jobs' }}</code>
          <label><input type="checkbox" v-model="stress" /> {{ ru ? '1 500 записей' : '1,500 jobs' }}</label>
        </div>
        <div class="heading">
          <strong>{{ ru ? 'Профессии' : 'Jobs' }}</strong>
          <input
            type="search"
            v-model="query"
            :placeholder="ru ? 'Поиск' : 'Search'"
            :aria-label="ru ? 'Поиск профессии' : 'Search jobs'"
          />
          <button :aria-pressed="category === 'all'" @click="category = 'all'">
            {{ ru ? 'Все' : 'All' }}
          </button>
          <button :aria-pressed="category === 'services'" @click="category = 'services'">
            {{ ru ? 'Службы' : 'Services' }}
          </button>
          <button :aria-pressed="category === 'saved'" @click="category = 'saved'">
            {{ ru ? 'Избранное' : 'Favorites' }}
          </button>
        </div>
        <div class="viewport" ref="grid" tabindex="0" @scroll="scroll = $event.target.scrollTop">
          <div class="cards" :style="{ height: grid.height, paddingTop: grid.top }">
            <button
              v-for="job in grid.cells"
              :key="job.id"
              :aria-pressed="selected === job.id"
              @click="selected = job.id"
            >
              {{ job.label }}
            </button>
          </div>
          <p v-if="!results.length">{{ ru ? 'Ничего не найдено' : 'No matches' }}</p>
        </div>
        <div class="summary" aria-live="polite">
          <span>{{ ru ? 'Выбор' : 'Selected' }} &nbsp;/&nbsp; {{ jobs[selected].label }}</span>
          <span>{{ ru ? 'Найдено' : 'Results' }} {{ results.length }}</span>
        </div>
        <div class="footer">
          <div class="feedback">
            <small v-show="!notice">{{ ru ? 'Веб-пример' : 'Web demo' }}</small>
            <Transition name="fade"
              ><div v-if="notice" class="notice" role="status">{{ notice }}</div></Transition
            >
          </div>
          <button class="save" :aria-pressed="isSaved" @click="toggleFavorite">
            {{ isSaved ? (ru ? 'Убрать' : 'Remove') : (ru ? 'В избранное' : 'Save favorite') }}
          </button>
        </div>
      </section>
    </template>
  </BaseLayout>
</template>

<style scoped>
.demo {
  position: relative; width: 100%; padding: 22px; background: #101216; color: #b6c1ce;
  font-size: 14px; border: 1px solid #343b46; border-radius: 16px;
  box-shadow: 0 20px 50px #12243526;
}
.caption, .heading { display: flex; align-items: center; gap: 8px; }
.caption { justify-content: space-between; font-size: 13px; padding-bottom: 14px; border-bottom: 1px solid #343b46; }
code { color: #64e7c7; }
label { cursor: pointer; display: flex; align-items: center; gap: 6px; }
input { accent-color: #64e7c7; }
input[type=search] { flex: 1; min-width: 0; padding: 5px 9px; color: white; border: 1px solid #495569; border-radius: 7px; }
input:focus-visible, .viewport:focus-visible { outline: 2px solid #64e7c7; }
.summary { display: flex; justify-content: space-between; gap: 6px; font-size: 13px; }
.footer { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; }
.feedback { flex: 1; text-align: left; }
.notice { color: #64e7c7; font-size: 13px; line-height: 1.3; }
.save { margin-left: 6px; flex-shrink: 0; }
@media (prefers-reduced-motion: no-preference) {
  button { transition: background-color .12s ease-out; }
  .fade-enter-active, .fade-leave-active { transition: opacity .16s, translate .16s; }
  .fade-enter-from, .fade-leave-to { opacity: 0; translate: 0 8px; }
}
strong { font-size: 16px; color: #f1f4f8; }
.heading { margin: 16px 0; flex-wrap: wrap; }
.heading input { flex-basis: 95px; }
.heading button { padding-inline: 8px; }
button { padding: 6px 12px; font-weight: 500; background: #21252d; color: #f1f4f8; border-radius: 8px; }
button:hover { background: #343b46; }
button[aria-pressed=true] { background: #365bbe; }
button:focus-visible { outline: 2px solid #64e7c7; outline-offset: 2px; }
.viewport { height: 144px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #647083 #101216; margin-bottom: 16px; }
.cards button { font-size: 13px; padding: 2px; overflow-wrap: anywhere; line-height: 1.25; }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; grid-auto-rows: 67px; }

@media (max-width: 520px) {
  .demo { padding: 14px; font-size: 13px; }
  strong { display: none; }
  .viewport { height: 152px; }
  .caption, .summary { font-size: 11px; }
  .heading { margin: 12px 0; }
  .heading input { flex-basis: 100%; }
  .heading button { flex: 1; }
  button { padding: 4px 7px; }
  .cards { grid-template-columns: repeat(2, 1fr); grid-auto-rows: 44px; }
}
</style>
