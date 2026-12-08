import { BadRequestException } from '@nestjs/common';
import { TournamentRoundResultService } from './tournament-round-result.service';

describe('validación de resultados de ronda', () => {
  const roundRepo = { findOne: jest.fn().mockResolvedValue({ id: 5 }) };
  const manager = { delete: jest.fn(), create: jest.fn((_entity, rows) => rows), save: jest.fn() };
  const dataSource = { transaction: jest.fn(async callback => callback(manager)) };
  const service = new TournamentRoundResultService({} as any, roundRepo as any, dataSource as any);
  const report = (rows: string) => `<table class="report"><tr><th>Player</th><th>Section</th><th>W</th><th>L</th><th>D</th></tr>${rows}</table>`;
  const row = (name: string, section: string, wins: string, losses: string, draws: string) => `<tr><td>${name}</td><td>${section}</td><td>${wins}</td><td>${losses}</td><td>${draws}</td></tr>`;
  beforeEach(() => jest.clearAllMocks());
  it('guarda resultados numéricos y sección vacía como null', async () => {
    await expect(service.parseAndSave(1, report(row('Alice', '', '1', '0', '0')))).resolves.toEqual({ roundId: 5, results: 1 });
    expect(manager.create).toHaveBeenCalledWith(expect.anything(), [expect.objectContaining({ playerName: 'Alice', section: null, wins: 1, losses: 0, draws: 0 })]);
  });
  it.each(['vs.', '', '-1', '1.5', '1e2', '2147483648'])('rechaza el valor inválido %s antes de borrar resultados anteriores', async invalid => {
    await expect(service.parseAndSave(1, report(row('Alice', '1', '1', '0', '0') + row('Bob', '1', invalid, '0', '0')))).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(manager.delete).not.toHaveBeenCalled();
  });
  it('rechaza una tabla de emparejamientos en vez de interpretarla como resultados', async () => {
    const pairings = '<table class="report"><tr><th>Table</th><th>Name</th><th></th><th>Opponent</th></tr><tr><td>Bye</td><td>Alice</td><td></td><td></td></tr></table>';
    await expect(service.parseAndSave(1, pairings)).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });
});
