import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { TournamentTopPlayer } from '../../db/entities/tournament-top-player.entity';
import { TournamentTopPlayerPokemon } from '../../db/entities/tournament-top-player-pokemon.entity';
import { CreateTournamentTopPlayerDto } from './dto/create-tournament-top-player.dto';
import { Tournaments } from '../../db/entities/tournaments.entity';
import { Pokemon } from '../../db/entities/list-pokemons.entity';
import { CreateTournamentTopDto } from './dto/create-tournament-top.dto';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class TournamentTopPlayerService {
  constructor(
    @InjectRepository(TournamentTopPlayer)
    private readonly topPlayerRepo: Repository<TournamentTopPlayer>,

    private notificationService: NotificationService,
    private readonly dataSource: DataSource,
  ) {}

  // ===============================
  // Crear jugador Top
  // ===============================
  async create(
    dto: CreateTournamentTopPlayerDto,
  ): Promise<TournamentTopPlayer> {
    const { tournamentId, position, firstName, lastName, pokemons } = dto;

    return this.dataSource.transaction(async (manager) => {
      const tournamentRepo = manager.getRepository(Tournaments);
      const topPlayerRepo = manager.getRepository(TournamentTopPlayer);
      const topPlayerPokemonRepo = manager.getRepository(
        TournamentTopPlayerPokemon,
      );
      const pokemonRepo = manager.getRepository(Pokemon);
      const tournament = await tournamentRepo.findOne({
        where: { id: tournamentId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!tournament) {
        throw new NotFoundException('Torneo no encontrado');
      }

      // 2️⃣ Validar posición única
      const positionExists = await topPlayerRepo.findOne({
        where: { tournamentId, position },
      });

      if (positionExists) {
        throw new BadRequestException(
          `La posición ${position} ya existe en este torneo`,
        );
      }

      // 3️⃣ Validar cantidad Pokémon
      if (!Array.isArray(pokemons) || pokemons.length !== 6) {
        throw new BadRequestException(
          'El jugador debe tener exactamente 6 Pokémon',
        );
      }

      // 4️⃣ Validar Pokémon existentes
      const pokemonIds = pokemons.map((p) => p.pokemonId);
      const existingPokemons = await pokemonRepo.findBy({ id: In(pokemonIds) });

      if (existingPokemons.length !== 6) {
        throw new BadRequestException('Uno o más Pokémon no existen');
      }

      // 5️⃣ Crear jugador Top
      const topPlayer = topPlayerRepo.create({
        tournamentId,
        position,
        firstName,
        lastName,
      });

      const savedTopPlayer = await topPlayerRepo.save(topPlayer);

      // 6️⃣ Crear relación Pokémon
      const topPlayerPokemons = pokemons.map((p) =>
        topPlayerPokemonRepo.create({
          topPlayerId: savedTopPlayer.id,
          pokemonId: p.pokemonId,
          slot: p.slot,
        }),
      );

      await topPlayerPokemonRepo.save(topPlayerPokemons);

      // 7️⃣ Retornar jugador completo
      return topPlayerRepo.findOne({
        where: { id: savedTopPlayer.id },
        relations: ['pokemons', 'pokemons.pokemon'],
      });
    });
  }

  // ===============================
  // Obtener Top por torneo
  // ===============================
  async findByTournament(tournamentId: number): Promise<TournamentTopPlayer[]> {
    //console.log('(S)Obteniendo tops para el torneo ID:', tournamentId);

    return this.topPlayerRepo.find({
      where: { tournamentId },
      relations: ['tournament', 'pokemons', 'pokemons.pokemon'],
      order: {
        position: 'ASC',
        pokemons: {
          slot: 'ASC',
        },
      },
    });
  }

  async createTop(dto: CreateTournamentTopDto) {
    const { tournamentId, players, formatoTorneo } = dto;
    if (!Array.isArray(players) || !players.length)
      throw new BadRequestException('Debe indicar al menos un jugador');
    if (formatoTorneo !== 'vgc' && formatoTorneo !== 'tcg')
      throw new BadRequestException('Formato de torneo no soportado');
    if (
      players.some(
        (player) =>
          !player ||
          !Array.isArray(player.pokemons) ||
          player.pokemons.some((name) => typeof name !== 'string'),
      )
    ) {
      throw new BadRequestException('La lista de Pokémon no es válida');
    }

    return this.dataSource.transaction(async (manager) => {
      const tournamentRepo = manager.getRepository(Tournaments);
      const topPlayerRepo = manager.getRepository(TournamentTopPlayer);
      const topPlayerPokemonRepo = manager.getRepository(
        TournamentTopPlayerPokemon,
      );
      const pokemonRepo = manager.getRepository(Pokemon);
      const tournament = await tournamentRepo.findOne({
        where: { id: tournamentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!tournament) throw new NotFoundException('Torneo no encontrado');
      const existingPlayers = await topPlayerRepo.find({
        where: { tournamentId },
        select: ['position'],
      });
      const occupiedPositions = new Set(
        existingPlayers.map((player) => player.position),
      );
      const names = [...new Set(players.flatMap((player) => player.pokemons))];
      const allPokemons = names.length
        ? await pokemonRepo.findBy({ name: In(names) })
        : [];
      const pokemonByName = new Map(
        allPokemons.map((pokemon) => [pokemon.name, pokemon]),
      );
      const prepared = players.map((player, index) => {
        const position = index + 1;
        if (occupiedPositions.has(position))
          throw new BadRequestException(
            `La posición ${position} ya existe en este torneo`,
          );
        if (player.pokemons.some((name) => !pokemonByName.has(name))) {
          throw new BadRequestException(
            `Uno o más Pokémon no existen para ${player.name} ${player.lastName}`,
          );
        }
        const pokemons = [...new Set(player.pokemons)]
          .map((name) => pokemonByName.get(name))
          .filter((pokemon): pokemon is Pokemon => !!pokemon);

        switch (formatoTorneo) {
          case 'vgc':
            if (pokemons.length < 4 || pokemons.length > 6) {
              throw new BadRequestException(
                `Formato VG permite entre 4 y 6 Pokémon para ${player.name} ${player.lastName}`,
              );
            }
            break;

          case 'tcg':
            if (pokemons.length < 1) {
              throw new BadRequestException(
                `Formato TCG requiere al menos 1 Pokémon para ${player.name} ${player.lastName}`,
              );
            }
            break;
        }
        return { player, position, pokemons };
      });

      for (const { player, position, pokemons } of prepared) {
        const topPlayer = await topPlayerRepo.save({
          tournamentId,
          position,
          firstName: player.name,
          lastName: player.lastName,
        });

        // 3️⃣ Relación Pokémon
        const relations = pokemons.map((pokemon, index) =>
          topPlayerPokemonRepo.create({
            topPlayerId: topPlayer.id,
            pokemonId: pokemon.id,
            slot: index + 1,
          }),
        );

        await topPlayerPokemonRepo.save(relations);
      }

      const today = new Date();
      const publishDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

      await this.notificationService.createNotification(
        {
          textId: `${Date.now()}-top-${tournamentId}`,
          title: 'Top del torneo disponible',
          message: `Se publicó el Top del torneo ${tournament.nombre}.`,
          link: `/tournament/goToTops/${tournamentId}`,
          publishDate: publishDate as any,
        },
        manager,
      );

      return { message: 'Top registrado correctamente' };
    });
  }
}
