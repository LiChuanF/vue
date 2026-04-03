// 响应式/LifeCycle/index.js

import { currentInstance } from '../Renderer/渲染器.js';

function createLifecycleHook(name) {
    return (fn) => {
        if (currentInstance) {
            const hooks = currentInstance[name] || (currentInstance[name] = []);
            hooks.push(fn);
        } else {
            console.error(`${name} hook can only be called inside setup.`);
        }
    };
}

export const onBeforeMount = createLifecycleHook('beforeMount');
export const onMounted = createLifecycleHook('mounted');
export const onBeforeUpdate = createLifecycleHook('beforeUpdate');
export const onUpdated = createLifecycleHook('updated');
export const onBeforeUnmount = createLifecycleHook('beforeUnmount');
export const onUnmounted = createLifecycleHook('unmounted');