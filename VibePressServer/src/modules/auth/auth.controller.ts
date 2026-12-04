import { Body, Controller, Get, HttpCode, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto, TotpLoginDto, RefreshDto, ChangePasswordDto, ResetPasswordDto } from './dto/auth.dto';
import { AuditLog, CurrentUser, Public, RequirePermission } from '../../common/decorators';
import { JwtAuthGuard } from '../../common/decorators';
import { User } from '../../entities/user.entity';

@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public() @Throttle({ default: { limit: 10, ttl: 60000 } })
  @AuditLog({ action: '用户.登录', target: (ctx) => ctx.switchToHttp().getRequest().body?.account || '' })
  @Post('login') @HttpCode(200)
  @ApiOperation({ summary: '账号密码登录' })
  login(@Body() dto: LoginDto) { return this.auth.issueTokensByCredentials(dto.account, dto.password); }

  @Public() @Throttle({ default: { limit: 10, ttl: 60000 } })
  @AuditLog({ action: '用户.TOTP登录', target: (_ctx, data) => data?.user?.username || '' })
  @Post('login/totp') @HttpCode(200)
  @ApiOperation({ summary: '超管 TOTP 动态码登录（仅校验 6 位动态码）' })
  totpLogin(@Body() dto: TotpLoginDto) { return this.auth.issueTokensByTotp(dto.code); }

  @Public()
  @Get('totp/status')
  @ApiOperation({ summary: '查询 TOTP 登录通道是否开启' })
  totpStatus() { return this.auth.totpStatus(); }

  @ApiBearerAuth('access-token') @UseGuards(JwtAuthGuard) @RequirePermission('setting.write')
  @AuditLog('安全.生成TOTP密钥')
  @Post('totp/generate-secret') @HttpCode(200)
  @ApiOperation({ summary: '生成新的 TOTP 密钥（用于烧录电子令牌）' })
  generateTotpSecret() { return this.auth.generateTotpSecret(); }

  @Public()
  @Post('refresh') @HttpCode(200)
  @ApiOperation({ summary: '刷新令牌' })
  refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

  @ApiBearerAuth('access-token')
  @AuditLog('用户.登出')
  @Post('logout') @HttpCode(200)
  @ApiOperation({ summary: '登出' })
  logout(@Body() dto: RefreshDto) { return this.auth.logout(dto.refreshToken); }

  @Public() @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('captcha/email') @HttpCode(200)
  @ApiOperation({ summary: '发送邮箱验证码（未配置 SMTP 时返回提示）' })
  captcha(@Body() dto: { email: string }) { return this.auth.sendCaptcha(dto.email); }

  @Public() @Throttle({ default: { limit: 5, ttl: 60000 } })
  @AuditLog({ action: '安全.重置密码', target: (ctx) => ctx.switchToHttp().getRequest().body?.email || '' })
  @Post('password/reset') @HttpCode(200)
  @ApiOperation({ summary: '重置密码' })
  reset(@Body() dto: ResetPasswordDto) { return this.auth.resetPassword(dto.email, dto.code, dto.newPassword); }

  @ApiBearerAuth('access-token')
  @AuditLog('安全.修改密码')
  @Put('password')
  @ApiOperation({ summary: '修改密码' })
  changePwd(@CurrentUser() user: User, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.id, dto.oldPassword, dto.newPassword);
  }

  @ApiBearerAuth('access-token')
  @Get('me')
  @ApiOperation({ summary: '当前登录用户信息' })
  me(@CurrentUser() user: User) { return this.auth.me(user.id); }
}