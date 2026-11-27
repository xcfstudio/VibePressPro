<template>
  <div class="page-container">
    <el-row :gutter="16">
      <el-col :span="12">
        <el-card>
          <template #header>
            <div class="page-header">
              <h2>友链管理</h2>
              <div>
                <el-button type="primary" size="small" @click="openGroup()">新增分组</el-button>
                <el-button type="success" size="small" @click="openLink()">新增友链</el-button>
              </div>
            </div>
          </template>

          <div class="links-manager">
            <div
              v-for="(group, gIdx) in groups"
              :key="group.id"
              class="group-card"
              :class="{ 'drag-over-group': dragOverGroupId === group.id }"
              @dragover.prevent="onGroupDragOver(group.id)"
              @dragleave="dragOverGroupId = null"
              @drop="onGroupDrop(group.id)"
            >
              <div
                class="group-header"
                draggable="true"
                @dragstart="onGroupDragStart(group.id)"
                @dragend="resetDrag"
              >
                <el-icon class="drag-handle"><Rank /></el-icon>
                <span class="group-name">{{ group.name }}</span>
                <span class="group-count">{{ group.links.length }}</span>
                <div class="group-actions">
                  <el-button link type="primary" size="small" @click.stop="openGroup(group)">编辑</el-button>
                  <el-button link type="danger" size="small" @click.stop="removeGroup(group)">删除</el-button>
                </div>
              </div>

              <div class="link-list">
                <div
                  v-for="(link, lIdx) in group.links"
                  :key="link.id"
                  class="link-item"
                  draggable="true"
                  :class="{ 'drag-over-link': dragOverLinkKey === `${group.id}-${link.id}` }"
                  @dragstart="onLinkDragStart(link.id, group.id)"
                  @dragover.prevent="onLinkDragOver(group.id, link.id)"
                  @dragleave="dragOverLinkKey = null"
                  @drop.stop="onLinkDrop(group.id, link.id)"
                  @dragend="resetDrag"
                >
                  <el-icon class="drag-handle"><Rank /></el-icon>
                  <div class="link-info">
                    <div class="link-name">{{ link.name }}</div>
                    <div class="link-url">{{ link.url }}</div>
                  </div>
                  <div class="link-actions">
                    <el-button link type="primary" size="small" @click.stop="openLink(link, group.id)">编辑</el-button>
                    <el-button link type="danger" size="small" @click.stop="removeLink(link)">删除</el-button>
                  </div>
                </div>
                <div
                  v-if="!group.links.length"
                  class="empty-drop"
                  @dragover.prevent="onGroupDragOver(group.id)"
                  @drop="onLinkDropToGroup(group.id)"
                >拖拽友链到此处</div>
              </div>
            </div>

            <div
              class="group-card ungrouped"
              :class="{ 'drag-over-group': dragOverGroupId === 0 }"
              @dragover.prevent="onGroupDragOver(0)"
              @dragleave="dragOverGroupId = null"
              @drop="onLinkDropToGroup(null)"
            >
              <div class="group-header">
                <span class="group-name">未分组</span>
                <span class="group-count">{{ ungrouped.length }}</span>
              </div>
              <div class="link-list">
                <div
                  v-for="(link, lIdx) in ungrouped"
                  :key="link.id"
                  class="link-item"
                  draggable="true"
                  :class="{ 'drag-over-link': dragOverLinkKey === `0-${link.id}` }"
                  @dragstart="onLinkDragStart(link.id, null)"
                  @dragover.prevent="onLinkDragOver(null, link.id)"
                  @dragleave="dragOverLinkKey = null"
                  @drop.stop="onLinkDrop(null, link.id)"
                  @dragend="resetDrag"
                >
                  <el-icon class="drag-handle"><Rank /></el-icon>
                  <div class="link-info">
                    <div class="link-name">{{ link.name }}</div>
                    <div class="link-url">{{ link.url }}</div>
                  </div>
                  <div class="link-actions">
                    <el-button link type="primary" size="small" @click.stop="openLink(link, null)">编辑</el-button>
                    <el-button link type="danger" size="small" @click.stop="removeLink(link)">删除</el-button>
                  </div>
                </div>
                <div v-if="!ungrouped.length" class="empty-drop">拖拽友链到此处</div>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card>
          <template #header><div class="page-header"><h2>独立单页</h2><el-button type="primary" size="small" @click="openPage()">新增</el-button></div></template>
          <el-table :data="pages">
            <el-table-column prop="title" label="标题" />
            <el-table-column prop="slug" label="Slug" />
            <el-table-column label="操作" width="130"><template #default="{row}"><el-button link type="primary" @click="openPage(row)">编辑</el-button><el-button link type="danger" @click="removePage(row)">删除</el-button></template></el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog v-model="linkDialog" title="友链" width="440px">
      <el-form label-position="top">
        <el-form-item label="名称"><el-input v-model="linkForm.name" /></el-form-item>
        <el-form-item label="链接"><el-input v-model="linkForm.url" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="linkForm.description" /></el-form-item>
        <el-form-item label="Logo"><el-input v-model="linkForm.logo" /></el-form-item>
        <el-form-item label="分组">
          <el-select v-model="linkForm.groupId" clearable placeholder="未分组" style="width: 100%">
            <el-option v-for="g in groups" :key="g.id" :label="g.name" :value="g.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="排序"><el-input-number v-model="linkForm.sort" :min="0" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="linkDialog=false">取消</el-button><el-button type="primary" @click="saveLink">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="groupDialog" title="分组" width="360px">
      <el-form label-position="top">
        <el-form-item label="分组名称"><el-input v-model="groupForm.name" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="groupDialog=false">取消</el-button><el-button type="primary" @click="saveGroup">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="pageDialog" title="单页" width="760px">
      <el-form label-position="top">
        <el-form-item label="标题"><el-input v-model="pageForm.title" /></el-form-item>
        <el-form-item label="Slug"><el-input v-model="pageForm.slug" /></el-form-item>
        <el-form-item label="内容（HTML）"><el-input v-model="pageForm.contentHtml" type="textarea" :rows="10" /></el-form-item>
        <el-form-item label="发布"><el-switch v-model="pageForm.isPublished" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="pageDialog=false">取消</el-button><el-button type="primary" @click="savePage">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Rank } from '@element-plus/icons-vue'
import { miscApi } from '@/api'

interface LinkItem { id: number; name: string; url: string; description?: string; logo?: string; sort: number; groupId: number | null; isActive?: boolean }
interface LinkGroupItem { id: number; name: string; sort: number; links: LinkItem[] }

const groups = ref<LinkGroupItem[]>([])
const ungrouped = ref<LinkItem[]>([])
const pages = ref<any[]>([])

const linkDialog = ref(false), linkEdit = ref<LinkItem | null>(null), linkForm = reactive<any>({ name:'',url:'',description:'',logo:'',sort:0,groupId:null })
const groupDialog = ref(false), groupEdit = ref<LinkGroupItem | null>(null), groupForm = reactive<any>({ name:'' })
const pageDialog = ref(false), pageEdit = ref<any>(null), pageForm = reactive<any>({ title:'',slug:'',contentHtml:'',isPublished:true })

const dragGroupId = ref<number | null>(null)
const dragLinkId = ref<number | null>(null)
const dragLinkSourceGroupId = ref<number | null>(null)
const dragOverGroupId = ref<number | null>(null)
const dragOverLinkKey = ref<string | null>(null)

async function load() {
  const data: any = await miscApi.links()
  groups.value = (data.groups || []).map((g: any) => ({ id: g.id, name: g.name, sort: g.sort, links: g.links || [] }))
  ungrouped.value = data.ungrouped || []
  pages.value = await miscApi.pages() as any
}
onMounted(load)

function resetDrag() {
  dragGroupId.value = null
  dragLinkId.value = null
  dragLinkSourceGroupId.value = null
  dragOverGroupId.value = null
  dragOverLinkKey.value = null
}

// ---- Group drag ----
function onGroupDragStart(id: number) { dragGroupId.value = id }
function onGroupDragOver(id: number) { dragOverGroupId.value = id }
async function onGroupDrop(targetGroupId: number) {
  const fromId = dragGroupId.value
  resetDrag()
  if (!fromId || fromId === targetGroupId) return
  const arr = groups.value
  const fromIdx = arr.findIndex(g => g.id === fromId)
  const toIdx = arr.findIndex(g => g.id === targetGroupId)
  if (fromIdx < 0 || toIdx < 0) return
  const [moved] = arr.splice(fromIdx, 1)
  arr.splice(toIdx, 0, moved)
  const orders = arr.map((g, i) => ({ id: g.id, sort: i }))
  await miscApi.sortLinkGroups(orders)
  await load()
}

// ---- Link drag ----
function getLinkList(groupId: number | null): LinkItem[] {
  if (groupId === null) return ungrouped.value
  const g = groups.value.find(g => g.id === groupId)
  return g ? g.links : []
}
function onLinkDragStart(linkId: number, sourceGroupId: number | null) {
  dragLinkId.value = linkId
  dragLinkSourceGroupId.value = sourceGroupId
}
function onLinkDragOver(groupId: number | null, linkId: number) {
  dragOverLinkKey.value = `${groupId ?? 0}-${linkId}`
}
async function onLinkDrop(targetGroupId: number | null, targetLinkId: number) {
  const fromLinkId = dragLinkId.value
  const sourceGroupId = dragLinkSourceGroupId.value
  resetDrag()
  if (!fromLinkId || fromLinkId === targetLinkId) return
  await moveLink(fromLinkId, sourceGroupId, targetGroupId, targetLinkId)
}
async function onLinkDropToGroup(targetGroupId: number | null) {
  const fromLinkId = dragLinkId.value
  const sourceGroupId = dragLinkSourceGroupId.value
  resetDrag()
  if (!fromLinkId) return
  await moveLink(fromLinkId, sourceGroupId, targetGroupId, null)
}
async function moveLink(linkId: number, sourceGroupId: number | null, targetGroupId: number | null, targetLinkId: number | null) {
  const sourceList = getLinkList(sourceGroupId)
  const targetList = getLinkList(targetGroupId)
  const fromIdx = sourceList.findIndex(l => l.id === linkId)
  if (fromIdx < 0) return
  const [moved] = sourceList.splice(fromIdx, 1)
  if (targetLinkId !== null) {
    const toIdx = targetList.findIndex(l => l.id === targetLinkId)
    if (toIdx >= 0) targetList.splice(toIdx, 0, moved)
    else targetList.push(moved)
  } else {
    targetList.push(moved)
  }
  moved.groupId = targetGroupId
  const orders = targetList.map((l, i) => ({ id: l.id, sort: i, groupId: targetGroupId }))
  if (sourceGroupId !== targetGroupId) {
    const sourceOrders = sourceList.map((l, i) => ({ id: l.id, sort: i, groupId: sourceGroupId }))
    await miscApi.sortLinks([...sourceOrders, ...orders])
  } else {
    await miscApi.sortLinks(orders)
  }
  await load()
}

// ---- Link CRUD ----
function openLink(row?: LinkItem, groupId?: number | null) {
  linkEdit.value = row || null
  Object.assign(linkForm, row || { name:'',url:'',description:'',logo:'',sort:0,groupId: groupId ?? null })
  linkDialog.value = true
}
async function saveLink() {
  await miscApi.saveLink(linkForm, linkEdit.value?.id)
  ElMessage.success('保存成功')
  linkDialog.value = false
  load()
}
function removeLink(row: LinkItem) {
  ElMessageBox.confirm('确认删除该友链？','提示',{type:'warning'}).then(async()=>{ await miscApi.removeLink(row.id); ElMessage.success('删除成功'); load() }).catch(()=>{})
}

// ---- Group CRUD ----
function openGroup(row?: LinkGroupItem) {
  groupEdit.value = row || null
  Object.assign(groupForm, row || { name:'' })
  groupDialog.value = true
}
async function saveGroup() {
  if (!groupForm.name.trim()) { ElMessage.warning('请输入分组名称'); return }
  await miscApi.saveLinkGroup(groupForm, groupEdit.value?.id)
  ElMessage.success('保存成功')
  groupDialog.value = false
  load()
}
function removeGroup(row: LinkGroupItem) {
  ElMessageBox.confirm(`删除分组「${row.name}」？组内友链将变为未分组。`,'提示',{type:'warning'}).then(async()=>{ await miscApi.removeLinkGroup(row.id); ElMessage.success('删除成功'); load() }).catch(()=>{})
}

// ---- Page CRUD ----
function openPage(row?: any) { pageEdit.value = row || null; Object.assign(pageForm, row || { title:'',slug:'',contentHtml:'',isPublished:true }); pageDialog.value = true }
async function savePage() { await miscApi.savePage(pageForm, pageEdit.value?.id); ElMessage.success('保存成功'); pageDialog.value = false; load() }
function removePage(row: any) { ElMessageBox.confirm('确认删除？','提示',{type:'warning'}).then(async()=>{ await miscApi.removePage(row.id); load() }).catch(()=>{}) }
</script>

<style scoped>
.links-manager { display: flex; flex-direction: column; gap: 16px; }
.group-card { border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; transition: border-color .2s; }
.group-card.drag-over-group { border-color: #409eff; }
.group-card.ungrouped { border-style: dashed; }
.group-header { display: flex; align-items: center; gap: 8px; padding: 10px 14px; background: #f5f7fa; cursor: move; user-select: none; }
.group-header .group-name { font-weight: 600; flex: 1; }
.group-header .group-count { color: #9ca3af; font-size: 12px; background: #fff; padding: 1px 8px; border-radius: 10px; }
.group-actions { display: flex; gap: 4px; }
.drag-handle { color: #9ca3af; cursor: move; }
.link-list { padding: 8px; min-height: 40px; }
.link-item { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid #e5e7eb; border-radius: 6px; margin-bottom: 6px; background: #fff; cursor: move; transition: border-color .2s; }
.link-item:last-child { margin-bottom: 0; }
.link-item.drag-over-link { border-color: #409eff; border-top: 2px solid #409eff; }
.link-info { flex: 1; min-width: 0; }
.link-name { font-size: 14px; font-weight: 500; }
.link-url { font-size: 12px; color: #9ca3af; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.link-actions { display: flex; gap: 4px; }
.empty-drop { padding: 12px; text-align: center; color: #9ca3af; font-size: 13px; border: 1px dashed #e5e7eb; border-radius: 6px; }
</style>