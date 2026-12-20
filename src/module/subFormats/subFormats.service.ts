import { ConflictException, Injectable } from '@nestjs/common';
import { CreateSubFormatDto } from './dto/create-subformat.dto';
import { Repository } from 'typeorm';
import { MyLoggerService } from '../common/logger/myLogger.service';
import { InjectRepository } from '@nestjs/typeorm';
import { SubFormat } from '../../db/entities/subFormat.entity';
import { MoreThanOrEqual } from 'typeorm';

@Injectable()
export class SubFormatsService {

  constructor(
      @InjectRepository(SubFormat)
      private readonly subFormatRepository: Repository<SubFormat>,
      private readonly logger: MyLoggerService
  ) { }


  async create({ subFormatName, abrevSubFormat }: CreateSubFormatDto) {
    return this.subFormatRepository.manager.transaction(async manager => {
      // The table has no unique constraint on names. Serialize matching submissions.
      await manager.query('SELECT pg_advisory_xact_lock(hashtext(lower($1::text)))', [subFormatName]);
      const repository = manager.getRepository(SubFormat);
      const exists = await repository.createQueryBuilder('sf')
        .where('LOWER(TRIM(sf.subFormatName)) = LOWER(:name)', { name: subFormatName })
        .getExists();
      if (exists) throw new ConflictException('La regulación ya existe');
      return repository.save(repository.create({ subFormatName, abrevSubFormat: abrevSubFormat ?? null }));
    });
  }

  async findAll() {
    this.logger.log('(S) Fetching all subformats: ', SubFormatsService.name);

    return this.subFormatRepository.find({
      where: {
        id: MoreThanOrEqual(7),
      },
      order: {
        id: 'desc',
      },
    });
  }

  async findOne(id: number) {
    this.logger.log('(S) Fetching subformat by id: '+id, SubFormatsService.name);
    return this.subFormatRepository.findOne({ where: { id } });
  }

}
