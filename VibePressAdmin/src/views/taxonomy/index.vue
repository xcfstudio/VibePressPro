<template>
  <div class="page-container">
    <el-row :gutter="16">
      <el-col :span="12">
        <el-card>
          <template #header><div class="page-header"><h2>分类管理</h2><el-button type="primary" size="small" @click="addCategory">新增</el-button></div></template>
          <el-table :data="categories" row-key="id" default-expand-all>
            <el-table-column prop="name" label="名称" />
            <el-table-column prop="slug" label="Slug" />
            <el-table-column prop="postCount" label="文章数" width="90" />
            <el-table-column label="操作" width="140">
              <template #default="{ row }">
                <el-button link type="primary" @click="editCategory(row)">编辑</el-button>
                <el-button link type="danger" @click="removeCategory(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card>
          <template #header><div class="page-header"><h2>标签管理</h2><el-button type="primary" size="small" @click="addTag">新增</el-button></div></template>
          <el-table :data="tags">
            <el-table-column prop="name" label="名称" />
            <el-table-column prop="slug" label="Slug" />
            <el-table-column prop="postCount" label="文章数" width="90" />
            <el-table-column label="操作" width="140">
              <template #default="{ row }">
                <el-button link type="primary" @click="editTag(row)">编辑</el-button>
                <el-button link type="danger" @click="removeTag(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog v-model="catDialog" :title="catEdit ? '编辑分类' : '新增分类'" width="440px">
      <el-form label-position="top" :model="catForm">
        <el-form-item label="名称"><el-input v-model="catForm.name" /></el-form-item>
        <el-form-item label="Slug"><el-input v-model="catForm.slug" placeholder="留空自动生成" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="catForm.description" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="catForm.sort" :min="0" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="catDialog=false">取消</el-button><el-button type="primary" @click="saveCategory">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="tagDialog" :title="tagEdit ? '编辑标签' : '新增标签'" width="440px">
      <el-form label-position="top" :model="tagForm">
        <el-form-item label="名称"><el-input v-model="tagForm.name" /></el-form-item>
        <el-form-item label="Slug"><el-input v-model="tagForm.slug" placeholder="留空自动生成" /></el-form-item>
        <el-form-item label="颜色"><el-color-picker v-model="tagForm.color" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="tagDialog=false">取消</el-button><el-button type="primary" @click="saveTag">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { taxonomyApi } from '@/api'

const categories = ref<any[]>([])
const tags = ref<any[]>([])
const catDialog = ref(false), catEdit = ref<any>(null)
const tagDialog = ref(false), tagEdit = ref<any>(null)
const catForm = reactive<any>({ name: '', slug: '', description: '', sort: 0 })
const tagForm = reactive<any>({ name: '', slug: '', color: '#409eff' })

async function load() {
  categories.value = await taxonomyApi.categories() as any
  tags.value = await taxonomyApi.tags() as any
}
onMounted(load)

function addCategory() { catEdit.value = null; Object.assign(catForm, { name:'',slug:'',description:'',sort:0 }); catDialog.value = true }
function editCategory(row: any) { catEdit.value = row; Object.assign(catForm, row); catDialog.value = true }
async function saveCategory() {
  if (catEdit.value) await taxonomyApi.updateCategory(catEdit.value.id, catForm)
  else await taxonomyApi.createCategory(catForm)
  ElMessage.success('保存成功'); catDialog.value = false; load()
}
function removeCategory(row: any) {
  ElMessageBox.confirm(`删除分类「${row.name}」？`, '提示', { type: 'warning' }).then(async () => {
    try { await taxonomyApi.removeCategory(row.id); ElMessage.success('删除成功'); load() } catch (e: any) { ElMessage.error(e?.msg || '删除失败') }
  }).catch(() => {})
}
function addTag() { tagEdit.value = null; Object.assign(tagForm, { name:'',slug:'',color:'#409eff' }); tagDialog.value = true }
function editTag(row: any) { tagEdit.value = row; Object.assign(tagForm, row); tagDialog.value = true }
async function saveTag() {
  if (tagEdit.value) await taxonomyApi.updateTag(tagEdit.value.id, tagForm)
  else await taxonomyApi.createTag(tagForm)
  ElMessage.success('保存成功'); tagDialog.value = false; load()
}
function removeTag(row: any) {
  ElMessageBox.confirm(`删除标签「${row.name}」？`, '提示', { type: 'warning' }).then(async () => {
    await taxonomyApi.removeTag(row.id); ElMessage.success('删除成功'); load()
  }).catch(() => {})
}
</script>
