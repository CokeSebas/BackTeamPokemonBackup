import { Injectable } from "@nestjs/common";
import { TeamsService } from "./teams.service";
import { MyLoggerService } from "../common/logger/myLogger.service";
import { CreateTeamDto } from "./dto/create-team.dto";
import { HttpService } from "@nestjs/axios";
import { ImageValidatorService } from "../common/img-validator/img-validator.service";
import { JwtTokenService } from "../common/jwt-token/jwt-token.service";
import { UpdateTeamDto } from "./dto/update-team.dto";
import { UsersResolver } from "../users/users.resolver";
import { Teams } from '../../db/entities/team.entity';
import { fetchPasteJson, pasteJsonUrl } from '../common/external-url/external-url';
import { PublicListQueryDto } from '../common/dto/public-list-query.dto';

function splitPokemonBlocks(paste: string): string[] {
  return paste.replace(/\r/g, '').trim().split(/\n\s*\n/).filter(Boolean);
}

function parsePokemonHeader(header: string) {
  const separator = header.indexOf(' @ ');
  return separator === -1
    ? { nameSpecies: header.trim(), item: null }
    : {
        nameSpecies: header.slice(0, separator).trim(),
        item: header.slice(separator + 3).trim() || null,
      };
}

@Injectable()
export class TeamsResolver {

  private paradoxPastPokes = ['flutter mane', 'great tusk', 'scream tail', 'brute bonnet', 'slither wing', 'sandy shocks', 'roaring moon', 'walking wake', 'gouging fire', 'raging bolt'];

  constructor(
    private readonly teamsService: TeamsService,
    private readonly logger: MyLoggerService,
    private readonly httpService: HttpService,
    private readonly imgValidatorService: ImageValidatorService,
    private readonly jwtTokenService: JwtTokenService,
    private readonly usersResolver: UsersResolver
  ){}

  async create(createTeamDto: CreateTeamDto): Promise<Object> {
    this.logger.log('(R) Creating team', TeamsResolver.name)
    let salida = [];

    const team = await this.teamsService.create(createTeamDto);

    if(team){
      
      if (team.poke1 == null) {
        await this.updateTeamImages(team);
      }

      salida = [{
        message: 'Team created',
        status: 'success',
        code: 200
      }];
    }else{
      salida = [{
        message: 'Error creating team',
        status: 'error',
        code: 500
      }];
    }
    return salida;
  }

  async getAll(query: PublicListQueryDto = {}){
    this.logger.log('(R) Getting all teams: ', TeamsResolver.name);
    const paginated = [query.page, query.limit, query.search, query.subFormatId].some(value => value !== undefined);
    const result = paginated ? await this.teamsService.findPublicPage(query) : null;
    const teams = result ? result.items : await this.teamsService.findAllJoin();
    const itemImages = await this.getListItemImages(teams);

    const datos = teams.map((element, idx) => ({
        'id': element.id,
        'team_name': element.teamName,
        'url_paste': element.urlPaste,
        'format_id': element.formatId,
        'subFormatId': element.subformat.id,
        'subFormatName': element.subformat.subFormatName,
        'subFormatDesc': element.subformat.abrevSubFormat,
        "poke1": element.poke1,
        "poke2": element.poke2,
        "poke3": element.poke3,
        "poke4": element.poke4,
        "poke5": element.poke5,
        "poke6": element.poke6,
        ...this.itemImageFields(itemImages[idx]),
    }));

    return [{
      message: 'Teams obtained correctly',
      status: 'success',
      code: 200,
      data: datos,
      ...(result && { pagination: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages } })
    }];
  }

  async getTeamsHome(){
    this.logger.log('(R) Getting all teams home: ', TeamsResolver.name);
    const teams = await this.teamsService.findAllHomeJoin();
    const itemImages = await this.getListItemImages(teams);
    const datos = teams.map((element, idx) => ({
        'id': element.id,
        'team_name': element.teamName,
        'url_paste': element.urlPaste,
        'format_id': element.formatId,
        'desc_uso': element.descUso,
        'tournament_using': element.tournamentUsing,
        'mus_fav': element.musFav,
        'counters': element.counters,
        'damage_calcs': element.damageCalcs,
        'subFormatId': element.subformat.id,
        'subFormatName': element.subformat.subFormatName,
        'subFormatDesc': element.subformat.abrevSubFormat,
        //'user_id': element.userId,
        "poke1": element.poke1,
        "poke2": element.poke2,
        "poke3": element.poke3,
        "poke4": element.poke4,
        "poke5": element.poke5,
        "poke6": element.poke6,
        ...this.itemImageFields(itemImages[idx]),
    }));

    return [{
      message: 'Teams obtained correctly',
      status: 'success',
      code: 200,
      data: datos
    }];
  }

  private async getListItemImages(teams: Teams[]) {
    const signal = AbortSignal.timeout(1500);
    const images: ((string | null)[] | undefined)[] = [];
    let next = 0;
    const worker = async () => {
      while (!signal.aborted && next < teams.length) {
        const index = next++;
        images[index] = await this.getItemImages(teams[index].urlPaste, signal);
      }
    };
    await Promise.all(Array.from({ length: Math.min(12, teams.length) }, () => worker()));
    return images;
  }

  private itemImageFields(items: (string | null)[] = []) {
    return {
      item1: items[0] ?? null,
      item2: items[1] ?? null,
      item3: items[2] ?? null,
      item4: items[3] ?? null,
      item5: items[4] ?? null,
      item6: items[5] ?? null,
    };
  }

  private async getItemImages(urlPaste: string, signal: AbortSignal): Promise<(string | null)[]> {
    let paste: string;
    try {
      ({ paste } = await fetchPasteJson(pasteJsonUrl(urlPaste), signal));
    } catch {
      return [];
    }

    return splitPokemonBlocks(paste).slice(0, 6).map(block => {
      const { item } = parsePokemonHeader(block.split('\n', 1)[0]);
      const slug = item?.toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '-');
      return slug && /^[a-z0-9-]+$/.test(slug)
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`
        : null;
    });
  }

  async getTeamById(id: number, countView = false) {
    this.logger.log( '(R) Getting team by id: ' + id, TeamsResolver.name );

    // Solo equipos públicos
    const team = await this.teamsService.findOneJoin(id, true);

    let salida = [], data = {};

    if (team) {
      const teamJson = await this.getTeamJson(
        pasteJsonUrl(team.urlPaste)
      );

      data = await this.getDetailTeam(teamJson, team);
      if (countView) {
        const viewsCount = await this.teamsService.recordView(id);
        if (viewsCount != null) data = { ...data, viewsCount };
      }

      salida = [{
        data: data,
        teamJson: teamJson.paste,
        message: 'Team obtained correctly',
        status: 'success',
        code: 200
      }];
    } else {
      salida = [{
        message: 'Equipo no es publico o no existe',
        status: 'error',
        code: 404
      }];
    }

    return salida;
  }


  async getUserTeam(id: number, userId: number, countView = false) {
    this.logger.log(
      '(R) Getting user team: ' + id,
      TeamsResolver.name
    );

    let salida = [], data = {};

    // Buscar equipo, sea público o privado
    const team = await this.teamsService.findOneJoin(id);

    // Validar que exista
    if (!team) {
      return [{
        message: 'Team not found',
        status: 'error',
        code: 404
      }];
    }

    // Verificar que el usuario sea el propietario
    if (Number(team.userId) !== userId) {
      return [{
        data: null,
        message: 'Usuario no es dueño del team',
        status: 'error',
        code: 403
      }];
    }

    const teamJson = await this.getTeamJson(
      pasteJsonUrl(team.urlPaste)
    );

    data = await this.getDetailTeam(teamJson, team);
    if (countView) await this.teamsService.recordView(id);

    salida = [{
      data: data,
      teamJson: teamJson.paste,
      message: 'Team obtained correctly',
      status: 'success',
      code: 200
    }];

    return salida;
  }

  async getUserTeamSheet(id: number, userId: number){
    this.logger.log('(R) Getting user team: '+id, TeamsResolver.name);

    let salida = [], data = {}, dataUser = {};

    let team = await this.teamsService.findOneJoin(id);

    if (!team) return [{ message: 'Team not found', status: 'error', code: 404 }];
    if(team.userId == userId){
      if(team){
        const teamJson = await this.getTeamJson(pasteJsonUrl(team.urlPaste));

        data = await this.getDetailTeam(teamJson, team);

        let user = await this.usersResolver.getUserById(userId);
        const { name, lastName, nickName } = user[0].data;
   
        dataUser = {
          'name': name + ' ' + lastName,
          'nickName': nickName,
          //popid
        }

        salida = [{
          data: data,
          dataUser: dataUser,
          teamJson: teamJson.paste,
          message: 'Team obtained correctly',
          status: 'success',
          code: 200
        }];
      }else{
        salida = [{
          message: 'Team not found',
          status: 'error',
          code: 404
        }];
      }
    }else{
      salida = [{
        data: null,
        message: 'Usuario no es dueño del team',
        status: 'error',
        code: 403
      }];
    }

    return salida;
  }

  async getTeamsByUser(id: number){
    this.logger.log('(R) Getting teams by user: '+id, TeamsResolver.name);
    const teams = await this.teamsService.findTeamsByUserJoin(id);
    const itemImages = await this.getListItemImages(teams);
    const datos = teams.map((element, idx) => ({
        'id': element.id,
        'team_name': element.teamName,
        'url_paste': element.urlPaste,
        'format_id': element.formatId,
        'desc_uso': element.descUso,
        'tournament_using': element.tournamentUsing,
        'mus_fav': element.musFav,
        'counters': element.counters,
        'damage_calcs': element.damageCalcs,
        //'user_id': element.userId
        'subFormatId': element.subformat.id,
        'subFormatName': element.subformat.subFormatName,
        'subFormatDesc': element.subformat.abrevSubFormat,
        "poke1": element.poke1, 
        "poke2": element.poke2, 
        "poke3": element.poke3, 
        "poke4": element.poke4, 
        "poke5": element.poke5, 
        "poke6": element.poke6,
        ...this.itemImageFields(itemImages[idx]),
    }));

    return [{
      message: 'Teams obtained correctly',
      status: 'success',
      code: 200,
      data: datos
    }];
  }

  async getTeamJson(urlPaste: string){
    return fetchPasteJson(urlPaste);
  }

  async editTeam(id: number, updateTeamDto: UpdateTeamDto, userId: number): Promise<Object> {
    this.logger.log('(R) Edit team: '+id, TeamsResolver.name);

    let salida = [], data = {};

    const teamExist = await this.teamsService.findOne(id);

    if(teamExist){

      /*
      const teamUpdate = {
        teamName: updateTeamDto.team_name,
        urlPaste: updateTeamDto.url_paste,
        formatId: updateTeamDto.format_id,
        dateCreated: updateTeamDto.date_created,
        userId: updateTeamDto.user_id,
        descUso: updateTeamDto.desc_uso,
        tournamentUsing: updateTeamDto.tournament_using,
        musFav: updateTeamDto.mus_fav,
        counters: updateTeamDto.counters,
        damageCalcs: updateTeamDto.damage_calcs,
        isPublic: updateTeamDto.is_public
      }
        */

      //console.log(updateTeamDto);

      const team = await this.teamsService.update(id, updateTeamDto, userId);

      if(team.affected === 1){
        data = {
          message: 'Team edited correctly',
          status: 'success',
          code: 200
        };

        salida = [{
          data: data,
          message: 'Team edited correctly',
          status: 'success',
          code: 200
        }]
      }else{
        salida = [{
          message: 'Team not edited',
          status: 'error',
          code: 201 
        }];
      }
    }else{
      salida = [{
        message: 'Team not found',
        status: 'error',
        code: 404 
      }];
    }

    return salida;
  }

  async getDetailTeam(teamJson: any, team: any, onlyImages = false, checkImageExists = (url: string) => this.imgValidatorService.checkImageExists(url)) {

    /* ===============================
      NORMALIZAR ENTRADA (ORDEN LIBRE)
    =============================== */

    let rawText = '';

    if (Array.isArray(teamJson.paste)) {
      rawText = teamJson.paste.join('\n');
    } else {
      rawText = teamJson.paste;
    }

    const pokemonBlocks = splitPokemonBlocks(rawText);

    const pokemonArray = await Promise.all(
      pokemonBlocks.map(async (block) => {

        const rawLines = block.split('\n');

        // Limpiar líneas, eliminar vacías y eliminar "Level:"
        const lines = rawLines
          .map(l => l.trim())
          .filter(l => l !== '' && !l.startsWith('Level:'));

        /* ===============================
          NAME + ITEM
        =============================== */

        const { nameSpecies, item } = parsePokemonHeader(lines[0] || '');

        // Eliminar género
        let cleanedName = nameSpecies
          .replace(/\(M\)/g, '')
          .replace(/\(F\)/g, '')
          .trim();

        let nickname: string | null = null;
        let species: string;

        const nicknameMatch = cleanedName.match(/(.+?) \((.+)\)/);

        if (nicknameMatch) {
          nickname = nicknameMatch[1];
          species = nicknameMatch[2];
        } else {
          species = cleanedName;
        }

        /* ===============================
          ATRIBUTOS DINÁMICOS
        =============================== */

        const ability =
          lines.find(l => l.startsWith('Ability:'))?.replace('Ability: ', '') || null;

        const shinyLine = lines.find(l => l.startsWith('Shiny:'));
        const shiny = shinyLine
          ? shinyLine.replace('Shiny: ', '').toLowerCase() === 'yes'
          : false;

        const teraType =
          lines.find(l => l.startsWith('Tera Type:'))?.replace('Tera Type: ', '') || null;

        const evs =
          lines.find(l => l.startsWith('EVs:'))?.replace('EVs: ', '') || null;

        const nature =
          lines.find(l => l.includes('Nature'))?.replace(' Nature', '') || null;

        const ivsLine =
          lines.find(l => l.startsWith('IVs:'))?.replace('IVs: ', '') || null;

        const moves = lines
          .filter(l => l.startsWith('- '))
          .map(l => l.replace('- ', '').trim());

        /* ===============================
          IMAGEN
        =============================== */

        let pokeImg = '';

        let imgName = species.trim().toLowerCase();
        imgName = imgName.replace(/\(m\)|\(f\)/g, '').trim();

        if (await checkImageExists(
          `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`
        )) {
          pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;

        } else if (await checkImageExists(
          `https://play.pokemonshowdown.com/sprites/dex/${imgName.replace('-', '')}.png`
        )) {
          pokeImg = `https://play.pokemonshowdown.com/sprites/dex/${imgName.replace('-', '')}.png`;

        } else if (
          imgName === 'tauros-paldea-aqua' ||
          imgName === 'tauros-paldea-blaze' ||
          imgName === 'tauros-paldea-combat' ||
          imgName === 'urshifu-rapid-strike'
        ) {
          imgName = imgName.replace(/-(?=[^-]*$)/, '');
          pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;

        } else if (imgName.includes('iron')) {
          imgName = imgName.replace(' ', '');
          pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;

        } else if (this.paradoxPastPokes.includes(imgName)) {
          imgName = imgName.replace(' ', '');
          pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;

        } else if (imgName.includes('necrozma-')) {
          imgName = imgName.replace(/-(?=[^-]*$)/, '');
          pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;
        } else if (imgName.includes('-mega-')) {
          imgName = imgName.replace('-mega-', '-mega');
          pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;
        }

        /* ===============================
          RETURN
        =============================== */

        if (onlyImages) {
          return { pokeImg };
        }

        return {
          nickname,
          species,
          pokeImg,
          item,
          ability,
          shiny,
          teraType,
          evs,
          nature,
          ivs: ivsLine,
          moves
        };
      })
    );

    if (onlyImages) {
      return pokemonArray;
    }

    return {
      team_name: team.teamName,
      url_paste: team.urlPaste,
      url_json: team.urlPaste + '/json',
      pokemons: pokemonArray,
      desc_uso: team.descUso,
      tournament_using: team.tournamentUsing,
      mus_fav: team.musFav,
      counters: team.counters,
      damage_calcs: team.damageCalcs,
      is_public: team.isPublic,
      format_id: team.formatId,
      user_id: team.userId,
      subFormatId: team.subformat.id,
      subFormatName: team.subformat.subFormatName,
      subFormatDesc: team.subformat.abrevSubFormat,
      codeRental: team.codeRental
    };
  }


  async actualizarPokes(){
    console.log('actualizando pokes');
    const teams = await this.teamsService.getallTeamsUpdate();
    const checkImageExists = this.createImageExistenceChecker();
    const results: Awaited<ReturnType<TeamsResolver['updateTeamImages']>>[] = new Array(teams.length);
    let next = 0;
    let failed = false;
    let failure: unknown;
    const worker = async () => {
      while (!failed && next < teams.length) {
        const index = next++;
        try {
          results[index] = await this.updateTeamImages(teams[index], checkImageExists, false);
        } catch (error) {
          if (!failed) failure = error;
          failed = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, teams.length) }, () => worker()));
    if (failed) throw failure;
    return results;
  }

  private createImageExistenceChecker(): (url: string) => Promise<boolean> {
    const cache = new Map<string, Promise<boolean>>();
    return (url: string): Promise<boolean> => {
      let result = cache.get(url);
      if (!result) {
        result = this.imgValidatorService.checkImageExists(url);
        cache.set(url, result);
        result.then(exists => { if (!exists) cache.delete(url); }, () => cache.delete(url));
      }
      return result;
    };
  }

  async updateImportedTeamImages(teams: Teams[]): Promise<{ updated: number; failedTeamIds: number[] }> {
    const checkImageExists = this.createImageExistenceChecker();
    const failedTeamIds: number[] = [];
    let updated = 0;
    let next = 0;
    const worker = async () => {
      while (next < teams.length) {
        const team = teams[next++];
        try {
          await this.updateTeamImages(team, checkImageExists);
          updated++;
        } catch (error) {
          failedTeamIds.push(team.id);
          this.logger.error(`No se pudieron actualizar las imágenes del equipo ${team.id}`, TeamsResolver.name, error?.stack);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, teams.length) }, () => worker()));
    return { updated, failedTeamIds };
  }

  private async updateTeamImages(team: Teams, checkImageExists?: (url: string) => Promise<boolean>, requireImage = !!checkImageExists) {
    const teamJson = await this.getTeamJson(pasteJsonUrl(team.urlPaste));
    const data = await this.getDetailTeam(teamJson, team, true, checkImageExists);
    const pokes = Array.from({ length: 6 }, (_, i) => data[i]?.pokeImg || null);
    if (requireImage && !pokes.some(Boolean)) throw new Error('No se encontraron imágenes para el equipo');
    await this.teamsService.updateTeamPokes(team.id, ...pokes);
    return {
      id: team.id,
      poke1: pokes[0],
      poke2: pokes[1],
      poke3: pokes[2],
      poke4: pokes[3],
      poke5: pokes[4],
      poke6: pokes[5],
    };
  }

}
