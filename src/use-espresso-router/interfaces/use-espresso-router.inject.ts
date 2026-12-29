import type { RouterStore } from '../../router-store/index.js';

export interface UseEspressoRouterInject {
    routerStore?:   Pick<RouterStore,   'get'>;
}
