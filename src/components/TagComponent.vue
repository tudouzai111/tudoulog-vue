<script lang="ts" setup>
import { computed } from 'vue'
import '@/styles/tag-common.css'
import { TAG_MODE, TAG_MODE_DEFAULT, type TagMode } from '@/constants/tagMode.ts'

// withDefaults 为可选 prop 设置默认值
const props = withDefaults(
  defineProps<{ tags: string[]; modelValue?: string[]; mode?: TagMode; ai?: boolean }>(),
  {
    mode: TAG_MODE_DEFAULT,
    modelValue: () => [],
    ai: false,
  },
)
const emit = defineEmits<{
  (e: 'update:modelValue', tags: string[]): void
  (e: 'clickTag', tags: string): void
}>()

const isSelectMode = computed(() => props.mode === TAG_MODE.SELECT)
const isNavigateMode = computed(() => props.mode === TAG_MODE.NAVIGATE)
const isReadonlyMode = computed(() => props.mode === TAG_MODE.READONLY)

const isSelected = (tag: string): boolean => props.modelValue.includes(tag)

const handleTagClick = (tag: string) => {
  if (isReadonlyMode.value) return
  if (isSelectMode.value) {
    const currentTags = props.modelValue ? [...props.modelValue] : []
    const index = currentTags.indexOf(tag)
    if (index === -1) {
      currentTags.push(tag)
    } else {
      currentTags.splice(index, 1)
    }
    emit('update:modelValue', currentTags)
  } else if (isNavigateMode.value) {
    emit('clickTag', tag)
  }
}
</script>

<template>
  <!-- role=group：按钮组语义（list 会要求 listitem 子元素，a11y 审计不通过） -->
  <div aria-label="标签列表" class="tags" role="group">
    <span
      v-if="ai"
      class="tag tag-ai tag-readonly"
      title="本文由 AI 辅助撰写，内容基于实际操作过程整理"
    >
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
        viewBox="0 0 24 24"
      >
        <path
          d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z"
        />
      </svg>
      AI 辅助
    </span>
    <button
      v-for="tag in tags"
      :key="tag"
      :aria-checked="isSelectMode ? isSelected(tag) : undefined"
      :class="[
        'tag',
        { 'tag-active': isSelectMode && isSelected(tag) },
        { 'tag-readonly': isReadonlyMode },
      ]"
      :role="isSelectMode ? 'checkbox' : 'button'"
      type="button"
      @click.stop.prevent="handleTagClick(tag)"
    >
      {{ tag }}
    </button>
  </div>
</template>

<style scoped></style>
