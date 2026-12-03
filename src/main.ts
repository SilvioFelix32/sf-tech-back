import { AppModule } from './app.module';
import { environment } from './shared/config/env';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerDocumentOptions,
  SwaggerModule,
  SwaggerCustomOptions,
} from '@nestjs/swagger';
import { DatabaseService } from './domain/services/database/database.service';
import { Logger } from './shared/logger/logger.service';

const port = environment.APP_PORT;

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });

  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      whitelist: true,
    }),
  );

  app.enableVersioning({
    defaultVersion: '1',
    type: VersioningType.URI,
  });

  const config = new DocumentBuilder()
    .setTitle('SfTech - Web Store Api')
    .setDescription('SfTech integration with Web Store')
    .setVersion('1.1')
    .addBearerAuth()
    .build();

  const options: SwaggerDocumentOptions = {
    operationIdFactory: (controllerKey: string, methodKey: string) => methodKey,
  };

  const document = SwaggerModule.createDocument(app, config, options);

  const customOptions: SwaggerCustomOptions = {
    customSiteTitle: 'SfTech API Docs',
    swaggerOptions: {
      persistAuthorization: true,
    },
  };

  SwaggerModule.setup('api', app, document, customOptions);

  app.enableCors();

  // Configura shutdown hooks para fechar conexões adequadamente
  const databaseService = app.get(DatabaseService);
  const logger = app.get(Logger);
  await databaseService.enableShutdownHooks(app);

  await app.listen(port);
  logger.info(`Main.bootstrap() - Application is running on localhost`, {
    metadata: { url: `http://localhost:${port}` },
  });
  logger.info(`Main.bootstrap() - Swagger UI is available`, {
    metadata: { url: `http://localhost:${port}/api` },
  });
  logger.info(`Main.bootstrap() - Swagger JSON is available`, {
    metadata: { url: `http://localhost:${port}/api-json` },
  });
}

bootstrap();
