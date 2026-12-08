import { Controller, Get, Global, Module, SetMetadata, UseGuards } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { TournamentAccessGuard, TOURNAMENT_ID_SOURCE } from './tournament-access.guard';
import { TournamentAccessModule } from './tournament-access.module';
import { MailService } from '../common/mail/mail.service';

@Controller('guard-check')
class GuardCheckController {
  @Get(':id')
  @UseGuards(TournamentAccessGuard)
  @SetMetadata(TOURNAMENT_ID_SOURCE, 'id')
  get() { return 'ok'; }
}

@Global()
@Module({
  providers: [{ provide: getDataSourceToken(), useValue: { entityMetadatas: [], options: { type: 'postgres' }, getRepository: () => ({}) } }],
  exports: [getDataSourceToken()],
})
class FakeDatabaseModule {}

@Module({ imports: [TournamentAccessModule], controllers: [GuardCheckController] })
class GuardConsumerModule {}

describe('integración del módulo de permisos de torneos', () => {
  it('resuelve el guard y sus dependencias desde un módulo consumidor', async () => {
    const previousSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-only-secret';
    try {
      const module = await Test.createTestingModule({
        imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), FakeDatabaseModule, GuardConsumerModule],
      }).overrideProvider(MailService).useValue({}).compile();
      const app = module.createNestApplication();
      await app.init();
      await app.close();
    } finally {
      if (previousSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previousSecret;
    }
  });
});
