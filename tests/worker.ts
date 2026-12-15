import { games, sims } from '../server/catalog.generated';
import grid from './fixtures/test-grid/manifest';
import gridSim from './fixtures/test-grid/sim/index';
import rally from './fixtures/test-rally/manifest';
import rallySim from './fixtures/test-rally/sim/index';

games.set('test-grid', grid);
games.set('test-rally', rally);
sims.set('test-grid', gridSim);
sims.set('test-rally', rallySim);

export { default } from '../server/index';
export * from '../server/index';
