import { resolveDatabaseUrl } from '../infrastructure/config/database-url';

process.stdout.write(resolveDatabaseUrl(process.env));
