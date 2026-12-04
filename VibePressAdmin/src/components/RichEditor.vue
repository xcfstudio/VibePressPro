<template>
  <div class="editor-wrapper">
    <div class="editor-toolbar">
      <el-button-group>
        <el-button size="small" @click="run(cmd => cmd.toggleBold())" :type="isActive('bold') ? 'primary' : 'default'"><b>B</b></el-button>
        <el-button size="small" @click="run(cmd => cmd.toggleItalic())" :type="isActive('italic') ? 'primary' : 'default'"><i>I</i></el-button>
        <el-button size="small" @click="run(cmd => cmd.toggleUnderline())" :type="isActive('underline') ? 'primary' : 'default'"><u>U</u></el-button>
      </el-button-group>
      <el-button-group>
        <el-button size="small" v-for="h in ([1,2,3] as const)" :key="h" @click="run(cmd => cmd.toggleHeading({ level: h }))" :type="isActive('heading', { level: h }) ? 'primary' : 'default'">H{{ h }}</el-button>
      </el-button-group>
      <el-button-group>
        <el-button size="small" @click="run(cmd => cmd.toggleBulletList())">• 列表</el-button>
        <el-button size="small" @click="run(cmd => cmd.toggleOrderedList())">1. 列表</el-button>
        <el-button size="small" @click="run(cmd => cmd.toggleBlockquote())">引用</el-button>
        <el-button size="small" @click="run(cmd => cmd.toggleCodeBlock())">代码</el-button>
      </el-button-group>
      <el-button-group>
        <el-button size="small" @click="setLink">链接</el-button>
        <el-button size="small" @click="triggerUpload">图片</el-button>
      </el-button-group>
      <input ref="fileInput" type="file" accept="image/*" multiple style="display:none" @change="onFileChange" />
    </div>
    <EditorContent :editor="editor" class="editor-content" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch, shallowRef } from 'vue'
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { assetApi } from '@/api'
import { ElMessage, ElMessageBox } from 'element-plus'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const editor = shallowRef<Editor | undefined>(undefined)
const fileInput = ref<HTMLInputElement | null>(null)

onMounted(() => {
  editor.value = new Editor({
    extensions: [
      StarterKit, Underline,
      Link.configure({ openOnClick: false }),
      Image.configure({ allowBase64: false }),
      Placeholder.configure({ placeholder: '开始写作……支持图文混排、代码、表格' }),
      Table.configure({ resizable: true }), TableRow, TableHeader, TableCell,
    ],
    content: props.modelValue || '',
    onUpdate: ({ editor }) => emit('update:modelValue', editor.getHTML()),
    editorProps: {
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || [])
        const images = files.filter((f) => f.type.startsWith('image/'))
        if (!images.length) return false
        uploadFiles(images)
        return true
      },
    },
  })
})

watch(() => props.modelValue, (val) => {
  if (editor.value && editor.value.getHTML() !== val) editor.value.commands.setContent(val || '', false)
})

onBeforeUnmount(() => editor.value?.destroy())

function run(fn: (chain: any) => any) {
  if (!editor.value) return
  fn(editor.value.chain().focus()).run()
}
function isActive(name: string, opts?: any): boolean {
  return editor.value?.isActive(name, opts) || false
}
function setLink() {
  if (!editor.value) return
  ElMessageBox.prompt('输入链接地址', '插入链接', { inputPattern: /^https?:\/\//, inputErrorMessage: '请输入有效的 http(s) 链接' })
    .then(({ value }) => editor.value?.chain().focus().setLink({ href: value }).run())
    .catch(() => {})
}
function triggerUpload() { fileInput.value?.click() }

async function uploadFiles(files: File[]) {
  const formData = new FormData()
  files.forEach((f) => formData.append('files', f))
  try {
    const res: any = await assetApi.upload(formData)
    const assets = Array.isArray(res) ? res : [res]
    for (const a of assets) editor.value?.chain().focus().setImage({ src: a.url, alt: a.originalName }).run()
    ElMessage.success(`已插入 ${assets.length} 张图片`)
  } catch (err) {
    ElMessage.error('图片上传失败')
  }
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  if (!files.length) return
  await uploadFiles(files)
  input.value = ''
}
</script>

<style scoped>
.editor-wrapper { border: 1px solid #dcdfe6; border-radius: 6px; }
.editor-toolbar {
  position: sticky;
  top: calc(var(--vp-sticky-top, 20px) + var(--vp-outer-toolbar-h, 0px));
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  border-bottom: 1px solid #e5e7eb;
  border-top-left-radius: 6px;
  border-top-right-radius: 6px;
  background: #f9fafb;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.editor-content { min-height: 380px; }
.editor-content :deep(.tiptap) {
  min-height: 380px;
  max-height: calc(100vh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 16px 20px;
  outline: none;
  line-height: 1.8;
}
.editor-content :deep(.tiptap p.is-editor-empty:first-child::before) { content: attr(data-placeholder); color: #9ca3af; float: left; height: 0; pointer-events: none; }
.editor-content :deep(.tiptap img) { max-width: 100%; border-radius: 6px; }
.editor-content :deep(.tiptap pre) { background: #1e293b; color: #e2e8f0; padding: 16px; border-radius: 8px; }
.editor-content :deep(.tiptap table) { border-collapse: collapse; }
.editor-content :deep(.tiptap td) { border: 1px solid #e5e7eb; padding: 6px; }
</style>