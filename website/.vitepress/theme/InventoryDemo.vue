<script setup>
import { ref, computed } from 'vue'
import { useData } from 'vitepress'

const { lang } = useData()
const ru = computed(() => lang.value.startsWith('ru'))
const names = computed(() => ru.value
  ? ['Свободно', 'Аптечка', 'Вода', 'Рация', 'Фонарь', 'Ключ', 'Карта']
  : ['Empty', 'First aid', 'Water', 'Radio', 'Torch', 'Key', 'Map'])
const icons = [
  '', 'M3 7h18v13H3z M9 7V4h6v3 M12 11v5m-2.5-2.5h5',
  'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z M9 15q0 3 3 3',
  'M6 7h12v15H6z M8 7V2 M10 11h4m-4 4h4m-4 3h4',
  'M5 3h14v4l-4 5v9H9v-9L5 7z M5 7h14m-7 7v2',
  'M13 11a5 5 0 1 0-2 2l8 8 3-3-3-3-2 1-1-2 1-1z M7 7h.5',
  'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',
]
const colors = ['', '#ff9793', '#84c5ff', '#79e9c2', '#ffd47c', '#d2afff', '#bddf99']
const initial = () => Array.from({length: 100}, (_, i) => i < 6 ? i + 1 : 0)
const slots = ref(initial())
const selected = ref(-1)
const target = ref(-1)
const revision = ref(0)
const dialog = ref()
const catalog = ref()
const prices = [0, 100, 25, 200, 125, 75, 50]
const wallet = ref(500)
const careers = ref(false)
const job = ref(0)
const preview = ref(0)
const employment = ref()
const salaries = [0, 60, 90, 120]
const roles = computed(() => ru.value ? ['Житель', 'Курьер', 'Медик', 'Офицер'] : ['Resident', 'Courier', 'Medic', 'Officer'])
const symbols = [
  'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',
  'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4M12 11v10M8 5l9 4v4',
  'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  'M12 2l9 4v5q0 7-9 11Q3 18 3 11V6z M8 12l3 3 5-6',
]
function startJob() {
  job.value = preview.value
  revision.value++
  employment.value.close()
}
function advance() {
  if (!salaries[job.value] || wallet.value >= 65535) return
  wallet.value = Math.min(65535, wallet.value + salaries[job.value])
  revision.value++
}
const product = ref(0)
const destination = ref(-1)
const free = computed(() => slots.value.indexOf(0))
function openShop(i) {
  if (i < 0 || slots.value[i]) return
  destination.value = i
  product.value = 0
  selected.value = -1
  catalog.value.showModal()
}
function buy() {
  const item = product.value
  const i = destination.value
  if (!item || wallet.value < prices[item] || i < 0 || slots.value[i]) return
  wallet.value -= prices[item]
  slots.value[i] = item
  revision.value++
  catalog.value.close()
}
let dragging = -1
function commit() {
  const a = selected.value, b = target.value
  if (a < 0 || b < 0) return
  const item = slots.value[a]
  slots.value[a] = slots.value[b]
  slots.value[b] = item
  revision.value++
  selected.value = target.value = -1
  dialog.value.close()
}
function choose(i) {
  if (selected.value === i) selected.value = -1
  else if (selected.value < 0) selected.value = slots.value[i] ? i : -1
  else {
    target.value = i
    if (slots.value[i]) dialog.value.showModal()
    else commit()
  }
}
function drop(i) {
  if (dragging < 0) return
  selected.value = dragging
  dragging = -1
  choose(i)
}
function reset() {
  slots.value = initial()
  careers.value = false
  job.value = preview.value = 0
  wallet.value = 500
  revision.value = 0
  dragging = selected.value = target.value = -1
}
</script>

<template>
  <section class="bag" :aria-label="ru ? 'Инвентарь' : 'Inventory'">
    <header>
      <strong
        >F4 · {{ roles[job] }} <small>{{ slots.filter(Boolean).length }} / 100</small></strong
      >
      <button class="tabs" @click="careers = !careers; preview = job; selected = -1">
        {{ careers ? (ru ? 'Инвентарь' : 'Inventory') : (ru ? 'Профессии' : 'Jobs') }}
      </button>
      <button class="shop" :disabled="free < 0" @click="openShop(free)">
        {{ ru ? 'Магазин' : 'Shop' }} · {{ wallet }} ₽
      </button>
      <button @click="reset">↺ {{ ru ? 'Сначала' : 'Reset' }}</button>
    </header>
    <div v-if="careers" class="career">
      <div class="choices">
        <button v-for="(role, id) in roles" :key="id" :class="{chosen: preview === id}" @click="preview = id">
          <strong>{{ role }}</strong> <span v-if="id === job">✓</span>
          <small
            >{{ salaries[id] ? '+' + salaries[id] + (ru ? ' ₽ / мин' : ' ₽ / min') : (ru ? 'Без зарплаты' : 'Unpaid') }}</small
          >
        </button>
      </div>
      <div class="badge" :style="{color: ['#acb8cc','#ffc268','#79e9c2','#89b4ff'][preview]}">
        <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="50" cy="50" r="48" stroke-dasharray="1 4" />
          <circle cx="50" cy="50" r="42" stroke-opacity=".35" />
          <path
            :d="symbols[preview]"
            transform="translate(20 20) scale(2.5)"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <strong>{{ roles[preview] }}</strong>
        <button v-if="preview !== job" class="apply" @click="employment.showModal()">
          {{ ru ? 'Выбрать' : 'Apply' }}
        </button>
        <button v-else class="advance" :disabled="!job || wallet === 65535" @click="advance">
          {{ ru ? '+1 минута' : '+1 minute' }}
        </button>
      </div>
    </div>
    <dialog ref="employment" :aria-label="roles[preview]">
      <strong>{{ roles[preview] }}</strong>
      <div>{{ ru ? 'Зарплата за минуту' : 'Pay per minute' }} · {{ salaries[preview] }} ₽</div>
      <button autofocus @click="employment.close()">{{ ru ? 'Отмена' : 'Cancel' }}</button>
      <button class="accept" @click="startJob">{{ ru ? 'Подтвердить' : 'Confirm' }}</button>
    </dialog>
    <div v-show="!careers" class="slots">
      <button
        v-for="(id, i) of slots"
        :key="i"
        :title="names[id]"
        :aria-label="(i+1)+' · '+names[id]"
        :aria-pressed="selected === i"
        :style="{color: colors[id]}"
        :draggable="!!id"
        @contextmenu.prevent="openShop(i)"
        @dragstart="dragging = i; $event.dataTransfer.setData('text/plain', String(i))"
        @dragend="dragging = -1"
        @dragover.prevent
        @drop.prevent="drop(i)"
        @click="choose(i)"
      >
        <span>{{ i+1 }}</span>
        <svg
          v-if="id"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="icons[id]" />
        </svg>
      </button>
    </div>
    <footer aria-live="polite">
      <span v-if="careers">{{ ru ? 'Баланс' : 'Balance' }} · {{ wallet }} ₽</span>
      <span v-else>{{ selected >= 0 ? names[slots[selected]] + (ru ? ' → выберите слот' : ' → pick a slot')
        : (ru ? 'Выберите предмет' : 'Select an item') }}</span>
      <small>{{ ru ? 'Версия' : 'Revision' }} {{ revision }}</small>
    </footer>
    <dialog class="catalog" ref="catalog" :aria-label="ru ? 'Магазин' : 'Shop'">
      <header>
        <strong>{{ ru ? 'Магазин' : 'Shop' }} · {{ wallet }} ₽</strong>
        <button @click="catalog.close()" :aria-label="ru ? 'Закрыть' : 'Close'">×</button>
      </header>
      <div v-if="!product" class="goods">
        <button v-for="i in 6" :key="i" :disabled="prices[i] > wallet" @click="product = i">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            :stroke="colors[i]"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="icons[i]" />
          </svg>
          {{ names[i] }} <b>{{ prices[i] }} ₽</b>
        </button>
      </div>
      <template v-else>
        <div>
          {{ names[product] }} · {{ prices[product] }} ₽ → {{ ru ? 'слот' : 'slot' }} {{ destination + 1 }}
          <br />{{ ru ? 'Остаток' : 'Remaining' }} · {{ wallet - prices[product] }} ₽
        </div>
        <button @click="product = 0">{{ ru ? 'Назад' : 'Back' }}</button>
        <button class="accept" @click="buy">{{ ru ? 'Купить' : 'Buy' }}</button>
      </template>
    </dialog>
    <dialog ref="dialog" :aria-label="ru ? 'Обмен' : 'Swap'" @close="target = -1">
      <strong>{{ ru ? 'Обменять предметы местами?' : 'Swap these items?' }}</strong>
      <div>{{ names[slots[selected]] }} ↔ {{ names[slots[target]] }}</div>
      <button autofocus @click="dialog.close()">{{ ru ? 'Отмена' : 'Cancel' }}</button>
      <button class="accept" @click="commit">{{ ru ? 'Обменять' : 'Swap' }}</button>
    </dialog>
  </section>
</template>

<style scoped>
.bag, dialog { color:#f1f5ff; background:#151922; padding:16px; border-radius:16px; font-size:14px }
.bag { margin:20px 0 }
header, footer { display:flex; align-items:center; justify-content:space-between; gap:5px }
small { color:#b3bed1; font:12px monospace }
header small { margin-left:6px }
.slots { display:grid; grid-template-columns:repeat(10,1fr); gap:4px; margin:14px 0; overflow:auto; scrollbar-width:thin; scrollbar-color:#596679 #151922 }
button { background:#2a3241; color:#e4ecfc; border-radius:7px; padding:4px 12px }
.slots button { position:relative; aspect-ratio:1; padding:0; background:#202633; min-width:0 }
.slots button[draggable=true] { background:#303948; cursor:grab }
button:hover, .slots button:hover { background:#394659 }
button:focus-visible, .slots button[aria-pressed=true] { outline:2px solid #7ae9cb; outline-offset:-2px }
.slots span { position:absolute; top:3px; left:5px; font:10px monospace; color:#a2afc5 }
svg { width:48%; margin:8px auto 0; pointer-events:none }
dialog { margin:auto; border:1px solid #485267; max-width:90vw }
dialog::backdrop { background:#070b14ad }
dialog div { margin:10px 0 18px }
.accept { background:#82e7c7; color:#101821; margin-left:8px }
.catalog { width:330px }
.goods { display:grid; gap:6px; margin-bottom:0 }
.goods button { display:flex; gap:10px; align-items:center; padding:9px 12px }
.goods svg { width:22px; margin:0 }
.goods b { margin-left:auto; font-variant-numeric:tabular-nums }
button:disabled { opacity:.45; cursor:default }
.career { display:grid; grid-template-columns: 2fr 3fr; gap:12px; margin:16px 0 }
.choices { display:grid; gap:8px }
.choices button { text-align:left; padding:12px 16px }
.choices span { float:right; color:#79e9c2 }
.choices small { display:block; margin-top:4px }
.chosen { box-shadow:inset 0 0 0 1px #79e9c2; background:#243c40 }
.badge { display:flex; flex-direction:column; justify-content:center; align-items:center; gap:18px; border-radius:12px;
  background: radial-gradient(ellipse at 50% 34%, #324255, #202938 70%) }
.badge svg { width:46%; margin:0 }
.badge strong { font-size:21px }
.badge button { background:#80e7c7; color:#101821; font-weight:600; padding:6px 18px }
.tabs { margin-left:auto }
.shop { color:#82e7c7 }
@media(max-width:600px) {
  .slots { grid-template-columns:repeat(5,1fr); max-height:310px }
  header { flex-wrap:wrap }
  .bag > header strong { width:100% }
  .tabs { margin-left:0 }
  .bag > header button { padding:5px 7px }
  .choices button { padding:8px }
  .career { gap:6px; grid-template-columns: 1fr 1.2fr }
  .badge svg { width:70% }
  .badge button { padding:6px 10px }
  .bag { padding:10px; font-size:13px }
  small { font-size:11px }
}
</style>
