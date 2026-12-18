import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { Match } from '../../db/entities/match.entity';
import { MatchPokemon } from '../../db/entities/match-pokemon.entity';
import { CreateBulkMatchDto } from './dto/create-bulk-match.dto';
import { SaveMatchRunDto } from './dto/save-match-run.dto';
@Injectable()
export class MatchesService {
  constructor(
    @InjectRepository(Match)
    private readonly matchRepository: Repository<Match>,

    private readonly dataSource: DataSource,
  ) {}

  async createBulk(dto: CreateBulkMatchDto) {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const matchRepo = manager.getRepository(Match);

        const matches = dto.matches.map((m) => {
          const match = new Match();

          match.tournamentName = dto.tournamentName;
          match.opponentName = m.opponentName;
          match.result = m.result;
          match.round = m.round;
          match.user = dto.userId as any;

          match.pokemons = m.pokemons.map((p, index) => {
            const mp = new MatchPokemon();
            mp.pokemonId = p.id;
            mp.pokemonName = p.name;
            mp.slot = index + 1;
            return mp;
          });

          return match;
        });

        return await matchRepo.save(matches);
      });
    } catch (error) {
      // 🧨 error típico: UNIQUE constraint
      if (error.code === '23505') {
        throw new BadRequestException(
          'Ya existe una ronda registrada para este torneo',
        );
      }

      console.error(error);
      throw new BadRequestException('Error al guardar los matches');
    }
  }

  async saveRun({ userId, tournamentName, teamPokemonIds, matches }: SaveMatchRunDto) {
    if (teamPokemonIds === undefined && matches === undefined) {
      throw new BadRequestException('Envía el equipo o al menos una ronda');
    }

    try {
      await this.dataSource.transaction(async (manager) => {
        if (teamPokemonIds !== undefined) {
          // Serialize team replacements even when no slots exist yet.
          await manager.query(
            'SELECT pg_advisory_xact_lock($1::int, hashtext($2::text))',
            [userId, tournamentName],
          );
          await manager.query(
            'DELETE FROM match_run_team_pokemons WHERE user_id = $1 AND tournament_name = $2',
            [userId, tournamentName],
          );
          await manager.query(
            `INSERT INTO match_run_team_pokemons (user_id, tournament_name, pokemon_id, slot)
             SELECT $1, $2, pokemon_id, slot
             FROM unnest($3::int[]) WITH ORDINALITY AS team(pokemon_id, slot)`,
            [userId, tournamentName, teamPokemonIds],
          );
        }

        // Use a consistent lock order for overlapping batches.
        const rounds = [...(matches ?? [])].sort((a, b) => a.round - b.round);
        for (const round of rounds) {
          const [{ id }] = await manager.query(
            `INSERT INTO matches (user_id, tournament_name, round, opponent_name, result)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (user_id, tournament_name, round) DO UPDATE
             SET opponent_name = EXCLUDED.opponent_name, result = EXCLUDED.result
             RETURNING id`,
            [userId, tournamentName, round.round, round.opponentName, round.result],
          ) as { id: number }[];
          await manager.delete(MatchPokemon, { matchId: id });
          await manager.insert(MatchPokemon, round.pokemons.map((pokemon, index) => ({
            matchId: id,
            pokemonId: pokemon.id,
            pokemonName: pokemon.name,
            slot: index + 1,
          })));
        }
      });
    } catch (error) {
      if (error.code === '23503') {
        throw new BadRequestException('La run contiene una referencia inexistente');
      }
      if (error.code === '22003') {
        throw new BadRequestException('La run contiene un número fuera de rango');
      }
      throw error;
    }

    return { saved: true };
  }

  async getRunDetail(userId: number, tournamentName: string) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const matches = await this.getTournamentDetail(userId, tournamentName, manager);
      const team = await manager.query(
        `SELECT p.id, p.name, p.image_url AS image, team.slot
         FROM match_run_team_pokemons team
         JOIN list_pokemons p ON p.id = team.pokemon_id
         WHERE team.user_id = $1 AND team.tournament_name = $2
         ORDER BY team.slot`,
        [userId, tournamentName],
      );
      return { tournamentName, team, matches };
    });
  }

  async getUserTournamentStats(userId: number) {
    const result = await this.matchRepository
      .createQueryBuilder('m')
      .select('m.tournamentName', 'tournamentName')
      .addSelect('COUNT(*)', 'totalRounds')
      .addSelect(`
        SUM(CASE WHEN m.result = 'win' THEN 1 ELSE 0 END)
      `, 'wins')
      .addSelect(`
        SUM(CASE WHEN m.result = 'loss' THEN 1 ELSE 0 END)
      `, 'losses')
      .addSelect(`
        SUM(CASE WHEN m.result = 'tie' THEN 1 ELSE 0 END)
      `, 'ties')
      .addSelect('m.user_id', 'userId')
      .where('m.user_id = :userId', { userId })
      .groupBy('m.tournamentName, m.user_id')
      .orderBy('MIN(m.createdAt)', 'DESC', 'NULLS LAST')
      .addOrderBy('m.tournamentName', 'ASC')
      .getRawMany();

    // 🔥 calcular winrate
    return result.map(r => {
      const total = Number(r.totalRounds);
      const wins = Number(r.wins);

      return {
        userId: Number(r.userId),
        tournamentName: r.tournamentName,
        totalRounds: total,
        wins: Number(r.wins),
        losses: Number(r.losses),
        ties: Number(r.ties),
        winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      };
    });
  }

  async getTournamentDetail(
    userId: number,
    tournamentName: string,
    manager: EntityManager = this.dataSource.manager,
  ) {
    const result = await manager.query(
      `
      SELECT 
        m.id,
        m.round,
        m.opponent_name AS "opponentName",
        m.result,
        COALESCE(
          json_agg(
            json_build_object(
              'id', p.id,
              'name', p.name,
              'image', p.image_url,
              'slot', mp.slot
            )
            ORDER BY mp.slot
          ) FILTER (WHERE p.id IS NOT NULL),
          '[]'
        ) AS pokemons
      FROM matches m
      LEFT JOIN match_pokemons mp ON mp.match_id = m.id
      LEFT JOIN list_pokemons p ON p.id = mp.pokemon_id
      WHERE m.user_id = $1
        AND m.tournament_name = $2
      GROUP BY m.id
      ORDER BY m.round ASC;
      `,
      [userId, tournamentName],
    );

    return result;
  }
}
