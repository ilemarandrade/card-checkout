import { resolveDatabaseUrl } from '../shared/infrastructure/config/database-url';

process.stdout.write(resolveDatabaseUrl(process.env));
