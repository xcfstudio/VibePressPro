import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserService } from './user.service';
import { RegisterDto } from '../auth/dto/auth.dto';
import { SettingService } from '../setting/setting.service';
import { AuditLog, CurrentUser, JwtAuthGuard, Public, RequirePermission } from '../../common/decorators';
import { User } from '../../entities/user.entity';

@ApiTags('用户与角色')
@Controller('user')
export class UserController {
  constructor(private users: UserService, private settings: SettingService) {}

  @Public() @Throttle({ default: { limit: 3, ttl: 60000 } })
  @AuditLog({ action: '用户.注册', target: (_ctx, data) => data?.username || '' })
  @Post('register')
  @ApiOperation({ summary: '用户注册' })
  async register(@Body() dto: RegisterDto) {
    const allow = await this.settings.get('user.allowRegister', false);
    return this.users.register(dto, allow === true);
  }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @Get() @ApiOperation({ summary: '用户列表' })
  list(
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 20,
    @Query('keyword') keyword?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
  ) { return this.users.list(Number(page) || 1, Number(pageSize) || 20, keyword, sort, order); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog({ action: '用户.创建', target: (_ctx, data) => data?.username || '' })
  @Post() @ApiOperation({ summary: '管理员创建用户' })
  create(@Body() dto: any) { return this.users.adminCreate(dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @Get('roles/list') @ApiOperation({ summary: '角色列表' })
  roles() { return this.users.listRoles(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @Get('permissions/list') @ApiOperation({ summary: '权限点列表' })
  permissions() { return this.users.listPermissions(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog('角色.创建')
  @Post('role') @ApiOperation({ summary: '创建角色' })
  createRole(@Body() dto: any) { return this.users.createRole(dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog('角色.更新')
  @Put('role/:id') @ApiOperation({ summary: '更新角色' })
  updateRole(@Param('id') id: number, @Body() dto: any) { return this.users.updateRole(id, dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog('角色.删除')
  @Delete('role/:id') @ApiOperation({ summary: '删除角色' })
  removeRole(@Param('id') id: number) { return this.users.removeRole(id); }

  @Public() @Get(':id')
  @ApiOperation({ summary: '用户公开信息' })
  findOne(@Param('id') id: number) { return this.users.findOne(id); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard)
  @AuditLog('用户.更新自身资料')
  @Put() @ApiOperation({ summary: '更新自身资料' })
  updateSelf(@CurrentUser() user: User, @Body() dto: any) { return this.users.updateSelf(user.id, dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog('用户.更新')
  @Put(':id') @ApiOperation({ summary: '管理员更新用户' })
  adminUpdate(@Param('id') id: number, @Body() dto: any) { return this.users.adminUpdate(id, dto); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog('用户.重置密码')
  @Patch(':id/password') @ApiOperation({ summary: '管理员重置用户密码' })
  resetPassword(@Param('id') id: number, @Body() dto: { newPassword: string }) { return this.users.resetPassword(id, dto.newPassword); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('user.manage')
  @AuditLog('用户.删除')
  @Delete(':id') @ApiOperation({ summary: '删除用户' })
  remove(@Param('id') id: number) { return this.users.remove(id); }
}