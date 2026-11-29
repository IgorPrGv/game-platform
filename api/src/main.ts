import type { ConfigType } from '@nestjs/config';
import { createApp } from './create-app.js';
import { apiConfig } from './shared/config/environment.js';

const app = await createApp();
app.enableShutdownHooks();

const { host, port } = app.get<ConfigType<typeof apiConfig>>(apiConfig.KEY);
await app.listen(port, host);
