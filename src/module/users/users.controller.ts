import { sendResolver } from '../common/http/api-response';
import { Controller, Get, Post, Body, Patch, Param, Delete, Res, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { Response } from 'express';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { UsersResolver } from './users.resolver';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AdminOnly, UserAccessGuard } from '../common/jwt-token/user-access.guard';
import { LoginUserDto } from './dto/login-user.dto';
import { EmailRequestDto } from './dto/email-request.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller('users')
export class UsersController {
  constructor(
    private readonly logger: MyLoggerService,
    private readonly usersService: UsersService,
    private readonly usersResolver: UsersResolver
  ) {}


  @Post()
  async create(@Body(new ValidationPipe({ transform: true })) createUserDto: CreateUserDto, @Res() res: Response): Promise<Object> {
    this.logger.log('(C) Creating user', UsersController.name);

    const salida = await this.usersResolver.create(createUserDto);

    return sendResolver(res, salida, 'wrapped');
  }

  @Get('/verify-account')
  async verifyAccount(@Query('token') token: string, @Res() res) {
    this.logger.log('(C) Verifying account', UsersController.name);
    const salida = await this.usersResolver.verifyEmail(token);
    return sendResolver(res, salida, 'wrapped');
  }

  @Get()
  @UseGuards(UserAccessGuard)
  @AdminOnly()
  async findAll(@Res() res: Response) {
    this.logger.log('(C) Getting all users', UsersController.name);
    
    const salida = await this.usersResolver.getAll();

    return sendResolver(res, salida, 'wrapped');
  }

  @Get(':id')
  @UseGuards(UserAccessGuard)
  async findOne(@Param('id') id: number) {
    this.logger.log('(C) Getting one user', UsersController.name);
    const salida = await this.usersResolver.getUserById(id); 
    return salida;
  }

  @Post('/edit/:id')
  @UseGuards(UserAccessGuard)
  async update(@Param('id') id: number, @Body(new ValidationPipe({ transform: true })) updateUserDto: UpdateUserDto, @Res() res: Response): Promise<Object> {
    this.logger.log('(C) Updating user '+id, UsersController.name);
    const salida = await this.usersResolver.editUser(id, updateUserDto);
    return sendResolver(res, salida, 'wrapped');
  }

  @Post('/edit/password/:id')
  @UseGuards(UserAccessGuard)
  async updatePassword(@Param('id') id: number, @Body(new ValidationPipe({ transform: true })) changePasswordDto: ChangePasswordDto, @Res() res: Response): Promise<Object> {
    this.logger.log('(C) Updating password '+id, UsersController.name);
    const salida = await this.usersResolver.changePassword(id, changePasswordDto);
    return sendResolver(res, salida, 'wrapped');
  }

  @Delete(':id')
  @UseGuards(UserAccessGuard)
  remove(@Param('id') id: string) {
    return this.usersService.remove(+id);
  }

  @Post('/login')
  async login(
    @Body(new ValidationPipe({ transform: true })) loginUserDto: LoginUserDto,
    @Res() res: Response
  ): Promise<Object> {

    this.logger.log(
      '(C) Login user',
      UsersController.name
    );

    const salida = await this.usersResolver.loginUser(loginUserDto);

    return sendResolver(res, salida, 'item');
  }

  @Post('/forgot-password')
  async forgotPassword(@Body(new ValidationPipe({ transform: true })) email: EmailRequestDto, @Res() res: Response): Promise<Object> {
    this.logger.log('(C) Forgot password', UsersController.name);
    const salida = await this.usersResolver.forgotPassword(email);
    return sendResolver(res, salida, 'item');
  }

  @Post('/reset-password')
  async resetPassword(@Body(new ValidationPipe({ transform: true })) resetPasswordDto: ResetPasswordDto, @Res() res: Response): Promise<Object> {
    this.logger.log('(C) Reset password', UsersController.name);
    const salida = await this.usersResolver.resetPassword(resetPasswordDto);
    return sendResolver(res, salida, 'item');
  }

  @Post('/resend-verification-email')
  async resendVerificationEmail(
    @Body(new ValidationPipe({ transform: true })) body: EmailRequestDto,
    @Res() res
  ) {
    this.logger.log(
      '(C) Resending verification email',
      UsersController.name
    );

    const salida = await this.usersResolver.resendVerificationEmail(body.email);

    return sendResolver(res, salida, 'wrapped');
  }
}
