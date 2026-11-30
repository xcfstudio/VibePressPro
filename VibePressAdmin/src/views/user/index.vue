<template>
  <div class="page-container">
    <el-card>
      <template #header><div class="page-header"><h2>用户管理</h2><el-button type="primary" size="small" @click="openCreate">创建用户</el-button></div></template>
      <el-table :data="list" v-loading="loading" stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="username" label="用户名" />
        <el-table-column prop="nickname" label="昵称" />
        <el-table-column prop="email" label="邮箱" />
        <el-table-column label="角色" width="160">
          <template #default="{ row }"><el-tag v-for="r in row.roles" :key="r" size="small" style="margin:2px">{{ r }}</el-tag></template>
        </el-table-column>
        <el-table-column label="状态" width="100"><template #default="{ row }"><el-tag :type="row.status==='active'?'success':'danger'" size="small">{{ row.status==='active'?'正常':'禁用' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button link type="primary" @click="edit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pagination-wrap"><el-pagination background layout="total, prev, pager, next" :total="total" :page-size="pageSize" v-model:current-page="page" @change="load" /></div>
    </el-card>

    <el-card style="margin-top:16px">
      <template #header><div class="page-header"><h2>角色管理</h2><el-button type="primary" size="small" @click="roleDialog=true; editRole=null">新增角色</el-button></div></template>
      <el-table :data="roles">
        <el-table-column prop="code" label="标识" />
        <el-table-column prop="name" label="名称" />
        <el-table-column prop="description" label="描述" />
        <el-table-column label="权限数" width="90"><template #default="{ row }">{{ row.permissions?.length || 0 }}</template></el-table-column>
        <el-table-column label="操作" width="140"><template #default="{ row }"><el-button link type="primary" @click="editRoleFn(row)">编辑</el-button><el-button link type="danger" @click="removeRole(row)">删除</el-button></template></el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog" :title="isCreate ? '创建用户' : '编辑用户'" width="440px">
      <el-form label-position="top">
        <el-form-item label="用户名"><el-input v-model="editForm.username" :disabled="!isCreate" :placeholder="isCreate ? '登录用户名，唯一' : currentUsername" v-no-autofill /></el-form-item>
        <el-form-item v-if="isCreate" label="密码"><el-input v-model="editForm.password" type="password" show-password placeholder="至少 6 位" v-no-autofill /></el-form-item>
        <el-form-item label="邮箱"><el-input v-model="editForm.email" placeholder="留空则清除邮箱" /></el-form-item>
        <el-form-item label="昵称"><el-input v-model="editForm.nickname" placeholder="留空则默认为用户名" /></el-form-item>
        <el-form-item label="角色">
          <el-select v-model="editForm.roleCodes" multiple style="width:100%"><el-option v-for="r in roles" :key="r.code" :label="r.name" :value="r.code" /></el-select>
        </el-form-item>
        <el-form-item label="状态"><el-select v-model="editForm.status" style="width:100%"><el-option label="正常" value="active" /><el-option label="禁用" value="disabled" /></el-select></el-form-item>
        <el-form-item v-if="!isCreate" label="重置密码">
          <div style="display:flex;gap:8px">
            <el-input v-model="resetPwd" type="password" show-password placeholder="留空则不重置，至少 6 位" v-no-autofill />
            <el-button type="warning" @click="doResetPassword">重置密码</el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="dialog=false">取消</el-button><el-button type="primary" @click="saveUser">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="roleDialog" :title="editRole ? '编辑角色' : '新增角色'" width="520px">
      <el-form label-position="top">
        <el-form-item label="标识"><el-input v-model="roleForm.code" :disabled="!!editRole" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="roleForm.name" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="roleForm.description" /></el-form-item>
        <el-form-item label="权限">
          <el-checkbox-group v-model="roleForm.permissions">
            <el-checkbox v-for="p in permissions" :key="p.code" :value="p.code" style="width:45%">{{ p.description }} ({{ p.code }})</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="roleDialog=false">取消</el-button><el-button type="primary" @click="saveRole">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { userApi } from '@/api'

const list = ref<any[]>([]), total = ref(0), page = ref(1), loading = ref(false)
const pageSize = 20
const roles = ref<any[]>([]), permissions = ref<any[]>([])
const dialog = ref(false), isCreate = ref(false), editForm = reactive<any>({ username:'', password:'', nickname:'', email:'', roleCodes:[], status:'active' }), currentId = ref(0), currentUsername = ref(''), resetPwd = ref('')
const roleDialog = ref(false), editRole = ref<any>(null), roleForm = reactive<any>({ code:'', name:'', description:'', permissions:[] })

async function load() {
  loading.value = true
  try { const d: any = await userApi.list({ page: page.value, pageSize }); list.value = d.list; total.value = d.total }
  finally { loading.value = false }
}
async function loadMeta() {
  roles.value = await userApi.roles() as any
  permissions.value = await userApi.permissions() as any
}
onMounted(() => { load(); loadMeta() })

function edit(row: any) { isCreate.value = false; currentId.value = row.id; currentUsername.value = row.username; resetPwd.value = ''; Object.assign(editForm, { username: row.username, password: '', nickname: row.nickname, email: row.email || '', roleCodes: row.roles, status: row.status }); dialog.value = true }
function openCreate() {
  isCreate.value = true; currentId.value = 0; currentUsername.value = ''; resetPwd.value = ''
  const defaultRoles = roles.value.some((r: any) => r.code === 'visitor') ? ['visitor'] : []
  Object.assign(editForm, { username: '', password: '', nickname: '', email: '', roleCodes: defaultRoles, status: 'active' })
  dialog.value = true
}
async function saveUser() {
  if (isCreate.value) {
    if (!editForm.username.trim()) { ElMessage.warning('请输入用户名'); return }
    if (!editForm.password || editForm.password.length < 6) { ElMessage.warning('密码长度不能少于 6 位'); return }
    await userApi.create({ username: editForm.username, password: editForm.password, email: editForm.email, nickname: editForm.nickname, roleCodes: editForm.roleCodes, status: editForm.status })
  } else {
    await userApi.adminUpdate(currentId.value, { email: editForm.email, nickname: editForm.nickname, roleCodes: editForm.roleCodes, status: editForm.status })
  }
  ElMessage.success('保存成功'); dialog.value = false; load()
}
async function doResetPassword() {
  if (!resetPwd.value || resetPwd.value.length < 6) { ElMessage.warning('新密码长度不能少于 6 位'); return }
  try { await ElMessageBox.confirm(`确定将用户「${currentUsername.value}」的密码重置为指定值？重置后该用户的登录会话将失效。`, '提示', { type: 'warning' }) } catch { return }
  await userApi.resetPassword(currentId.value, resetPwd.value)
  ElMessage.success('密码重置成功'); resetPwd.value = ''
}
function remove(row: any) { ElMessageBox.confirm(`删除用户「${row.username}」？`,'提示',{type:'warning'}).then(async()=>{ await userApi.remove(row.id); ElMessage.success('删除成功'); load() }).catch(()=>{}) }

function editRoleFn(row: any) { editRole.value = row; Object.assign(roleForm, { code: row.code, name: row.name, description: row.description, permissions: row.permissions.map((p:any)=>p.code) }); roleDialog.value = true }
async function saveRole() {
  if (editRole.value) await userApi.updateRole(editRole.value.id, roleForm)
  else await userApi.createRole(roleForm)
  ElMessage.success('保存成功'); roleDialog.value = false; loadMeta()
}
function removeRole(row: any) { ElMessageBox.confirm(`删除角色「${row.name}」？`,'提示',{type:'warning'}).then(async()=>{ await userApi.removeRole(row.id); ElMessage.success('删除成功'); loadMeta() }).catch(()=>{}) }
</script>