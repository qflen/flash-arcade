import { tableClient } from '../client.ts';
import sim from './sim/index.ts';

export const mount = tableClient(sim);
