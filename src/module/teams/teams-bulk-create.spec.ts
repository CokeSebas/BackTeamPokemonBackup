import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CreateTeamDto } from './dto/create-team.dto';
import { TeamsService } from './teams.service';

describe('creación por lotes de equipos desde Poképaste', () => {
  const subformat = { id: 7 };
  const subformatRepository = { findOne: jest.fn() };
  const repository = { create: jest.fn((data) => data), save: jest.fn() };
  const service = new TeamsService(repository as any, { log: jest.fn() } as any, subformatRepository as any, {} as any, {} as any);
  const makeTeam = (index: number): CreateTeamDto => ({
    teamName: `Equipo ${index}`, urlPaste: `https://pokepast.es/${index}`,
    formatId: 1, userId: 2, subFormatId: 7, isPublic: true,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    subformatRepository.findOne.mockResolvedValue(subformat);
    repository.save.mockImplementation(async (entities) => entities);
  });

  it('consulta el subformato una vez y guarda lotes secuenciales de hasta 50', async () => {
    const teams = Array.from({ length: 121 }, (_, index) => makeTeam(index));
    let active = 0;
    let maxActive = 0;
    repository.save.mockImplementation(async (entities) => {
      active++;
      maxActive = Math.max(active, maxActive);
      await Promise.resolve();
      active--;
      return entities;
    });
    await service.createBulkFromPastes(teams, 7);
    expect(subformatRepository.findOne).toHaveBeenCalledTimes(1);
    expect(repository.save.mock.calls.map(([batch]) => batch.length)).toEqual([50, 50, 21]);
    expect(maxActive).toBe(1);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({
      teamName: 'Equipo 0', urlPaste: 'https://pokepast.es/0', userId: 2, isPublic: true, subformat,
    }));
  });

  it('no consulta ni guarda si no hay equipos nuevos', async () => {
    await service.createBulkFromPastes([], 7);
    expect(subformatRepository.findOne).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('rechaza un subformato inexistente antes de guardar', async () => {
    subformatRepository.findOne.mockResolvedValue(null);
    await expect(service.createBulkFromPastes([makeTeam(1)], 7)).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('valida todas las URL y subformatos antes de guardar el primer lote', async () => {
    const teams = Array.from({ length: 51 }, (_, index) => makeTeam(index));
    teams[50].urlPaste = 'https://example.com/no';
    await expect(service.createBulkFromPastes(teams, 7)).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.save).not.toHaveBeenCalled();
    teams[50] = { ...makeTeam(50), subFormatId: 8 };
    await expect(service.createBulkFromPastes(teams, 7)).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('detiene los lotes posteriores cuando falla un guardado', async () => {
    repository.save.mockRejectedValueOnce(new Error('error de base de datos'));
    await expect(service.createBulkFromPastes(Array.from({ length: 51 }, (_, index) => makeTeam(index)), 7)).rejects.toThrow('error de base de datos');
    expect(repository.save).toHaveBeenCalledTimes(1);
  });
});
