import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { CommonModule } from '../common.module';
import { MailService } from '../mail/mail.service';
import { JwtTokenService } from './jwt-token.service';
import { Global, Module } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';

@Global()
@Module({
  providers: [{ provide: getDataSourceToken(), useValue: { entityMetadatas: [], options: { type: 'postgres' }, getRepository: () => ({}) } }],
  exports: [getDataSourceToken()],
})
class FakeDatabaseModule {}

describe('configuración JWT compartida', () => {
  const previousSecret = process.env.JWT_SECRET;
  afterAll(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const moduleBuilder = () => Test.createTestingModule({
    imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), FakeDatabaseModule, CommonModule],
  }).overrideProvider(MailService).useValue({});

  it('impide iniciar si JWT_SECRET no está configurado', async () => {
    delete process.env.JWT_SECRET;
    await expect(moduleBuilder().compile()).rejects.toThrow('JWT_SECRET es obligatorio');
  });

  it('firma y verifica con el secreto configurado y conserva las duraciones', async () => {
    process.env.JWT_SECRET = 'a-secret-used-only-for-the-test';
    const module = await moduleBuilder().compile();
    const tokens = module.get(JwtTokenService);
    const session = await tokens.validateToken(await tokens.createToken('userId', 1));
    const reset = await tokens.validateToken(await tokens.createPasswordResetToken('test@example.com'));
    expect(session.userId).toBe(1);
    expect(session.exp - session.iat).toBe(10800);
    const email = await tokens.validateToken(await tokens.createToken('email', 'test@example.com'));
    expect(email.exp - email.iat).toBe(86400);
    expect(reset.exp - reset.iat).toBe(3600);
    await module.close();
  });
});
