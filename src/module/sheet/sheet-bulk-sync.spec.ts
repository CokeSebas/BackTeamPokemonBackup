import { SheetService } from './sheet.service';
import * as externalUrl from '../common/external-url/external-url';

describe('sincronización de equipos desde Sheets', () => {
  const teams = { findExistingNormalizedUrlPastes: jest.fn(), createBulkFromPastes: jest.fn() };
  const resolver = { updateImportedTeamImages: jest.fn() };
  const notifications = { createNotification: jest.fn() };
  const service = new SheetService(teams as any, resolver as any, notifications as any);

  beforeEach(() => {
    jest.clearAllMocks();
    teams.findExistingNormalizedUrlPastes.mockResolvedValue(['https://pokepast.es/existing']);
    teams.createBulkFromPastes.mockResolvedValue([{ id: 42, urlPaste: 'https://pokepast.es/new' }]);
    resolver.updateImportedTeamImages.mockResolvedValue({ updated: 1, failedTeamIds: [] });
    notifications.createNotification.mockResolvedValue({});
    jest.spyOn(externalUrl, 'fetchExternalText').mockResolvedValue([
      'Team Description,Pokepaste,EVs,Tournament / Event,Link to Source',
      'Existente,https://pokepast.es/existing,yes,Torneo,https://source.example',
      'Nuevo,https://pokepast.es/new,yes,Torneo,https://source.example',
      'Sin EVs,https://pokepast.es/ignored,no,Torneo,https://source.example',
    ].join('\n'));
  });
  afterEach(() => jest.restoreAllMocks());

  it('envía solo los equipos nuevos al guardado por lotes y conserva la respuesta', async () => {
    const result = await service.syncFromGoogleSheet('https://docs.google.com/spreadsheets/d/test/export?format=csv', 7);
    expect(teams.findExistingNormalizedUrlPastes).toHaveBeenCalledWith(['https://pokepast.es/existing', 'https://pokepast.es/new']);
    expect(teams.createBulkFromPastes).toHaveBeenCalledWith([expect.objectContaining({
      teamName: 'Nuevo', urlPaste: 'https://pokepast.es/new', userId: 2, isPublic: true, subFormatId: 7,
    })], 7);
    expect(result).toMatchObject({ totalTeamsCsv: 2, totalNewTeams: 1, newTeams: [expect.objectContaining({ teamDescription: 'Nuevo' })] });
    expect(notifications.createNotification).toHaveBeenCalledTimes(1);
    expect(resolver.updateImportedTeamImages).toHaveBeenCalledWith([{ id: 42, urlPaste: 'https://pokepast.es/new' }]);
    expect(result.imageUpdate).toEqual({ updated: 1, failedTeamIds: [] });
  });

  it('no genera notificación ni actualiza imágenes si falla el guardado', async () => {
    teams.createBulkFromPastes.mockRejectedValue(new Error('falló la base de datos'));
    await expect(service.syncFromGoogleSheet('https://docs.google.com/spreadsheets/d/test/export?format=csv', 7)).rejects.toThrow('falló la base de datos');
    expect(notifications.createNotification).not.toHaveBeenCalled();
    expect(resolver.updateImportedTeamImages).not.toHaveBeenCalled();
  });

  it('normaliza mayúsculas, espacios, parámetros y barra final antes de buscar', async () => {
    jest.spyOn(externalUrl, 'fetchExternalText').mockResolvedValue([
      'Team Description,Pokepaste,EVs',
      'Existente,  HTTPS://POKEPAST.ES/EXISTING/?source=sheet  ,yes',
    ].join('\n'));
    teams.createBulkFromPastes.mockResolvedValue([]);
    const result = await service.syncFromGoogleSheet('https://docs.google.com/spreadsheets/d/test/export?format=csv', 7);
    expect(teams.findExistingNormalizedUrlPastes).toHaveBeenCalledWith(['https://pokepast.es/existing']);
    expect(result.totalNewTeams).toBe(0);
    expect(notifications.createNotification).not.toHaveBeenCalled();
  });
});
