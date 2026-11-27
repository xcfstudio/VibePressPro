import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength, IsOptional, IsEmail } from 'class-validator';

export class LoginDto {
  @ApiProperty({ description: '用户名或邮箱', example: 'admin' })
  @IsString() @IsNotEmpty() account: string;
  @ApiProperty({ description: '密码', example: '123456' })
  @IsString() @IsNotEmpty() password: string;
}

export class TotpLoginDto {
  @ApiProperty({ description: '6 位 TOTP 动态码', example: '123456' })
  @IsString() @IsNotEmpty() code: string;
}

export class RefreshDto {
  @ApiProperty() @IsString() @IsNotEmpty() refreshToken: string;
}

export class ChangePasswordDto {
  @ApiProperty() @IsString() @IsNotEmpty() oldPassword: string;
  @ApiProperty() @IsString() @MinLength(6) newPassword: string;
}

export class ResetPasswordDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() code: string;
  @ApiProperty() @IsString() @MinLength(6) newPassword: string;
}

export class RegisterDto {
  @ApiProperty() @IsString() @IsNotEmpty() username: string;
  @ApiProperty() @IsString() @MinLength(6) password: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() nickname?: string;
}