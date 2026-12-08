import { BadRequestException } from '@nestjs/common';

export const HTML_UPLOAD_OPTIONS = { limits: { fileSize: 1024 * 1024 } };

export function validateHtmlUpload(file: Express.Multer.File): string {
  if (!file) throw new BadRequestException('Archivo no enviado');
  if (!/\.html?$/i.test(file.originalname)) {
    throw new BadRequestException('El archivo debe ser HTML');
  }
  const html = file.buffer.toString('utf-8');
  if (!/<[a-z][\s\S]*?>/i.test(html)) {
    throw new BadRequestException('El archivo no contiene HTML válido');
  }
  return html;
}
