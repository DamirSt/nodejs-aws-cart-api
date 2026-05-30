import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import express = require('express');
import helmet from 'helmet';

const serverlessExpressModule = require('@codegenie/serverless-express');
const serverlessExpress = serverlessExpressModule.default ?? serverlessExpressModule;

type LambdaHandler = (event: unknown, context: unknown, callback: unknown) => Promise<unknown> | unknown;

let cachedServer: LambdaHandler;

async function bootstrapServer(): Promise<LambdaHandler> {
  const expressApp = express();
  expressApp.use(helmet());

  const nestApp = await NestFactory.create(AppModule, new ExpressAdapter(expressApp));
  nestApp.enableCors({
    origin: (req, callback) => callback(null, true),
  });

  await nestApp.init();

  return serverlessExpress({ app: expressApp });
}

export const handler = async (event: unknown, context: unknown, callback: unknown) => {
  if (!cachedServer) {
    cachedServer = await bootstrapServer();
  }

  return cachedServer(event, context, callback);
};
