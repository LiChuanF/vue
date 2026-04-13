// 响应式/reactive/index.js

import {
    track,
    trigger,
    ITERATE_KEY,
    shouldTrack as aShouldTrack
} from '../reactivity-core.js';

let shouldTrack = aShouldTrack;

const reactiveMap = new Map();

const arrayInstrumentations = {};
['includes', 'indexOf', 'lastIndexOf'].forEach(method => {
    const originMethod = Array.prototype[method];
    arrayInstrumentations[method] = function (...args) {
        let res = originMethod.apply(this, args);
        if (res === false || res === -1) {
            res = originMethod.apply(this.raw, args);
        }
        return res;
    };
});

['push', 'pop', 'shift', 'unshift', 'splice'].forEach(method => {
    const originMethod = Array.prototype[method];
    arrayInstrumentations[method] = function (...args) {
        shouldTrack = false;
        let res = originMethod.apply(this, args);
        shouldTrack = true;
        return res;
    };
});

const mutableInstrumentations = {
    add (key) {
        const target = this.raw;
        const hadKey = target.has(key);
        const res = target.add(key);
        if (!hadKey) {
            trigger(target, key, 'ADD');
        }
        return res;
    },
    delete (key) {
        const target = this.raw;
        const hadKey = target.has(key);
        const res = target.delete(key);
        if (hadKey) {
            trigger(target, key, 'DELETE');
        }
        return res;
    },
    get (key) {
        const target = this.raw;
        const had = target.has(key);
        track(target, key);
        if (had) {
            const res = target.get(key);
            return typeof res === 'object' ? reactive(res) : res;
        }
    },
    set (key, value) {
        const target = this.raw;
        const had = target.has(key);
        const oldValue = target.get(key);
        const rawValue = value.raw || value;
        target.set(key, rawValue);
        if (!had) {
            trigger(target, key, 'ADD');
        } else if (oldValue !== value && (oldValue === oldValue || value === value)) {
            trigger(target, key, 'SET');
        }
    },
    forEach (callback, thisArg) {
        const target = this.raw;
        track(target, ITERATE_KEY);
        target.forEach((v, k) => {
            callback.call(thisArg, reactive(v), reactive(k), this);
        });
    }
};

/**
 * 
 * @param {*} obj  响应式对象
 * @param {*} isShallow  是否浅响应式
 * @param {*} isReadonly 是否只读
 * @returns 
 */
function createReactive (obj, isShallow = false, isReadonly = false) {
    return new Proxy(obj, {
        get (target, key, receiver) {
            if (key === 'raw') return target;

            if (target instanceof Set || target instanceof Map) {
                if (key === 'size') {
                    track(target, ITERATE_KEY);
                    return Reflect.get(target, key, target);
                }
                if (mutableInstrumentations.hasOwnProperty(key)) {
                    return mutableInstrumentations[key];
                }
            }

            if (Array.isArray(target) && arrayInstrumentations.hasOwnProperty(key)) {
                return arrayInstrumentations[key];
            }

            if (!isReadonly && typeof key !== 'symbol') {
                track(target, key);
            }

            const res = Reflect.get(target, key, receiver);
            if (isShallow) return res;

            if (typeof res === 'object' && res !== null) {
                return isReadonly ? readonly(res) : reactive(res);
            }
            return res;
        },
        set (target, key, newVal, receiver) {
            if (isReadonly) {
                console.warn(`property ${key} is readonly`);
                return true;
            }
            const oldVal = target[key];
            const type = Array.isArray(target) ?
                (Number(key) < target.length ? 'SET' : 'ADD') :
                (Object.prototype.hasOwnProperty.call(target, key) ? 'SET' : 'ADD');

            const res = Reflect.set(target, key, newVal, receiver);
            if (target === receiver.raw) {
                if (oldVal !== newVal && (oldVal === oldVal || newVal === newVal)) {
                    trigger(target, key, type, newVal);
                }
            }
            return res;
        },
        has (target, key) {
            track(target, key);
            return Reflect.has(target, key);
        },
        ownKeys (target) {
            track(target, Array.isArray(target) ? 'length' : ITERATE_KEY);
            return Reflect.ownKeys(target);
        },
        deleteProperty (target, key) {
            if (isReadonly) {
                console.warn(`property ${key} is readonly`);
                return true;
            }
            const hadKey = Object.prototype.hasOwnProperty.call(target, key);
            const res = Reflect.deleteProperty(target, key);
            if (res && hadKey) {
                trigger(target, key, 'DELETE');
            }
            return res;
        }
    })
}

export function reactive (obj) {
    const existionProxy = reactiveMap.get(obj);
    if (existionProxy) return existionProxy;
    const proxy = createReactive(obj);
    reactiveMap.set(obj, proxy);
    return proxy;
}

export function shallowReactive (obj) {
    return createReactive(obj, true);
}

export function readonly (obj) {
    return createReactive(obj, false, true);
}

export function shallowReadonly (obj) {
    return createReactive(obj, true, true);
}