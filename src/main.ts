import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as dotenv from 'dotenv';
import { configureApp } from './app-setup';

async function bootstrap() {
  dotenv.config(); // Cargar variables de entorno desde .env

  const app = await NestFactory.create(AppModule);
  const port = process.env.PORT || 3000;

  configureApp(app);




  await app.listen(port);
  console.log('servidor corridendo en http://localhost:'+port+'/api');


  //para subr a deploy
  //abrir consola de windows
  //gcloud auth login

  //en caso de cambiar proyecto
  //gcloud config set project PROJECT_ID

  //npm run build
  //gcloud app deploy
  //ver logs
  //gcloud app logs tail -s default
  

  //correr localmente 
  //npm run start:dev
}
bootstrap();
