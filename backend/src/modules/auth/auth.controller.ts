import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { AuthService } from './auth.service';
import {
  ActivateAccountDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  ResendActivationDto,
  ResetPasswordDto,
} from './dto/auth.dto';

@ApiTags('Auth')
@Throttle({ default: { limit: 10, ttl: 60000 } })
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'G01 — Đăng ký tài khoản mới (sinh token kích hoạt 24h)' })
  @ApiResponse({ status: 201, description: 'Đăng ký thành công, trả về activationToken' })
  @ApiResponse({ status: 409, description: 'EMAIL_ALREADY_EXISTS' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'G02 — Kích hoạt tài khoản bằng token' })
  @ApiResponse({ status: 200, description: 'Kích hoạt thành công' })
  @ApiResponse({ status: 400, description: 'INVALID_ACTIVATION_TOKEN / ACTIVATION_TOKEN_EXPIRED' })
  activate(@Body() dto: ActivateAccountDto) {
    return this.authService.activate(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'U01 — Đăng nhập JWT (chặn INACTIVE/LOCKED - QT8)' })
  @ApiResponse({ status: 200, description: 'Trả về accessToken và refreshToken' })
  @ApiResponse({ status: 401, description: 'INVALID_CREDENTIALS' })
  @ApiResponse({ status: 403, description: 'ACCOUNT_NOT_ACTIVATED / ACCOUNT_LOCKED' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'U02 — Làm mới Access Token bằng Refresh Token' })
  @ApiResponse({ status: 200, description: 'Trả về cặp token mới (Refresh Token Rotation)' })
  @ApiResponse({ status: 401, description: 'INVALID_REFRESH_TOKEN' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'U02 — Đăng xuất (Redis Blacklist + thu hồi Refresh Token)' })
  @ApiResponse({ status: 200, description: 'Đăng xuất thành công' })
  @ApiResponse({ status: 401, description: 'Unauthorized / TOKEN_REVOKED' })
  logout(@CurrentUser() user: { id: number; jti?: string; exp?: number }, @Body() dto: LogoutDto) {
    return this.authService.logout(user, dto);
  }

  @Public()
  @Post('resend-activation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'G02 — Gửi lại email kích hoạt tài khoản (sinh token mới 24h)' })
  @ApiResponse({ status: 200, description: 'Đã gửi lại email kích hoạt' })
  @ApiResponse({ status: 400, description: 'ACCOUNT_ALREADY_ACTIVATED' })
  @ApiResponse({ status: 403, description: 'ACCOUNT_LOCKED' })
  @ApiResponse({ status: 404, description: 'USER_NOT_FOUND' })
  resendActivation(@Body() dto: ResendActivationDto) {
    return this.authService.resendActivation(dto);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Quên mật khẩu — Gửi mã OTP 6 chữ số qua email (hạn 15 phút)' })
  @ApiResponse({ status: 200, description: 'Đã gửi mã OTP 6 chữ số qua email' })
  @ApiResponse({ status: 403, description: 'ACCOUNT_NOT_ACTIVATED / ACCOUNT_LOCKED' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đặt lại mật khẩu mới bằng mã OTP 6 chữ số (thu hồi toàn bộ Refresh Token cũ)',
  })
  @ApiResponse({ status: 200, description: 'Đặt lại mật khẩu thành công' })
  @ApiResponse({
    status: 400,
    description: 'INVALID_OR_EXPIRED_OTP / INVALID_OTP / OTP_MAX_ATTEMPTS_EXCEEDED',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}
