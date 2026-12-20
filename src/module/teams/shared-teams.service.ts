import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { DataSource } from 'typeorm';
import { AppEvent } from '../../db/entities/app-events.entity';
import { AppEventService } from '../app-event/app-event.service';
import { pasteJsonUrl } from '../common/external-url/external-url';
import { TeamsResolver } from './teams.resolver';
import { TeamsService } from './teams.service';

function field(value: unknown): string {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > 100 || /[\r\n]/.test(value)) {
    throw new BadRequestException('Invalid team field');
  }
  return value.trim();
}

@Injectable()
export class SharedTeamsService {
  constructor(
    private readonly db: DataSource,
    private readonly teams: TeamsService,
    private readonly resolver: TeamsResolver,
    private readonly events: AppEventService,
  ) {}

  async create(id: number, userId: number | null) {
    if (id < 1 || id > 2147483647) throw new BadRequestException();
    const team = await this.teams.findOneJoin(id, userId === null);
    if (!team || (!team.isPublic && (userId === null || team.userId !== userId))) {
      throw new NotFoundException();
    }
    const paste = await this.resolver.getTeamJson(pasteJsonUrl(team.urlPaste));
    const detail = await this.resolver.getDetailTeam(paste, team, false, async () => true);
    if (!detail || !('pokemons' in detail) || !detail.pokemons.length || detail.pokemons.length > 6) {
      throw new BadRequestException('Invalid team');
    }
    const cards = detail.pokemons.map(p => {
      if (!('species' in p) || !field(p.species) || !Array.isArray(p.moves) || p.moves.length > 4) {
        throw new BadRequestException('Invalid card');
      }
      return { species: field(p.species), item: field(p.item), ability: field(p.ability),
        nature: field(p.nature), moves: p.moves.map(field).filter(Boolean) };
    });
    // Scope reuse to the creator, so another user cannot inherit their metrics.
    const fingerprint = createHash('sha256').update(JSON.stringify([userId, cards])).digest('hex');
    return this.db.transaction(async manager => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = randomBytes(12).toString('base64url');
        const [created] = await manager.query(
          `INSERT INTO shared_teams (code, team_id, user_id, team_data, fingerprint)
           VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`,
          [code, id, userId, JSON.stringify(cards), fingerprint],
        );
        if (created) {
          await this.events.createEvent({
            userId, eventType: 'SHARED_TEAM_CREATED',
            actionType: JSON.stringify({ sharedTeamId: created.id, teamId: id }),
          }, manager.getRepository(AppEvent));
          return { code };
        }
        const [existing] = await manager.query(
          'SELECT code FROM shared_teams WHERE team_id=$1 AND fingerprint=$2 AND is_active',
          [id, fingerprint],
        );
        if (existing) return { code: existing.code as string };
      }
      throw new ServiceUnavailableException();
    });
  }

  async open(code: string) {
    if (!/^[\w-]{16}$/.test(code)) throw new NotFoundException();
    const [rows] = await this.db.query(
      `UPDATE shared_teams SET views_count=views_count+1, last_viewed_at=now()
       WHERE code=$1 AND is_active
       RETURNING team_data AS team, views_count AS "viewsCount", created_at AS "createdAt"`,
      [code],
    );
    if (!rows.length) throw new NotFoundException();
    return rows[0];
  }
}
