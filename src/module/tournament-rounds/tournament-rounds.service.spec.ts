import { TournamentRoundsService } from './tournament-rounds.service';

describe('importación de emparejamientos con bye', () => {
  const manager = { create: jest.fn((_entity, value) => value), save: jest.fn(async value => { value.id = 7; return value; }) };
  const dataSource = { transaction: jest.fn(async callback => callback(manager)) };
  const service = new TournamentRoundsService({} as any, {} as any, dataSource as any);
  const report = (byeLabel: string) => `
    <h3>Pairings - Round 2</h3><h3>Categoría Máster</h3>
    <table class="report"><tr><th>Table</th><th>Name</th><th></th><th>Opponent</th></tr>
      <tr><td>1</td><td>Alice (1/0/0 (3))</td><td>vs.</td><td>Bob (0/1/0 (0))</td></tr>
      <tr><td>${byeLabel}</td><td>Carol (1/1/0 (3))</td><td></td><td></td></tr>
      <tr><td>1</td><td>Bob (0/1/0 (0))</td><td>vs.</td><td>Alice (1/0/0 (3))</td></tr>
    </table>`;
  beforeEach(() => jest.clearAllMocks());
  it.each(['Bye', 'Pase automático'])('guarda %s sin mesa ni oponente y evita duplicar mesas', async label => {
    const result = await service.parseAndSave(report(label), 10);
    expect(result.pairings).toBe(2);
    const data = manager.create.mock.calls[0][1];
    expect(data.pairings).toEqual(expect.arrayContaining([
      expect.objectContaining({ playerName: 'Carol', tableNumber: null, opponentName: null, opponentRecord: null, isBye: true }),
      expect.objectContaining({ playerName: 'Alice', opponentName: 'Bob', tableNumber: 1, isBye: false }),
    ]));
  });
});
