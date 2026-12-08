import { BadRequestException, Injectable } from "@nestjs/common";
import { PokemonService } from "./pokemon.service";
import { MyLoggerService } from "../common/logger/myLogger.service";
import { CreatePokemonInputDto } from "./dto/create-pokemon-input.dto";
import { UpdatePokemonDto } from "./dto/update-pokemon.dto";
import { ImageValidatorService } from "../common/img-validator/img-validator.service";
import { JwtTokenService } from "../common/jwt-token/jwt-token.service";
import { PublicListQueryDto } from '../common/dto/public-list-query.dto';

@Injectable()
export class PokemonResolver {

  private paradoxPastPokes = ['flutter mane', 'great tusk', 'scream tail', 'brute bonnet', 'slither wing', 'sandy shocks', 'roaring moon', 'walking wake', 'gouging fire', 'raging bolt'];

  constructor(
    private readonly pokemonService: PokemonService,
    private readonly logger: MyLoggerService,
    private readonly imgValidatorService: ImageValidatorService,
     private readonly jwtTokenService: JwtTokenService
  ) {}

  async create(createPokemonDto: CreatePokemonInputDto): Promise<Object> {
    this.logger.log('(R) Creating pokemon: ', PokemonResolver.name);

    let salida = [];

    const pokemonSave = await this.preparePokemon(createPokemonDto);
    
    const pokemon = await this.pokemonService.create(pokemonSave);

    if (pokemon) {
      salida = [{
        message: 'Pokemon created',
        status: 'success',
        code: 200
      }];
    } else {
      salida = [{
        message: 'Error creating pokemon',
        status: 'error',
        code: 500
      }];
    }

    return salida;
  }

  async getAll(query: PublicListQueryDto = {}) {
    this.logger.log('(R) Getting all pokemons: ', PokemonResolver.name);
    const paginated = [query.page, query.limit, query.search, query.subFormatId].some(value => value !== undefined);
    const result = paginated ? await this.pokemonService.findPublicPage(query) : null;
    let pokemons = result ? result.items : await this.pokemonService.findAllJoin();
    let salida = [], data = [];

    for await (const element of pokemons) {
               
      const evs = element.evsHp +' HP / ' + element.evsAtk + ' Atk / ' + element.evsDef + ' Def / ' + element.evsSpa+ ' SpA / ' + element.evsSpd+ ' SpD / ' + element.evsSpe+ ' Spe';
      const ivs = element.ivsHp +' HP / ' + element.ivsAtk + ' Atk / ' + element.ivsDef + ' Def / ' + element.ivsSpa+ ' SpA / ' + element.ivsSpd+ ' SpD / ' + element.ivsSpe+ ' Spe';

      const moves = [element.move1, element.move2, element.move3, element.move4];

      const pasteSd = `
        ${element.name} @ ${element.item}
        Ability: ${element.ability}
        Tera Type: ${element.teraType}
        EVs: ${element.evsHp} HP / ${element.evsAtk} Atk / ${element.evsDef} Def / ${element.evsSpa} SpA / ${element.evsSpd} SpD / ${element.evsSpe} Spe
        ${element.nature} Nature
        - ${element.move1}
        - ${element.move2}
        - ${element.move3}
        - ${element.move4}
        `;

      let aux = {
        'id': element.id,
        'name': element.name,
        'item': element.item,
        'ability': element.ability,
        'teraType': element.teraType,
        'evsHp': element.evsHp,
        'evsAtk': element.evsAtk,
        'evsDef': element.evsDef,
        'evsSpa': element.evsSpa,
        'evsSpd': element.evsSpd,
        'evsSpe': element.evsSpe,
        'ivsHp': element.ivsHp,
        'ivsAtk': element.ivsAtk,
        'ivsDef': element.ivsDef,
        'ivsSpa': element.ivsSpa,
        'ivsSpd': element.ivsSpd,
        'ivsSpe': element.ivsSpe,
        'nature': element.nature,
        'move1': element.move1,
        'move2': element.move2,
        'move3': element.move3,
        'move4': element.move4,
        'evs': evs,
        'ivs': ivs,
        'moves': moves,
        'imgPokemon': element.urlImage,
        'isPublic': element.isPublic,
        'spreadUse': element.spreadUse,
        'teamMates': element.teamMates,
        'calculosPrincipales': element.calculosPrincipales,
        'nickPoke': element.nickPoke,
        'pasteSd': pasteSd,
        'subFormatId': element.subFormat.id,
        'subFormatName': element.subFormat.subFormatName,
        'abrevSubFormat': element.subFormat.abrevSubFormat
      };

      data.push(aux);
      
    }

    salida = [{
      message: 'Pokemons obtained correctly',
      status: 'success',
      code: 200,
      data: data,
      ...(result && { pagination: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages } })
    }];

    return salida;

  }

  async getPokesHome(){
    this.logger.log('(R) Getting all pokemons: ', PokemonResolver.name);
    let pokemons = await this.pokemonService.findAllPokesHomeJoin();
    let salida = [], data = [];

    let idx = 0;
    for await (const element of pokemons) {
      if(idx < 9) {

        let aux = {
          'name': element.name,
          'item': element.item,
          'ability': element.ability,
          'teraType': element.teraType,
          'id': element.id,
          'imgPokemon': element.urlImage,
          'subFormatId': element.subFormat.id
        };
  
        data.push(aux);

        idx++;
      }
    }

    salida = [{
      message: 'Pokemons obtained correctly',
      status: 'success',
      code: 200,
      data: data
    }];

    return salida;
  }

  async getPokemonById(id: number) {
    this.logger.log('(R) Getting pokemon: ', PokemonResolver.name);
    let pokemon = await this.pokemonService.findOneJoin(id, true);
    let salida = [], data = [];

    if (pokemon) {
  
      const evs = pokemon.evsHp +' HP / ' + pokemon.evsAtk + ' Atk / ' + pokemon.evsDef + ' Def / ' + pokemon.evsSpa+ ' SpA / ' + pokemon.evsSpd+ ' SpD / ' + pokemon.evsSpe+ ' Spe';
      const ivs = pokemon.ivsHp +' HP / ' + pokemon.ivsAtk + ' Atk / ' + pokemon.ivsDef + ' Def / ' + pokemon.ivsSpa+ ' SpA / ' + pokemon.ivsSpd+ ' SpD / ' + pokemon.ivsSpe+ ' Spe';

      const moves = [pokemon.move1, pokemon.move2, pokemon.move3, pokemon.move4];

      let namePoke = pokemon.name;
      if(pokemon.nickPoke != pokemon.name){ 
        namePoke = pokemon.nickPoke +' (' + pokemon.name + ')';
      }

      const pasteSd = `
        ${namePoke} @ ${pokemon.item}
        Ability: ${pokemon.ability}
        Tera Type: ${pokemon.teraType}
        EVs: ${pokemon.evsHp} HP / ${pokemon.evsAtk} Atk / ${pokemon.evsDef} Def / ${pokemon.evsSpa} SpA / ${pokemon.evsSpd} SpD / ${pokemon.evsSpe} Spe
        ${pokemon.nature} Nature
        - ${pokemon.move1}
        - ${pokemon.move2}
        - ${pokemon.move3}
        - ${pokemon.move4}
        `;

      let aux = {
        'id': pokemon.id,
        'name': pokemon.name,
        'namePoke': namePoke,
        'item': pokemon.item,
        'ability': pokemon.ability,
        'teraType': pokemon.teraType,
        'evsHp': pokemon.evsHp,
        'evsAtk': pokemon.evsAtk,
        'evsDef': pokemon.evsDef,
        'evsSpa': pokemon.evsSpa,
        'evsSpd': pokemon.evsSpd,
        'evsSpe': pokemon.evsSpe,
        'ivsHp': pokemon.ivsHp,
        'ivsAtk': pokemon.ivsAtk,
        'ivsDef': pokemon.ivsDef,
        'ivsSpa': pokemon.ivsSpa,
        'ivsSpd': pokemon.ivsSpd,
        'ivsSpe': pokemon.ivsSpe,
        'nature': pokemon.nature,
        'move1': pokemon.move1,
        'move2': pokemon.move2,
        'move3': pokemon.move3,
        'move4': pokemon.move4,
        'evs': evs,
        'ivs': ivs,
        'moves': moves,
        'urlImage': pokemon.urlImage,
        'isPublic': pokemon.isPublic,
        'spreadUse': pokemon.spreadUse,
        'teamMates': pokemon.teamMates,
        'calculosPrincipales': pokemon.calculosPrincipales,
        'nickPoke': pokemon.nickPoke,
        'pasteSd': pasteSd,
        'subFormatId': pokemon.subFormat.id,
        'subFormatName': pokemon.subFormat.subFormatName,
        'abrevSubFormat': pokemon.subFormat.abrevSubFormat
      };

      data.push(aux);
    }

    salida = [{
      message: 'Pokemon obtained correctly',
      status: 'success',
      code: 200,
      data: data
    }];

    return salida;
  }

  async pokemonByUser(id: number, userId: number) {
    this.logger.log('(R) Pokemon by user: ', PokemonResolver.name);

    let pokemon = await this.pokemonService.findOneJoin(id);
    let salida = [], data = [];

    if(pokemon && pokemon.userId == userId){
      if (pokemon) {
  
        const evs = pokemon.evsHp +' HP / ' + pokemon.evsAtk + ' Atk / ' + pokemon.evsDef + ' Def / ' + pokemon.evsSpa+ ' SpA / ' + pokemon.evsSpd+ ' SpD / ' + pokemon.evsSpe+ ' Spe';
        const ivs = pokemon.ivsHp +' HP / ' + pokemon.ivsAtk + ' Atk / ' + pokemon.ivsDef + ' Def / ' + pokemon.ivsSpa+ ' SpA / ' + pokemon.ivsSpd+ ' SpD / ' + pokemon.ivsSpe+ ' Spe';
  
        const moves = [pokemon.move1, pokemon.move2, pokemon.move3, pokemon.move4];

        let namePoke = pokemon.name;
        if(pokemon.nickPoke != pokemon.name){ 
          namePoke = pokemon.nickPoke +' (' + pokemon.name + ')';
        }
  
        const pasteSd = `
          ${namePoke} @ ${pokemon.item}
          Ability: ${pokemon.ability}
          Tera Type: ${pokemon.teraType}
          EVs: ${pokemon.evsHp} HP / ${pokemon.evsAtk} Atk / ${pokemon.evsDef} Def / ${pokemon.evsSpa} SpA / ${pokemon.evsSpd} SpD / ${pokemon.evsSpe} Spe
          ${pokemon.nature} Nature
          - ${pokemon.move1}
          - ${pokemon.move2}
          - ${pokemon.move3}
          - ${pokemon.move4}
          `;
  
        let aux = {
          'id': pokemon.id,
          'name': pokemon.name,
          'namePoke': namePoke,
          'item': pokemon.item,
          'ability': pokemon.ability,
          'teraType': pokemon.teraType,
          'evsHp': pokemon.evsHp,
          'evsAtk': pokemon.evsAtk,
          'evsDef': pokemon.evsDef,
          'evsSpa': pokemon.evsSpa,
          'evsSpd': pokemon.evsSpd,
          'evsSpe': pokemon.evsSpe,
          'ivsHp': pokemon.ivsHp,
          'ivsAtk': pokemon.ivsAtk,
          'ivsDef': pokemon.ivsDef,
          'ivsSpa': pokemon.ivsSpa,
          'ivsSpd': pokemon.ivsSpd,
          'ivsSpe': pokemon.ivsSpe,
          'nature': pokemon.nature,
          'move1': pokemon.move1,
          'move2': pokemon.move2,
          'move3': pokemon.move3,
          'move4': pokemon.move4,
          'evs': evs,
          'ivs': ivs,
          'moves': moves,
          'urlImage': pokemon.urlImage,
          'isPublic': pokemon.isPublic,
          'spreadUse': pokemon.spreadUse,
          'teamMates': pokemon.teamMates,
          'calculosPrincipales': pokemon.calculosPrincipales,
          'nickPoke': pokemon.nickPoke,
          'pasteSd': pasteSd,
          'subFormatId': pokemon.subFormat.id,
          'subFormatName': pokemon.subFormat.subFormatName,
          'abrevSubFormat': pokemon.subFormat.abrevSubFormat
        };
  
        data.push(aux);
      }
  
      salida = [{
        message: 'Pokemon obtained correctly',
        status: 'success',
        code: 200,
        data: data
      }];
    }else{
      salida = [{
        data: null,
        message: 'Usuario no es dueño del Pokemon',
        status: 'error',
        code: 201
      }];
    }


    return salida;
  }

  async editPokemon(id: number, updatePokemonDto: UpdatePokemonDto, userId: number) {
    this.logger.log('(R) Edit pokemon: '+id, PokemonResolver.name);
    
    let salida = [], data = {};

    const pokemonExist = await this.pokemonService.findOne(id);

    if (pokemonExist) {

      const pokemonSave = await this.preparePokemon(updatePokemonDto);

      const pokemon = await this.pokemonService.update(id, pokemonSave, userId);

      if(pokemon.affected == 1){
        data = {
          message: 'Pokemon updated',
          status: 'success',
          code: 200 
        };

        salida = [{
          'data': data,
          'message': 'Pokemon updated',
          'status': 'success',
          'code': 200
        }];
      }else{ 
        salida = [{
          message: 'Error updating pokemon',
          status: 'error',
          code: 500
        }];
      }
    }else{
      salida = [{
        message: 'Pokemon not found',
        status: 'error',
        code: 404
      }];
    }

    return salida;
  }

  async pokemonsByUser(id: number) {
    this.logger.log('(R) Pokemons by user: ', PokemonResolver.name);
    const pokemons = await this.pokemonService.findPokesByUserJoin(id);

    let salida = [], data = [];

    for await (const element of pokemons) {
               
      const evs = element.evsHp +' HP / ' + element.evsAtk + ' Atk / ' + element.evsDef + ' Def / ' + element.evsSpa+ ' SpA / ' + element.evsSpd+ ' SpD / ' + element.evsSpe+ ' Spe';
      const ivs = element.ivsHp +' HP / ' + element.ivsAtk + ' Atk / ' + element.ivsDef + ' Def / ' + element.ivsSpa+ ' SpA / ' + element.ivsSpd+ ' SpD / ' + element.ivsSpe+ ' Spe';

      const moves = [element.move1, element.move2, element.move3, element.move4];

      const pasteSd = `
        ${element.name} @ ${element.item}
        Ability: ${element.ability}
        Tera Type: ${element.teraType}
        EVs: ${element.evsHp} HP / ${element.evsAtk} Atk / ${element.evsDef} Def / ${element.evsSpa} SpA / ${element.evsSpd} SpD / ${element.evsSpe} Spe
        ${element.nature} Nature
        - ${element.move1}
        - ${element.move2}
        - ${element.move3}
        - ${element.move4}
        `;

      let aux = {
        'id': element.id,
        'name': element.name,
        'item': element.item,
        'ability': element.ability,
        'teraType': element.teraType,
        'evsHp': element.evsHp,
        'evsAtk': element.evsAtk,
        'evsDef': element.evsDef,
        'evsSpa': element.evsSpa,
        'evsSpd': element.evsSpd,
        'evsSpe': element.evsSpe,
        'ivsHp': element.ivsHp,
        'ivsAtk': element.ivsAtk,
        'ivsDef': element.ivsDef,
        'ivsSpa': element.ivsSpa,
        'ivsSpd': element.ivsSpd,
        'ivsSpe': element.ivsSpe,
        'nature': element.nature,
        'move1': element.move1,
        'move2': element.move2,
        'move3': element.move3,
        'move4': element.move4,
        'evs': evs,
        'ivs': ivs,
        'moves': moves,
        'imgPokemon': element.urlImage,
        'isPublic': element.isPublic,
        'spreadUse': element.spreadUse,
        'teamMates': element.teamMates,
        'calculosPrincipales': element.calculosPrincipales,
        'nickPoke': element.nickPoke,
        'pasteSd': pasteSd,
        'subFormatId': element.subFormat.id,
        'subFormatName': element.subFormat.subFormatName,
        'abrevSubFormat': element.subFormat.abrevSubFormat
      };

      data.push(aux);
      
    }

    salida = [{
      message: 'Pokemons obtained correctly',
      status: 'success',
      code: 200,
      data: data
    }];


    return salida;



    //return pokemons;
  }

  async preparePokemon(createPokemonDto: any) {
    this.logger.log('(R) Preparing pokemon: ', PokemonResolver.name);
    
    const inputText = this.cleanedInput(createPokemonDto.pasteSd);
    
    // Separar por líneas utilizando split()
    const lines = inputText.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
      .filter(line => !line.startsWith('Level:') && !line.startsWith('Shiny:'));
    const field = (label: string) => lines.find(line => line.startsWith(`${label}:`))?.slice(label.length + 1).trim();
    const ability = field('Ability');
    const teraType = field('Tera Type') ?? '';
    const evs = field('EVs') ?? field('SPs');
    const ivs = field('IVs') ?? '';
    const natureLine = lines.find(line => /^\S+\s+Nature$/.test(line));
    const moves = lines.filter(line => /^-\s+\S/.test(line)).map(line => line.replace(/^-\s+/, '').trim());
    if (
      !lines[0]?.includes(' @ ') ||
      !lines[0].split(' @ ')[0]?.trim() ||
      !lines[0].split(' @ ')[1]?.trim() ||
      !ability || !evs || !natureLine || moves.length !== 4
    ) {
      throw new BadRequestException('El texto de Pokémon Showdown está incompleto o tiene un formato no compatible');
    }

    const nameAndItem = lines[0];
    const name = nameAndItem.split(' @ ')[0];
    const item = nameAndItem.split(' @ ')[1];
    const nature = natureLine.split(/\s+/)[0];
    const [move1, move2, move3, move4] = moves;

    // Expresión regular para capturar los pares "valor tipo"
    const regex = /(\d+)\s+(\w+)/g;

    // Objeto para almacenar los resultados
    const statsEvs: Record<string, number> = {
      HP: 0,Atk: 0,Def: 0,SpA: 0,SpD: 0,Spe: 0
    };
    // Ejecutar la expresión regular en la cadena
    let match;
    while ((match = regex.exec(evs)) !== null) {
      const value = parseInt(match[1], 10); // El número (valor de la estadística)
      const stat = match[2]; // El tipo de estadística (HP, Atk, etc.)
      statsEvs[stat] = value; // Guardar en el objeto de estadísticas
    }

    const evsMap: Record<string, number> = {
      HP: 0,Atk: 0,Def: 0,SpA: 0,SpD: 0,Spe: 0
    };
    for (const stat in evsMap) {
      if (statsEvs[stat] != 0) {
        evsMap[stat] = statsEvs[stat];
      }
    }
    // Desestructuración para asignar a las variables individuales
    const { HP: evsHp, Atk: evsAtk, Def: evsDef, SpA: evsSpA, SpD: evsSpD, Spe: evsSpe } = evsMap;


    // Objeto para almacenar los resultados
    const statsIvs: Record<string, number> = {
      HP: 31,Atk: 31,Def: 31,SpA: 31,SpD: 31,Spe: 31
    };
    // Ejecutar la expresión regular en la cadena
    while ((match = regex.exec(ivs)) !== null) {
      const value = parseInt(match[1], 10); // El número (valor de la estadística)
      const stat = match[2]; // El tipo de estadística (HP, Atk, etc.)
      statsIvs[stat] = value; // Guardar en el objeto de estadísticas
    }

    const ivsMap: Record<string, number> = {
      HP: 31,Atk: 31,Def: 31,SpA: 31,SpD: 31,Spe: 31
    };
    for (const stat in ivsMap) {
      if (statsIvs[stat] != 31) {
        ivsMap[stat] = statsIvs[stat];
      }
    }
    // Desestructuración para asignar a las variables individuales
    const { HP: ivsHp, Atk: ivsAtk, Def: ivsDef, SpA: ivsSpa, SpD: ivsSpd, Spe: ivsSpe } = ivsMap;


    const namePoke = name.trim().toLowerCase();
    let pokeImg = '';

    const [nameSpecies] = lines[0].split(' @ ');
    let nickname, species;
    // Verificar si hay un apodo (nickname) o no
    const nicknameMatch = nameSpecies.match(/(.+?) \((.+)\)/);
    if (nicknameMatch) {
        // Si hay un apodo
        [nickname, species] = nicknameMatch.slice(1, 3);
    } else {
        // Si no hay apodo, tomar directamente la especie
        nickname = null; // No tiene apodo
        species = nameSpecies;
    }

    let speciesName = nameSpecies.replace('(M)','');
    speciesName = speciesName.replace('(F)','');

    let imgName = speciesName.trim().toLowerCase();
    imgName = imgName.replace('(m)', '');
    imgName = imgName.replace('(f)', '');
    imgName = imgName.trim();

    // Comprobar si la imagen existe en las diferentes URLs
    if (await this.imgValidatorService.checkImageExists('https://play.pokemonshowdown.com/sprites/gen5/' + imgName + '.png')) {
      pokeImg = 'https://play.pokemonshowdown.com/sprites/gen5/' + imgName + '.png';
    } else if (await this.imgValidatorService.checkImageExists('https://play.pokemonshowdown.com/sprites/dex/' + imgName.replace('-', '') + '.png')) {
      pokeImg = 'https://play.pokemonshowdown.com/sprites/dex/' + imgName.replace('-', '') + '.png';
    } else if( imgName == 'tauros-paldea-aqua' || imgName == 'tauros-paldea-blaze' || imgName == 'tauros-paldea-combat' || imgName == 'urshifu-rapid-strike' ) {
      imgName = imgName.replace(/-(?=[^-]*$)/, '');
      pokeImg = 'https://play.pokemonshowdown.com/sprites/gen5/' + imgName + '.png';
    } else if (imgName.includes('iron')) {
      imgName = imgName.replace(' ', '');
      pokeImg = 'https://play.pokemonshowdown.com/sprites/gen5/' + imgName + '.png';
    }else if (this.paradoxPastPokes.includes(imgName)) {
      imgName = imgName.replace(' ', '');
      pokeImg = 'https://play.pokemonshowdown.com/sprites/gen5/' + imgName + '.png';
    }else if ( imgName.includes('necrozma-')){
      imgName = imgName.replace(/-(?=[^-]*$)/, '');
      pokeImg = 'https://play.pokemonshowdown.com/sprites/gen5/' + imgName + '.png';
    }else if (imgName.includes('-mega-')) {
      imgName = imgName.replace('-mega-', '-mega');
      pokeImg = `https://play.pokemonshowdown.com/sprites/gen5/${imgName}.png`;
    }

    const pokemonSave = {
      name: speciesName,
      item: item.trim(),
      ability: ability.trim(),
      teraType: teraType.trim(),
      evsHp: evsHp,
      evsAtk: evsAtk,
      evsDef: evsDef,
      evsSpa: evsSpA,
      evsSpd: evsSpD,
      evsSpe: evsSpe,
      ivsHp: ivsHp,
      ivsAtk: ivsAtk,
      ivsDef: ivsDef,
      ivsSpa: ivsSpa,
      ivsSpd: ivsSpd,
      ivsSpe: ivsSpe,
      nature: nature,
      move1: move1.trim(),
      move2: move2.trim(),
      move3: move3.trim(),
      move4: move4.trim(),
      userId: createPokemonDto.userId,
      spreadUse: createPokemonDto.spreadUse,
      teamMates: createPokemonDto.teamMates,
      calculosPrincipales: createPokemonDto.calculosPrincipales,
      nickPoke: createPokemonDto.nickPoke,
      isPublic: createPokemonDto.isPublic,
      urlImage: pokeImg,
      subFormatId: createPokemonDto.subFormatId
    }

    return pokemonSave;
  }

  cleanedInput(text: string) {
    const cleanedInput = text
      .trim() // Eliminamos espacios en los extremos
      //.replace(/\s+/g, ' ') // Reemplazamos múltiples espacios por uno solo
      //.replace(/\n /g, '\n') // Normalizamos los saltos de línea
      .replace(/\s(?=\n)/g, ''); // Eliminamos espacios al final de las líneas

    return cleanedInput;
  }

}
