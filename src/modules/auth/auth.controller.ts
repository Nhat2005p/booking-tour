import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { AuthService } from './auth.service';
import {
  ActivateAccountDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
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
}
