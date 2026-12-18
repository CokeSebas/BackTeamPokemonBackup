import { BadGatewayException, BadRequestException } from '@nestjs/common';
import axios from 'axios';
import * as dns from 'dns';
import * as https from 'https';
import { BlockList, isIP } from 'net';

type ExternalService = 'paste' | 'sheet';
const BLOCKED = new BlockList();
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
] as Array<[string, number]>) BLOCKED.addSubnet(address, bits, 'ipv4');
for (const [address, bits] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96],
  ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as Array<[string, number]>) BLOCKED.addSubnet(address, bits, 'ipv6');

export function validateExternalUrl(raw: unknown, service: ExternalService): URL {
  if (typeof raw !== 'string' || raw.length > 4096) throw new BadRequestException('URL externa inválida');
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new BadRequestException('URL externa inválida'); }
  const hosts = service === 'paste'
    ? ['pokepast.es']
    : ['docs.google.com', 'drive.google.com', 'docs.googleusercontent.com', 'drive.usercontent.google.com'];
  const allowedHost = hosts.includes(url.hostname) ||
    (service === 'sheet' && (
      url.hostname.endsWith('.docs.googleusercontent.com') ||
      /^doc-[a-z0-9-]+-sheets\.googleusercontent\.com$/.test(url.hostname)
    ));
  if (url.protocol !== 'https:' || !allowedHost || url.port || url.username || url.password || url.hash) {
    throw new BadRequestException('El destino de la URL externa no está permitido');
  }
  if (service === 'paste' && !/^\/[a-zA-Z0-9_-]+(?:\/json)?\/?$/.test(url.pathname)) {
    throw new BadRequestException('La URL de Poképast.es no es válida');
  }
  return url;
}

const safeAgent = new https.Agent({
  lookup: (hostname, options, callback) => {
    dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
      if (error) return callback(error, '', 0);
      if (!addresses.length || addresses.some(({ address, family }) =>
        !isIP(address) || (family === 6 && address.toLowerCase().startsWith('::ffff:')) ||
        BLOCKED.check(address, family === 6 ? 'ipv6' : 'ipv4'))) {
        return callback(new Error('Dirección de destino no permitida'), '', 0);
      }
      const family = typeof options === 'object' ? options.family : options;
      const usable = family ? addresses.filter(item => item.family === family) : addresses;
      if (!usable.length) return callback(new Error('No hay dirección de destino disponible'), '', 0);
      if (typeof options === 'object' && options.all) return (callback as any)(null, usable);
      return callback(null, usable[0].address, usable[0].family);
    });
  },
});

export async function fetchExternalText(raw: unknown, service: ExternalService, signal?: AbortSignal): Promise<string> {
  let url = validateExternalUrl(raw, service);
  for (let redirects = 0; redirects <= 3; redirects++) {
    let response;
    try {
      response = await axios.get<string>(url.toString(), {
        httpsAgent: safeAgent,
        proxy: false,
        maxRedirects: 0,
        timeout: 10000,
        signal,
        maxContentLength: service === 'sheet' ? 5 * 1024 * 1024 : 1024 * 1024,
        responseType: 'text',
        transformResponse: [data => data],
        validateStatus: status => status >= 200 && status < 400,
      });
    } catch {
      throw new BadGatewayException('No fue posible descargar el contenido externo');
    }
    if (response.status >= 300) {
      if (redirects === 3 || typeof response.headers.location !== 'string') throw new BadGatewayException('Redirección externa inválida');
      let target: string;
      try { target = new URL(response.headers.location, url).toString(); }
      catch { throw new BadGatewayException('Redirección externa inválida'); }
      url = validateExternalUrl(target, service);
      continue;
    }
    if (typeof response.data !== 'string') throw new BadGatewayException('Respuesta externa inválida');
    return response.data;
  }
  throw new BadGatewayException('Demasiadas redirecciones');
}

export async function fetchPasteJson(raw: unknown, signal?: AbortSignal): Promise<any> {
  const body = await fetchExternalText(raw, 'paste', signal);
  let data: any;
  try { data = JSON.parse(body); }
  catch { throw new BadGatewayException('La respuesta de Poképast.es no es JSON válido'); }
  if (!data || typeof data.paste !== 'string') throw new BadGatewayException('El Poképaste no contiene datos válidos');
  return data;
}

export function pasteJsonUrl(raw: unknown): string {
  const url = validateExternalUrl(raw, 'paste');
  url.pathname = url.pathname.replace(/\/$/, '');
  if (!url.pathname.endsWith('/json')) url.pathname += '/json';
  return url.toString();
}
