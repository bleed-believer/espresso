import type { RouterStore } from '../../router-store/index.js';

export interface UseRouterInject {
    routerStore?:   Pick<RouterStore,   'get'>;
}
