import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { CartEntity, CartItemEntity } from '../cart/entities';

type DbSecretValue = {
  username?: string;
  password?: string;
  host?: string;
  port?: string | number;
  dbname?: string;
  database?: string;
};

let cachedSecret: DbSecretValue | null = null;

async function getSecretValue(secretArn: string): Promise<DbSecretValue> {
  if (cachedSecret) {
    return cachedSecret;
  }

  const client = new SecretsManagerClient({});
  const response = await client.send(
    new GetSecretValueCommand({
      SecretId: secretArn,
    }),
  );

  if (!response.SecretString) {
    return {};
  }

  cachedSecret = JSON.parse(response.SecretString) as DbSecretValue;
  return cachedSecret;
}

function toNumber(value: string | number | undefined, fallback: number): number {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

export const typeOrmConfig: TypeOrmModuleAsyncOptions = {
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: async (configService: ConfigService) => {
    const secretArn = configService.get<string>('DB_SECRET_ARN');

    let secretValue: DbSecretValue = {};
    if (secretArn) {
      secretValue = await getSecretValue(secretArn);
    }

    const host = configService.get<string>('DB_HOST') ?? secretValue.host ?? 'localhost';
    const port = toNumber(configService.get<string>('DB_PORT') ?? secretValue.port, 5432);
    const username =
      configService.get<string>('DB_USERNAME') ??
      configService.get<string>('DB_USER') ??
      secretValue.username ??
      'postgres';
    const password = configService.get<string>('DB_PASSWORD') ?? secretValue.password ?? 'postgres';
    const database =
      configService.get<string>('DB_NAME') ??
      secretValue.dbname ??
      secretValue.database ??
      'cartdb';

    return {
      type: 'postgres' as const,
      host,
      port,
      username,
      password,
      database,
      entities: [CartEntity, CartItemEntity],
      autoLoadEntities: true,
      synchronize: true,
      ssl: configService.get<string>('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
    };
  },
};
