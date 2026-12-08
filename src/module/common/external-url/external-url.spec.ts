import { BadGatewayException, BadRequestException } from '@nestjs/common';
import axios from 'axios';
import * as dns from 'dns';
import { fetchExternalText, fetchPasteJson, pasteJsonUrl, validateExternalUrl } from './external-url';

describe('protección de solicitudes externas', () => {
  afterEach(() => jest.restoreAllMocks());
  it.each([
    'http://pokepast.es/123', 'https://pokepast.es.evil.example/123',
    'https://pokepast.es@127.0.0.1/123', 'https://127.0.0.1/123',
    'https://pokepast.es:444/123', 'https://pokepast.es/123#fragment',
    'https://pokepast.es/../admin/secret',
  ])('rechaza destinos de Poképaste inválidos: %s', url => {
    expect(() => validateExternalUrl(url, 'paste')).toThrow(BadRequestException);
  });
  it('construye el enlace JSON sin perder los parámetros', () => {
    expect(pasteJsonUrl('https://pokepast.es/abc/?foo=bar')).toBe('https://pokepast.es/abc/json?foo=bar');
  });
  it('rechaza redirecciones a destinos ajenos antes de realizar otra solicitud', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({ status: 302, headers: { location: 'http://127.0.0.1/private' } } as any);
    await expect(fetchExternalText('https://docs.google.com/spreadsheets/d/example', 'sheet')).rejects.toBeInstanceOf(BadRequestException);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('permite redirecciones aprobadas con límites y sin proxy', async () => {
    const get = jest.spyOn(axios, 'get')
      .mockResolvedValueOnce({ status: 307, headers: { location: 'https://doc-0s-c8-sheets.googleusercontent.com/export?format=csv' } } as any)
      .mockResolvedValueOnce({ status: 200, headers: {}, data: 'name,value' } as any);
    await expect(fetchExternalText('https://docs.google.com/spreadsheets/d/example', 'sheet')).resolves.toBe('name,value');
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[0][1]).toEqual(expect.objectContaining({ timeout: 10000, maxRedirects: 0, proxy: false, maxContentLength: 5 * 1024 * 1024 }));
  });
  it('no permite otros subdominios de googleusercontent', () => {
    expect(() => validateExternalUrl('https://evil-sheets.googleusercontent.com/export', 'sheet')).toThrow(BadRequestException);
    expect(() => validateExternalUrl('https://doc-0s-c8-sheets.googleusercontent.com.evil.test/export', 'sheet')).toThrow(BadRequestException);
  });
  it('limita las redirecciones y rechaza JSON inválido', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({ status: 302, headers: { location: '/abc' } } as any);
    await expect(fetchExternalText('https://pokepast.es/abc', 'paste')).rejects.toBeInstanceOf(BadGatewayException);
    expect(get).toHaveBeenCalledTimes(4);
    get.mockResolvedValue({ status: 200, headers: {}, data: '<html>error</html>' } as any);
    await expect(fetchPasteJson('https://pokepast.es/abc/json')).rejects.toBeInstanceOf(BadGatewayException);
  });
  it('rechaza respuestas DNS privadas y usa únicamente direcciones verificadas', async () => {
    const get = jest.spyOn(axios, 'get').mockResolvedValue({ status: 200, headers: {}, data: 'ok' } as any);
    await fetchExternalText('https://docs.google.com/spreadsheets/d/example', 'sheet');
    const lookup = (get.mock.calls[0][1].httpsAgent as any).options.lookup;
    const dnsLookup = jest.spyOn(dns, 'lookup');
    dnsLookup.mockImplementation(((_host, _options, callback) => callback(null, [
      { address: '8.8.8.8', family: 4 }, { address: '127.0.0.1', family: 4 },
    ])) as any);
    const blocked = await new Promise(resolve => lookup('docs.google.com', { family: 0 }, (error: Error) => resolve(error)));
    expect(blocked).toBeInstanceOf(Error);
    dnsLookup.mockImplementation(((_host, _options, callback) => callback(null, [{ address: '8.8.8.8', family: 4 }])) as any);
    const approved = await new Promise(resolve => lookup('docs.google.com', { family: 0 }, (error: Error, address: string) => resolve({ error, address })));
    expect(approved).toEqual({ error: null, address: '8.8.8.8' });
  });
});
