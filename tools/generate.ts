import { writeFileSync } from 'node:fs';
import { serverCatalog, slugs } from './catalog.ts';

writeFileSync('server/catalog.generated.ts', serverCatalog(slugs()));
