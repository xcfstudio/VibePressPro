<template>
  <template v-if="!hasId">-</template>
  <el-tooltip
    v-else
    :disabled="inline"
    placement="top"
    :show-after="100"
    :hide-after="0"
  >
    <template #content>
      <span v-if="cached === undefined" class="ptc-loading">加载中…</span>
      <span v-else-if="cached === null">#{{ postId }}（已删除）</span>
      <span v-else>{{ cached }}</span>
    </template>
    <span
      class="post-title-cell"
      :class="{ inline, missing: cached === null }"
      @click="onClick"
      @mouseenter="onEnter"
      @mouseleave="onLeave"
    >
      <template v-if="inline && cached !== undefined">
        <span v-if="cached === null">#{{ postId }}（已删除）</span>
        <span v-else>{{ cached }}</span>
      </template>
      <template v-else>#{{ postId }}</template>
    </span>
  </el-tooltip>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import { getCachedTitle, ensureTitle, flushTitlesNow, removeTitleListener } from '@/utils/postTitle'

const props = defineProps<{ postId: number | null | undefined }>()

const inline = ref(false)
const tick = ref(0)
let hoverTimer: ReturnType<typeof setTimeout> | null = null

const idNum = computed(() => (props.postId == null ? 0 : Number(props.postId)))
const hasId = computed(() => idNum.value > 0)
const cached = computed<string | null | undefined>(() => {
  tick.value
  return hasId.value ? getCachedTitle(idNum.value) : undefined
})

const onChange = () => { tick.value++ }

function trigger() {
  if (!hasId.value) return
  ensureTitle(idNum.value, onChange)
}
function onEnter() {
  if (!hasId.value || cached.value !== undefined) return
  if (hoverTimer) clearTimeout(hoverTimer)
  hoverTimer = setTimeout(trigger, 300)
}
function onLeave() {
  if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null }
}
function onClick() {
  if (!hasId.value) return
  onLeave()
  trigger()
  flushTitlesNow()
  inline.value = !inline.value
}

onBeforeUnmount(() => {
  onLeave()
  removeTitleListener(onChange)
})
</script>

<style scoped>
.post-title-cell {
  cursor: pointer;
  color: #6366f1;
  border-bottom: 1px dashed #c7d2fe;
}
.post-title-cell:hover { color: #4f46e5; }
.post-title-cell.inline { color: #374151; border-bottom: none; cursor: pointer; }
.post-title-cell.missing { color: #9ca3af; }
.ptc-loading { color: #9ca3af; }
</style>