import { Body, Controller, Get, Post, UseGuards, ValidationPipe } from '@nestjs/common';
import { SheetService } from './sheet.service';
import { SyncSheetDto } from './dto/sync-sheet.dto';
import { BulkOperationGuard } from '../../auth/bulk-operation.guard';

@Controller('sheet')
export class SheetController {
  constructor(private readonly sheetService: SheetService) {}

  //@Get()
  //async readSheet() {
  //  console.log('Syncing from Google Sheet...');
  //  return this.sheetService.syncFromGoogleSheet();
  //}

  @Post('sync-sheet')
  @UseGuards(BulkOperationGuard)
  async readSheet(@Body(new ValidationPipe({ transform: true })) body: SyncSheetDto) {
    console.log('Syncing from Google Sheet...');
    return this.sheetService.syncFromGoogleSheet(
      body.url,
      body.subFormatId,
    );
  }

  
}
