import { BadRequestException } from '@nestjs/common';
import { TeamsService } from './teams.service';

describe('URLs de equipos almacenadas', () => {
  const teamRepo = { create: jest.fn(data => data), save: jest.fn(), update: jest.fn() };
  const subformats = { findOne: jest.fn().mockResolvedValue({ id: 7 }) };
  const service = new TeamsService(teamRepo as any, { log: jest.fn() } as any, subformats as any, {} as any, {} as any);
  beforeEach(() => jest.clearAllMocks());
  it('rechaza una URL no autorizada antes de crear un equipo', async () => {
    await expect(service.create({ urlPaste: 'http://127.0.0.1/private', subFormatId: 7 } as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(teamRepo.save).not.toHaveBeenCalled();
  });
  it('rechaza una URL no autorizada antes de modificar un equipo', async () => {
    await expect(service.update(1, { urlPaste: 'https://pokepast.es.evil.test/abc' }, 1)).rejects.toBeInstanceOf(BadRequestException);
    expect(teamRepo.update).not.toHaveBeenCalled();
  });
});
