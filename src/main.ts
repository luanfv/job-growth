import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { configureHttp } from './infra/http/configure-http.ts';
import { AppModule } from './app.module.ts';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  configureHttp(app);
  const config = app.get(ConfigService);
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Job Growth API')
    .setVersion('1.0')
    .build();

  SwaggerModule.setup('swagger', app, () =>
    SwaggerModule.createDocument(app, swaggerConfig),
  );

  await app.listen(Number(config.get<string>('PORT') ?? 3000));
}
await bootstrap();
