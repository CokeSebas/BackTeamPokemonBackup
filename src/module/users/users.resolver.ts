import { MyLoggerService } from "../common/logger/myLogger.service";
import { PasswordEncriptService } from "../common/password-encript/password-encript.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UsersService } from "./users.service";
import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { UpdateUserDto } from "./dto/update-user.dto";
import { JwtTokenService } from "../common/jwt-token/jwt-token.service";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { MailService } from "../common/mail/mail.service";
import { LoginUserDto } from './dto/login-user.dto';
import { EmailRequestDto } from './dto/email-request.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class UsersResolver {
  constructor(
      private readonly usersService: UsersService,
      private readonly logger: MyLoggerService,
      private readonly passwordEncriptService: PasswordEncriptService,
      private readonly jwtTokenService: JwtTokenService,
      private readonly mailService: MailService
  ){}

  async create(createUserDto: CreateUserDto): Promise<Object> {
    const { email, passwordHash, provider } = createUserDto;

    this.logger.log('(R) Creating user: ', UsersResolver.name);

    let salida = [];

    // Verificar si el usuario ya existe
    const existingUser = await this.usersService.findOneByEmail(email);
    if (existingUser) {
      this.logger.error('El usuario ya existe', UsersResolver.name);
      //throw new ConflictException('El usuario ya existe');
      salida = [
        {
          message: 'El usuario ya existe',
          status: 'error',
          code: 202
        }
      ];
    }else{
      this.logger.verbose('Crear usuario', UsersResolver.name);

      // Hash de la contraseña si se registra de manera local
      let hashedPassword = '';
      if (provider === 'local') {
        hashedPassword = await this.passwordEncriptService.encriptPassword(passwordHash);
      }

      createUserDto.passwordHash = hashedPassword;
      createUserDto.isActive = false; // desactivar
        
      // Crear un nuevo usuario
      const user = await this.usersService.create(createUserDto);

      // Genera un token de verificación
      const tokenMail = await this.jwtTokenService.createToken('email', email);

      // Enviar correo de verificación
      await this.mailService.sendVerificationEmail(email, tokenMail);

      salida = [{
        message: 'Usuario creado correctamente',
        status: 'success',
        code: 200,
        data: { token: null }
      }];
    }
    return salida;
  }

  async verifyEmail(token: string): Promise<Object> {
    this.logger.log('(R) Verify email: ', UsersResolver.name);

    let tokenData;

    try {
      tokenData = await this.jwtTokenService.validateToken(token);
    } catch (error) {
      if (
        error?.name === 'TokenExpiredError' ||
        error?.cause?.name === 'TokenExpiredError'
      ) {
        throw new UnauthorizedException({
          message: 'El enlace de verificación ha expirado.',
          code: 'VERIFICATION_TOKEN_EXPIRED'
        });
      }

      throw new UnauthorizedException({
        message: 'El enlace de verificación no es válido.',
        code: 'VERIFICATION_TOKEN_INVALID'
      });
    }

    if (tokenData?.purpose || typeof tokenData?.email !== 'string' || !tokenData.email.trim()) {
      throw new UnauthorizedException('El enlace de verificación no es válido.');
    }
    const email = tokenData.email;

    const user = await this.usersService.findOneByEmail(email);
    if (user?.googleId && !user.passwordHash) {
      throw new UnauthorizedException('Esta cuenta se verifica mediante Google');
    }
    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    user.isActive = true;

    await this.usersService.verifyEmailUser(user);

    const tokenId = await this.jwtTokenService.createToken('userId',user.id);

    const data = {
      'user': {
        id: user.id,
        name: user.name,
        lastName: user.lastName,
        email: user.email,
        provider: user.provider,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        isActive: user.isActive,
        nickName: user.nickName,
        isOrganizer: user.isOrganizer,
        isAdmin: user.isAdmin,
      },
      'name': user.name,
      'lastName': user.lastName,
      'email': user.email,
      'avatarUrl': user.avatarUrl,
      'token': tokenId,
      'nickName': user.nickName,
      'id': user.id
    };

    let salida = [{
      data: data,
      message: 'Email verificado correctamente',
      status: 'success',
      code: 200,
    }];

    return salida;
  }

  async resendVerificationEmail(email: string): Promise<Object> {

    this.logger.log(
      '(R) Resending verification email: ' + email,
      UsersResolver.name
    );

    const normalizedEmail = String(email || '')
      .trim()
      .toLowerCase();

    if (
      !normalizedEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      throw new BadRequestException(
        'Debes ingresar un correo electrónico válido'
      );
    }

    // Buscar usuario
    const user = await this.usersService.findOneByEmail(
      normalizedEmail
    );

    // Respuesta genérica para evitar revelar cuentas existentes
    const salida = [{
      message: 'Si tu cuenta está pendiente de verificación, recibirás un nuevo enlace en tu correo. Revisa también la carpeta de spam.',
      status: 'success',
      code: 200
    }];

    if (!user || user.isActive) {
      return salida;
    }

    // Generar nuevo token de 24 horas
    const tokenMail = await this.jwtTokenService.createToken(
      'email',
      user.email
    );

    // Reenviar correo
    await this.mailService.sendVerificationEmail(
      user.email,
      tokenMail
    );

    return salida;
  }

  async getAll() {
    this.logger.log('(R) Getting all users: ', UsersResolver.name);
    let users = await this.usersService.findAll();

    let salida = [], datos = [];

    users.forEach(element => {
      let aux = {
        'id': element.id,
        'name': element.name,
        'lastName': element.lastName,
        'avatarUrl': element.avatarUrl,
        'nickName': element.nickName,
        "isOrganizer": element.isOrganizer,
        "isActive": element.isActive,
      }

      datos.push(aux);

    });

    salida = [{
      message: 'Usuarios obtenidos correctamente',
      status: 'success',
      code: 200,
      data: datos
    }];

    return salida;
  }

  async getUserById(id: number) {
    this.logger.log('(R) Getting user by id: ', UsersResolver.name);
    let user = await this.usersService.findOne(id);

    let salida = [], data = {};

    if(user){
      let avatarUrl = '';

      if(user.isActive == true){
        if(user.avatarUrl != ''){
          avatarUrl = user.avatarUrl;
        }else{
          avatarUrl = 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT0LY6fD3PfS3Vv6fzibjBVCWfO8TZ6bgJ6DA&s';
        }
        
        data = {
          'name': user.name,
          'lastName': user.lastName,
          'email': user.email,
          'avatarUrl': avatarUrl,
          'nickName': user.nickName,
          "isOrganizer": user.isOrganizer,
          "isAdmin": user.isAdmin,
        };
  
        salida = [{
          data: data,
          message: 'Usuario obtenido correctamente',
          status: 'success',
          code: 200,
        }]
      }else{
        salida = [{
          data: data,
          message: 'Usuario no activado',
          status: 'error',
          code: 404
        }];
      }

    }else{
      salida = [{
        message: 'Usuario no encontrado',
        status: 'error',
        code: 404
      }];
    }
    
    return salida;
  }

  async editUser(id: number, updateUserDto: UpdateUserDto): Promise<Object> {
    this.logger.log('(R) Edit user: '+id, UsersResolver.name);

    let salida = [], data = {};

    const userExists = await this.usersService.findOne(id);
    
    if(userExists){
      const { name, lastName, email, avatarUrl, nickName } = updateUserDto;
      const user = await this.usersService.update(id, { name, lastName, email, avatarUrl, nickName });
      
      if(user.affected == 1){
        
        data = {
          'name': updateUserDto.name,
          'lastName': updateUserDto.lastName,
          'email': updateUserDto.email,
          'avatarUrl': updateUserDto.avatarUrl,
        };
  
        salida = [{
          data: data,
          message: 'Usuario editado correctamente',
          status: 'success',
          code: 200,
        }];

  
      }else{
        salida = [{
          message: 'Hubo un error al editar',
          status: 'error',
          code: 500,
        }];
      }

    }else{
      salida = [{
        message: 'Usuario no encontrado',
        status: 'error',
        code: 404
      }]
    }

    return salida;
  }

  async changePassword(id: number, changePasswordDto: ChangePasswordDto): Promise<Object> {
    this.logger.log('(R) Change password: '+id, UsersResolver.name);
    const user =  await this.usersService.findOne(id);

    let salida = [], data = {};

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const isMatch = await this.passwordEncriptService.comparePassword(changePasswordDto.currentPassword, user.passwordHash);

    if (!isMatch) {
      throw new UnauthorizedException('La contraseña actual es incorrecta');
    }

    user.passwordHash = await this.passwordEncriptService.encriptPassword(changePasswordDto.newPassword); // Hash de la nueva contraseña
    
    const updatedUser = await this.usersService.updatePassword(user);

    if(updatedUser){
      data = {
        'name': user.name,
        'lastName': user.lastName,
        'email': user.email,
        'avatarUrl': user.avatarUrl,
      };

      salida = [{
        data: data,
        message: 'Contraseña cambiada correctamente',
        status: 'success',
        code: 200,
      }];

    }else{
      salida = [{
        message: 'Hubo un error al cambiar la contraseña',
        status: 'error',
        code: 202,
      }];
    }

    return salida;
  }

  async loginUser(loginUserDto: LoginUserDto): Promise<Object> {
    this.logger.log('(R) Login user: ', UsersResolver.name);

    let salida = [], data = {};

    const email = String(loginUserDto.email || '').trim().toLowerCase();

    const password = loginUserDto.passwordHash;

    // 1. Buscar usuario
    const user = await this.usersService.findOneByEmail(email);

    if (!user) {
      this.logger.error(
        'Credenciales incorrectas',
        UsersResolver.name
      );

      return [{
        message: 'Usuario o contraseña incorrecta',
        status: 'error',
        code: 401,
        errorCode: 'INVALID_CREDENTIALS'
      }];
    }

    // 2. Validar contraseña ANTES de comprobar activación
    const isPasswordValid =
      await this.passwordEncriptService.comparePassword(
        password,
        user.passwordHash
      );

    if (!isPasswordValid) {
      this.logger.error(
        'Contraseña incorrecta',
        UsersResolver.name
      );

      return [{
        message: 'Usuario o contraseña incorrecta',
        status: 'error',
        code: 401,
        errorCode: 'INVALID_CREDENTIALS'
      }];
    }

    // 3. Verificar si la cuenta está activa
    if (!user.isActive) {
      this.logger.warn(
        'Usuario pendiente de verificación',
        UsersResolver.name
      );

      return [{
        message: 'Tu cuenta todavía no está activa. Debes verificar tu correo electrónico antes de ingresar.',
        status: 'error',
        code: 403,
        errorCode: 'EMAIL_NOT_VERIFIED',
        canResendVerification: true
      }];
    }

    // 4. Generar token de autenticación
    const token = await this.jwtTokenService.createToken(
      'userId',
      user.id
    );

    // 5. Construir datos del usuario
    data = {
      name: user.name,
      lastName: user.lastName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      token: token,
      nickName: user.nickName,
      id: user.id
    };

    salida = [{
      data: data,
      message: 'Usuario autenticado correctamente',
      status: 'success',
      code: 200
    }];

    return salida;
  }

  async forgotPassword(email: EmailRequestDto): Promise<Object> {
    this.logger.log('(R) Forgot password: ', UsersResolver.name);
    // Genera un token de verificación
    const tokenMail = await this.jwtTokenService.createPasswordResetToken(email['email']);

    // Enviar correo de verificación
    await this.mailService.sendResetPasswordEmail(email['email'], tokenMail);

    const salida = [{
      message: 'Se envio un correo de verificación',
      status: 'success',
      code: 200
    }];

    return salida;
  }


  async resetPassword(resetPasswordDto: ResetPasswordDto): Promise<Object> {
    this.logger.log('(R) Reset password: ', UsersResolver.name);
    const token = resetPasswordDto.token;

    const newPassword = resetPasswordDto.newPassword;

    if (typeof token !== 'string' || typeof newPassword !== 'string' || !newPassword.trim()) {
      throw new BadRequestException('Token y contraseña son obligatorios');
    }
    let decoded: any;
    try {
      decoded = await this.jwtTokenService.validateToken(token);
    } catch {
      throw new UnauthorizedException('El enlace de recuperación no es válido o ha expirado');
    }
    if (decoded?.purpose !== 'password-reset' || typeof decoded.email !== 'string' || !decoded.email.trim()) {
      throw new UnauthorizedException('El enlace de recuperación no es válido o ha expirado');
    }

    const user = await this.usersService.findOneByEmail(decoded.email);
    if (user?.googleId && !user.passwordHash) {
      throw new UnauthorizedException('Esta cuenta no utiliza contraseña local');
    }

    let salida = [], data = {};

    if(!user) {
      this.logger.error('El usuario no existe', UsersResolver.name);

      salida = [{
        message: 'El usuario no existe',
        status: 'error',
        code: 404
      }];

      return salida;
    }

    const hashedPassword = await this.passwordEncriptService.encriptPassword(newPassword);

    user.passwordHash = hashedPassword;

    await this.usersService.updatePassword(user);

    data = {
      'name': user.name,
    };

    salida = [{
      data: data,
      message: 'Contraseña cambiada correctamente',
      status: 'success',
      code: 200,
    }];

    return salida;
  }



}
