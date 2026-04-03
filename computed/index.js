// 响应式/computed/index.js

import { effect, track, trigger } from './reactivity-core.js';

export function computed(getter) {
    let value;
    let dirty = true;

    const effectFn = effect(getter, {
        lazy: true,
        scheduler() {
            if (!dirty) {
                dirty = true;
                trigger({ value: value }, 'value');
            }
        }
    });

    const obj = {
        get value() {
            if (dirty) {
                value = effectFn();
                dirty = false;
            }
            track({ value: value }, 'value');
            return value;
        }
    };
    return obj;
}