import { NestFactory } from "@nestjs/core";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { getFrontendUrl, getPort } from "./common/config/environment.config";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.enableCors({
    origin: getFrontendUrl(),
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle("Streaming Platform API")
    .setDescription("API documentation for the streaming platform")
    .setVersion("1.0")
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      "bearer-auth",
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api", app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(getPort());
}

void bootstrap();
