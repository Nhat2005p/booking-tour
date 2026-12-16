import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { In, IsNull, Repository } from 'typeorm';
import { AttachableType, UserStatus } from '../../common/constants/enums';
import { StorageService } from '../../common/storage/storage.service';
import { Attachment, RefreshToken, User } from '../../database/entities';
import {
  AdminUsersQueryDto,
  ChangePasswordDto,
  UpdateProfileDto,
  UpdateUserStatusDto,
} from './dto/users.dto';

const BCRYPT_SALT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(Attachment)
    private readonly attachmentRepository: Repository<Attachment>,
    private readonly storageService: StorageService,
  ) {}

  private sanitizeUser(user: User, avatarUrl: string | null = null) {
    return {
      id: Number(user.id),
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: user.status,
      avatarUrl,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private async getAvatarUrl(userId: number): Promise<string | null> {
    const avatar = await this.attachmentRepository.findOne({
      where: { attachableType: AttachableType.USER, attachableId: userId },
      order: { createdAt: 'DESC' },
    });
    return avatar?.url ?? null;
  }

  async getMyProfile(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }
    const avatarUrl = await this.getAvatarUrl(userId);
    return this.sanitizeUser(user, avatarUrl);
  }

  async updateMyProfile(userId: number, dto: UpdateProfileDto) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    if (dto.fullName !== undefined) {
      user.fullName = dto.fullName.trim();
    }
    if (dto.phone !== undefined) {
      user.phone = dto.phone.trim() || null;
    }

    const saved = await this.userRepository.save(user);
    const avatarUrl = await this.getAvatarUrl(userId);
    return this.sanitizeUser(saved, avatarUrl);
  }

  async changeMyPassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const isCurrentValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw new BadRequestException({
        errorCode: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect',
      });
    }

    user.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    await this.userRepository.save(user);

    // Revoke all active refresh tokens after password change
    await this.refreshTokenRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    return { message: 'Password updated successfully' };
  }

  async uploadAvatar(userId: number, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException({
        errorCode: 'INVALID_UPLOAD_FILE',
        message: 'Avatar image file is required',
      });
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    const oldAvatars = await this.attachmentRepository.find({
      where: { attachableType: AttachableType.USER, attachableId: userId },
    });

    const uploaded = await this.storageService.uploadImage('avatars', file);
    let saved: Attachment;
    try {
      const attachment = this.attachmentRepository.create({
        attachableType: AttachableType.USER,
        attachableId: userId,
        url: uploaded.url,
        fileName: file.originalname,
        fileType: file.mimetype,
        fileSize: file.size,
      });
      saved = await this.attachmentRepository.save(attachment);
    } catch (error) {
      await this.storageService.deleteByUrl(uploaded.url);
      throw error;
    }

    if (oldAvatars.length > 0) {
      await this.attachmentRepository.remove(oldAvatars);
      await Promise.all(oldAvatars.map((old) => this.storageService.deleteByUrl(old.url)));
    }

    return {
      id: saved.id,
      avatarUrl: saved.url,
      fileName: saved.fileName,
      fileType: saved.fileType,
      fileSize: saved.fileSize,
    };
  }

  async findAllForAdmin(query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const size = query.size ?? 20;

    const qb = this.userRepository.createQueryBuilder('user');

    if (query.keyword) {
      const kw = `%${query.keyword.trim().toLowerCase()}%`;
      qb.andWhere('(LOWER(user.email) LIKE :kw OR LOWER(user.fullName) LIKE :kw)', { kw });
    }
    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }
    if (query.status) {
      qb.andWhere('user.status = :status', { status: query.status });
    }

    qb.orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * size)
      .take(size);

    const [users, total] = await qb.getManyAndCount();

    // Batch fetch avatars with In(...) to avoid N+1 query
    const userIds = users.map((u) => Number(u.id));
    const avatarMap = new Map<number, string>();
    if (userIds.length > 0) {
      const avatars = await this.attachmentRepository.find({
        where: { attachableType: AttachableType.USER, attachableId: In(userIds) },
        order: { createdAt: 'DESC' },
      });
      for (const av of avatars) {
        const uid = Number(av.attachableId);
        if (!avatarMap.has(uid)) {
          avatarMap.set(uid, av.url);
        }
      }
    }

    return {
      data: users.map((u) => this.sanitizeUser(u, avatarMap.get(Number(u.id)) ?? null)),
      meta: {
        page,
        size,
        total,
        totalPages: Math.ceil(total / size),
      },
    };
  }

  async findOneForAdmin(id: number) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }
    const avatarUrl = await this.getAvatarUrl(id);
    return this.sanitizeUser(user, avatarUrl);
  }

  async updateUserStatus(adminId: number, targetUserId: number, dto: UpdateUserStatusDto) {
    if (adminId === targetUserId && dto.status === UserStatus.LOCKED) {
      throw new BadRequestException({
        errorCode: 'CANNOT_LOCK_SELF',
        message: 'Administrator cannot lock their own account',
      });
    }

    const user = await this.userRepository.findOne({ where: { id: targetUserId } });
    if (!user) {
      throw new NotFoundException({
        errorCode: 'RESOURCE_NOT_FOUND',
        message: 'User not found',
      });
    }

    user.status = dto.status;
    const saved = await this.userRepository.save(user);

    // QT8: Revoke all refresh tokens immediately when locking an account
    if (dto.status === UserStatus.LOCKED) {
      await this.refreshTokenRepository.update(
        { userId: targetUserId, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
    }

    const avatarUrl = await this.getAvatarUrl(targetUserId);
    return this.sanitizeUser(saved, avatarUrl);
  }
}
