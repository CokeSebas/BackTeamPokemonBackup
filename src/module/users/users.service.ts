import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from '../../db/entities/user.entity';
import { QueryFailedError, Raw, Repository } from 'typeorm';
import { MyLoggerService } from '../common/logger/myLogger.service';

@Injectable()
export class UsersService {

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly logger: MyLoggerService,
  ) {}

  
  async create(createUserDto: CreateUserDto): Promise<User> {
    this.logger.log('(S) Creating user: ', UsersService.name);
    // Crear un nuevo usuario
    const { name, lastName, email, passwordHash, avatarUrl, provider, nickName } = createUserDto;
    const user = this.userRepository.create({ name, lastName, email, passwordHash, avatarUrl, provider, nickName, isActive: false, isOrganizer: false, isAdmin: false });
    return this.userRepository.save(user);  // Guardar el nuevo usuario en la base de datos
  }

  async findAll() {
    this.logger.log('(S) Getting all users: ', UsersService.name);
    return this.userRepository.find({
      select: ['id', 'name', 'lastName', 'avatarUrl', 'nickName', 'isOrganizer', 'isActive'],
    });
  }

  async findOrCreateGoogleUser(profile: Pick<User, 'googleId' | 'email' | 'name' | 'lastName'>) {
    const where = { googleId: profile.googleId };
    const existing = await this.userRepository.findOne({ where });
    if (existing) return existing;

    const emailExists = await this.userRepository.existsBy({
      email: Raw((column) => `LOWER(${column}) = :email`, { email: profile.email }),
    });
    if (emailExists) {
      // A concurrent callback may have registered this same Google identity.
      const registered = await this.userRepository.findOne({ where });
      if (registered) return registered;
      throw new ConflictException('El correo pertenece a otra cuenta');
    }

    try {
      return await this.userRepository.save(this.userRepository.create({
        ...profile,
        nickName: profile.name,
        provider: 'google',
        isActive: true,
        isOrganizer: false,
        isAdmin: false,
      }));
    } catch (error) {
      if (!(error instanceof QueryFailedError) || error.driverError?.code !== '23505') throw error;
      const registered = await this.userRepository.findOne({ where });
      if (registered) return registered;
      throw new ConflictException('No se pudo registrar la cuenta de Google');
    }
  }

  findSessionProfile(id: number) {
    return this.userRepository.findOne({
      where: { id },
      select: ['id', 'name', 'lastName', 'email', 'nickName', 'avatarUrl',
        'provider', 'isActive', 'isOrganizer', 'isAdmin'],
    });
  }

  async findOneByEmail(email: string) {
    this.logger.log('(S) Getting user by email: '+email, UsersService.name);
    return this.userRepository.findOne({ where: { email } });
  }
  
  async findOne(id: number) {
    this.logger.log('(S) Getting user by id: '+id, UsersService.name);
    return this.userRepository.findOne({ where: { id } });
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    this.logger.log('(S) Updating user: '+id, UsersService.name);
    return this.userRepository.update(id, updateUserDto);
  }

  async updatePassword(user: User) {
    this.logger.log('(S) Updating user password: '+user.id, UsersService.name);
    return this.userRepository.save(user);
  }

  async verifyEmailUser(user: User) {
    this.logger.log('(S) Verifying user email: '+user.id, UsersService.name);
    return this.userRepository.save(user);
  }

  remove(id: number) {
    return `This action removes a #${id} user`;
  }
}
