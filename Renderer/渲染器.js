// 响应式/Renderer/渲染器.js

import {
    reactive,
    shallowReactive,
    shallowReadonly,
} from "../reactive/index.js";
import { effect, scheduleJob } from "../reactivity-core.js";
import { ref, shallowRef, proxyRefs } from "../ref/index.js";
import { onUnmounted } from "../LifeCycle/index.js";
import { resolveProps, hasPropsChanged, lis } from "../common/index.js";

export const Text = Symbol();
export const Comment = Symbol();
export const Fragment = Symbol();

export let currentInstance = null;
export const setCurrentInstance = (instance) => {
    currentInstance = instance;
};

function defineAsyncComponent(options) {
    // options 可以是配置项，也可以是加载器
    if (typeof options === "function") {
        // 如果 options 是加载器，则将其格式化为配置项形式
        options = {
            loader: options,
        };
    }

    const { loader } = options;

    let InnerComp = null; // 内部组件，用于渲染

    return {
        name: "AsyncComponentWrapper",
        setup() {
            const loaded = ref(false); // 代表组件是否加载完成，默认为 false，即没有加载完成
            const timeout = ref(false); // 代表是否超时，默认为 false，即没有超时
            const error = shallowRef(null); // 代表加载组件时是否发生错误，默认为 null，即没有错误
            const loading = ref(false); // 代表是否正在加载组件，默认为 false，即没有正在加载
            let loadingTimer = null; // 用于记录加载定时器的 ID

            if (options.delay) {
                // 如果配置了延迟时间
                loadingTimer = setTimeout(() => {
                    loading.value = true;
                }, options.delay);
            } else {
                loading.value = true;
            }

            loader()
                .then((c) => {
                    InnerComp = c;
                    loaded.value = true;
                })
                .catch((e) => (error.value = e))
                .finally(() => {
                    loading.value = false;
                    clearTimeout(loadingTimer);
                });

            let timer = null;
            if (options.timeout) {
                // 如果指定了超时时长，则开启一个定时器计时
                timer = setTimeout(() => {
                    const err = new Error(
                        `Async component timed out after ${options.timeout}ms.`,
                    );
                    // 超时后将 timeout 设置为 true
                    error.value = err;
                }, options.timeout);
            }
            // 包装组件被卸载时清除定时器
            onUnmounted(() => clearTimeout(timer));

            // 占位内容
            const placeholder = { type: Text, children: "" };

            return () => {
                if (loaded.value) {
                    // 如果组件异步加载成功，则渲染被加载的组件
                    return { type: InnerComp };
                } else if (error.value && options.errorComponent) {
                    // 如果组件正在加载中，则渲染加载组件
                    return {
                        type: options.errorComponent,
                        props: { error: error.value },
                    };
                } else if (timeout.value) {
                    // 如果加载超时，并且用户指定了 Error 组件，则渲染该组件
                    return options.errorComponent
                        ? { type: options.errorComponent }
                        : placeholder;
                }
                return placeholder;
            };
        },
    };
}

export function createdRenderer(options) {
    const {
        createElement,
        setElementText,
        insert,
        patchProps,
        createText,
        setText,
    } = options;

    function mountComponent(vnode, container, anchor) {
        const componentOptions = vnode.type;
        let {
            render,
            data,
            props: propsOption,
            setup,
            beforeCreate,
            created,
            beforeMount,
            mounted,
            beforeUpdate,
            updated,
        } = componentOptions;

        beforeCreate && beforeCreate();

        const state = data ? reactive(data()) : null;
        const [props, attrs] = resolveProps(propsOption, vnode.props);
        const slots = vnode.children || {};

        const instance = {
            state,
            props: shallowReactive(props),
            isMounted: false,
            subTree: null,
            slots,
            mounted: [],
            unmounted: [],
            keepAliveCtx: null,
        };

        const isKeepAlive = vnode.type.__isKeepAlive;
        if (isKeepAlive) {
            instance.keepAliveCtx = {
                move(vnode, container, anchor) {
                    insert(vnode.component.subTree.el, container, anchor);
                },
                createElement,
            };
        }

        function emit(event, ...payload) {
            const eventName = `on${event[0].toUpperCase() + event.slice(1)}`;
            const handler = instance.props[eventName];
            if (handler) {
                handler(...payload);
            } else {
                console.error("Event handler not found");
            }
        }

        const setupContext = { attrs, emit, slots };
        setCurrentInstance(instance);
        const setupResult = setup
            ? setup(shallowReadonly(instance.props), setupContext)
            : null;
        setCurrentInstance(null);

        let setupState = null;
        if (typeof setupResult === "function") {
            if (render)
                console.error(
                    'setup returned a render function, "render" option will be ignored.',
                );
            render = setupResult;
        } else if (setupResult) {
            setupState = proxyRefs(setupResult); // 处理 setup 返回的对象
        }

        vnode.component = instance;

        const renderContext = new Proxy(instance, {
            get(t, k, r) {
                const { state, props, slots } = t;
                if (k === "$slots") return slots;
                if (setupState && k in setupState) {
                    return setupState[k];
                }
                if (state && k in state) {
                    return state[k];
                }
                if (k in props) {
                    return props[k];
                }
                console.error("Property not found on render context:", k);
            },
            set(t, k, v, r) {
                const { state, props } = t;
                if (setupState && k in setupState) {
                    if (setupState[k] && setupState[k].__v_isRef) {
                        setupState[k].value = v;
                    } else {
                        setupState[k] = v;
                    }
                } else if (state && k in state) {
                    state[k] = v;
                } else if (k in props) {
                    console.warn(
                        `Attempting to mutate prop "${k}". Props are readonly.`,
                    );
                } else {
                    console.error("Property not found on render context:", k);
                }
                return true;
            },
        });
        instance.renderContext = renderContext;

        created && created.call(renderContext);

        const update = effect(
            () => {
                const subTree = render.call(renderContext, renderContext);
                if (!instance.isMounted) {
                    beforeMount && beforeMount.call(renderContext);
                    if (instance.beforeMount) {
                        instance.beforeMount.forEach((hook) =>
                            hook.call(renderContext),
                        );
                    }
                    patch(null, subTree, container, anchor);
                    instance.isMounted = true;
                    mounted && mounted.call(renderContext);
                    if (instance.mounted) {
                        instance.mounted.forEach((hook) =>
                            hook.call(renderContext),
                        );
                    }
                } else {
                    beforeUpdate && beforeUpdate.call(renderContext);
                    if (instance.beforeUpdate) {
                        instance.beforeUpdate.forEach((hook) =>
                            hook.call(renderContext),
                        );
                    }
                    patch(instance.subTree, subTree, container, anchor);
                    updated && updated.call(renderContext);
                    if (instance.updated) {
                        instance.updated.forEach((hook) =>
                            hook.call(renderContext),
                        );
                    }
                }
                instance.subTree = subTree;
            },
            {
                scheduler: scheduleJob,
            },
        );

        instance.update = update;
    }

    function patchComponent(n1, n2, container, anchor) {
        const instance = (n2.component = n1.component);
        const { props } = instance;
        if (hasPropsChanged(n1.props, n2.props)) {
            const [nextProps] = resolveProps(n2.type.props, n2.props);
            for (const k in nextProps) {
                props[k] = nextProps[k];
            }
            for (const k in props) {
                if (!(k in nextProps)) delete props[k];
            }
        }
        if (n2.children) {
            instance.slots = n2.children;
        }
        if (instance.update) {
            scheduleJob(instance.update);
        }
    }

    function unmount(vnode) {
        if (vnode.type === Fragment) {
            vnode.children.forEach((c) => unmount(c));
            return;
        } else if (typeof vnode.type === "object") {
            if (vnode.shouldKeepAlive) {
                vnode.keepAliveInstance._deActivate(vnode);
            } else {
                const componentOptions = vnode.type;
                const { beforeUnmount, unmounted } = componentOptions;
                const renderContext = vnode.component.renderContext;
                beforeUnmount && beforeUnmount.call(renderContext);
                if (vnode.component && vnode.component.beforeUnmount) {
                    vnode.component.beforeUnmount.forEach((hook) =>
                        hook.call(renderContext),
                    );
                }
                unmount(vnode.component.subTree);
                unmounted && unmounted.call(renderContext);
                if (vnode.component && vnode.component.unmounted) {
                    vnode.component.unmounted.forEach((hook) =>
                        hook.call(renderContext),
                    );
                }
            }
            return;
        }
        console.log(vnode.el);

        const el = vnode.el;
        if (el) {
            const parent = el.parentNode;
            if (parent) {
                parent.removeChild(el);
            }
        }
    }

    // ... (omitting patch, patchElement, patchChildren, etc. for brevity, they don't need module-specific changes, just ensure they call the correct local functions)
    // The following is a simplified placeholder for the full patch logic
    function patch(n1, n2, container, anchor) {
        if (n1 && n1.type !== n2.type) {
            unmount(n1);
            n1 = null;
        }

        const { type } = n2;

        if (typeof type === "string") {
            if (!n1) {
                mountElement(n2, container, anchor);
            } else {
                patchElement(n1, n2);
            }
        } else if (type === Text) {
            if (!n1) {
                const el = (n2.el = createText(n2.children));
                insert(el, container);
            } else {
                const el = (n2.el = n1.el);
                if (n2.children !== n1.children) {
                    setText(el, n2.children);
                }
            }
        } else if (type === Fragment) {
            if (!n1) {
                n2.children.forEach((c) => patch(null, c, container));
            } else {
                patchChildren(n1, n2, container);
            }
        } else if (typeof type === "object" && type.__isTeleport) {
            type.process(n1, n2, container, anchor, {
                patch,
                patchChildren,
                unmount,
                move(vnode, container, anchor) {
                    insert(
                        vnode.component ? vnode.component.subTree.el : vnode.el,
                        container,
                        anchor,
                    );
                },
            });
        } else if (typeof type === "object" || typeof type === "function") {
            if (!n1) {
                // -- 这里是 KeepAlive 激活逻辑的关键 --
                // 如果 vnode.keptAlive 为 true，则不会挂载新组件，而是激活它
                if (n2.keptAlive) {
                    n2.keepAliveInstance._activate(n2, container, anchor);
                } else {
                    mountComponent(n2, container, anchor);
                }
            } else {
                patchComponent(n1, n2, anchor);
            }
        }
    }

    function mountElement(vnode, container, anchor) {
        const el = (vnode.el = createElement(vnode.type));
        if (typeof vnode.children === "string") {
            setElementText(el, vnode.children);
        } else if (Array.isArray(vnode.children)) {
            vnode.children.forEach((child) => {
                patch(null, child, el);
            });
        }

        if (vnode.props) {
            for (const key in vnode.props) {
                patchProps(el, key, null, vnode.props[key]);
            }
        }
        insert(el, container, anchor);
    }

    function patchElement(n1, n2) {
        const el = (n2.el = n1.el);
        const oldProps = n1.props || {};
        const newProps = n2.props || {};

        for (const key in newProps) {
            if (newProps[key] !== oldProps[key]) {
                patchProps(el, key, oldProps[key], newProps[key]);
            }
        }
        for (const key in oldProps) {
            if (!(key in newProps)) {
                patchProps(el, key, oldProps[key], null);
            }
        }
        patchChildren(n1, n2, el);
    }

    function patchChildren(n1, n2, container) {
        if (typeof n2.children === "string") {
            if (Array.isArray(n1.children)) {
                n1.children.forEach((c) => unmount(c));
            }
            setElementText(container, n2.children);
        } else if (Array.isArray(n2.children)) {
            patchKeyedChildren(n1, n2, container);
        } else {
            if (Array.isArray(n1.children)) {
                n1.children.forEach((c) => unmount(c));
            } else if (typeof n1.children === "string") {
                setElementText(container, "");
            }
        }
    }

    /**
     *  快速 Diff 算法在实测中性能最优。它借鉴了文本 Diff 中的预处理
        思路，先处理新旧两组子节点中相同的前置节点和相同的后置节点。
        当前置节点和后置节点全部处理完毕后，如果无法简单地通过挂载新
        节点或者卸载已经不存在的节点来完成更新，则需要根据节点的索引
        关系，构造出一个最长递增子序列。最长递增子序列所指向的节点即
        为不需要移动的节点。

    */
    function patchKeyedChildren(n1, n2, container) {
        const newChildren = n2.children;
        const oldChildren = n1.children;
        // 处理相同的前置节点
        // 索引 j 指向新旧两组子节点的开头
        let j = 0;
        let oldVNode = oldChildren[j];
        let newVNode = newChildren[j];
        // while 循环向后遍历，直到遇到拥有不同 key 值的节点为
        while (
            j < oldChildren.length &&
            j < newChildren.length &&
            oldVNode &&
            newVNode &&
            oldVNode.key === newVNode.key
        ) {
            patch(oldVNode, newVNode, container);
            // 更新索引 j，让其递增
            j++;
            oldVNode = oldChildren[j];
            newVNode = newChildren[j];
        }
        // 更新相同的后置节点
        // 索引 oldEnd 指向旧的一组子节点的最后一个节点
        let oldEnd = oldChildren.length - 1;
        // 索引 newEnd 指向新的一组子节点的最后一个节点
        let newEnd = newChildren.length - 1;

        oldVNode = oldChildren[oldEnd];
        newVNode = newChildren[newEnd];

        // while 循环从后向前遍历，直到遇到拥有不同 key 值的节点为止
        while (
            oldEnd >= j &&
            newEnd >= j &&
            oldVNode &&
            newVNode &&
            oldVNode.key === newVNode.key
        ) {
            patch(oldVNode, newVNode, container);
            // 更新索引，让其递减
            oldEnd--;
            newEnd--;
            oldVNode = oldChildren[oldEnd];
            newVNode = newChildren[newEnd];
        }

        // 预处理完毕后，如果满足如下条件，则说明从 j --> newEnd 之间的节点应作
        // 为新节点插入
        if (j > oldEnd && j <= newEnd) {
            // j 比 oldEnd 大说明有新增节点
            // .VisibleIndex 指向了新增节点的起始索引
            // 添加锚点
            const anchorIndex = newEnd + 1;
            const anchor =
                anchorIndex < newChildren.length
                    ? newChildren[anchorIndex].el
                    : null;
            while (j <= newEnd) {
                patch(null, newChildren[j++], container, anchor);
            }
        } else if (j > newEnd && j <= oldEnd) {
            // j 比 newEnd 大说明有需要卸载的节点
            while (j <= oldEnd) {
                unmount(oldChildren[j++]);
            }
        } else {
            // 新的一组子节点中剩余未处理节点的数量
            const count = newEnd - j + 1;
            // 构造 source 数组  表示旧的节点的下标在新的节点中的位置
            // source数组表示新节点在旧节点数组中的索引位置。如果为-1，则表示该新节点在旧节点中不存在（需要新创建）。
            // 或者更详细地说：source[i]存储的是新子节点中索引为i+newStart的节点在旧子节点数组中的索引位置
            const source = new Array(count);
            source.fill(-1);
            // oldStart 和 newStart 分别为起始索引，即 j
            const oldStart = j;
            const newStart = j;
            let moved = false; //代表是否需要移动节点
            let pos = 0; //遍历旧的一组子节点的过程中遇到的最大索引值 k

            // 构建索引表
            //创建一个映射表，key是新子节点的key值，value是该节点在新子节点数组中的索引位置
            const keyIndex = {};
            for (let i = newStart; i <= newEnd; i++) {
                keyIndex[newChildren[i].key] = i;
            }

            // 新增 patched 变量，代表更新过的节点数量
            let patched = 0;
            // 遍历旧的一组子节点
            for (let i = oldStart; i <= oldEnd; i++) {
                oldVNode = oldChildren[i];
                if (patched <= count) {
                    // 寻找旧的一组子节点中具有相同 key 值的节点
                    const k = keyIndex[oldVNode.key];
                    if (typeof k !== "undefined") {
                        newVNode = newChildren[k];
                        patch(oldVNode, newVNode, container);
                        patched++;
                        source[k - newStart] = i;
                        if (k < pos) {
                            moved = true;
                        } else {
                            pos = k;
                        }
                    } else {
                        unmount(oldVNode);
                    }
                } else {
                    unmount(oldVNode);
                }
            }
            if (moved) {
                const seq = lis(source);
                // s 指向最长递增子序列的最后一个元素
                let s = seq.length - 1;
                // 指向新的一组子节点的最后一个元素
                let i = count - 1;
                for (i; i >= 0; i--) {
                    if (source[i] === -1) {
                        // 说明索引为 i 的节点是全新的节点，应该将其挂载
                        // 该节点在新 children 中的真实位置索引
                        const pos = i + newStart;
                        const newVNode = newChildren[pos];
                        // 该节点的下一个节点的位置索引
                        const nextPos = pos + 1;
                        // 锚点
                        const anchor =
                            nextPos < newChildren.length
                                ? newChildren[nextPos].el
                                : null;
                        // 挂载
                        patch(null, newVNode, container, anchor);
                    } else if (i !== seq[s]) {
                        // 说明该节点需要移动
                        // 该节点在新的一组子节点中的真实位置索引
                        const pos = i + newStart;
                        const newVNode = newChildren[pos];
                        // 该节点的下一个节点的位置索引
                        const nextPos = pos + 1;
                        // 锚点
                        const anchor =
                            nextPos < newChildren.length
                                ? newChildren[nextPos].el
                                : null;
                        // 移动
                        insert(newVNode.el, container, anchor);
                    } else {
                        // 当 i === seq[s] 时，说明该位置的节点不需要移动
                        // 并让 s 指向下一个位置
                        s--;
                    }
                }
            } else {
                // 修复：当不需要移动时，仍然需要挂载新增的节点
                for (let i = count - 1; i >= 0; i--) {
                    if (source[i] === -1) {
                        // 说明索引为 i 的节点是全新的节点，应该将其挂载
                        const pos = i + newStart;
                        const newVNode = newChildren[pos];
                        const nextPos = pos + 1;
                        const anchor =
                            nextPos < newChildren.length
                                ? newChildren[nextPos].el
                                : null;
                        // 挂载
                        patch(null, newVNode, container, anchor);
                    }
                }
            }
        }
    }

    // 双端diff算法
    function patchKeyedChildren2(n1, n2, container) {
        const oldChildren = n1.children || [];
        const newChildren = n2.children || [];
        // 四个索引值
        let oldStartIdx = 0;
        let oldEndIdx = oldChildren.length - 1;
        let newStartIdx = 0;
        let newEndIdx = newChildren.length - 1;

        // 四个索引指向的 vnode 节点
        let oldStartVNode = oldChildren[oldStartIdx];
        let oldEndVNode = oldChildren[oldEndIdx];
        let newStartVNode = newChildren[newStartIdx];
        let newEndVNode = newChildren[newEndIdx];

        while (oldStartIdx <= oldEndIdx && newStartIdx <= newEndIdx) {
            // 增加两个判断分支，如果头尾部节点为 undefined，则说明该节点已经被处理
            // 过了，直接跳到下一个位置
            if (!oldStartVNode) {
                oldStartVNode = oldChildren[++oldStartIdx];
            } else if (!oldEndVNode) {
                oldEndVNode = oldChildren[--oldEndIdx];
            }
            // 第一步：oldStartVNode 和 newStartVNode 比较
            // 头比头
            else if (oldStartVNode.key === newStartVNode.key) {
                patch(oldStartVNode, newStartVNode, container);
                oldStartVNode = oldChildren[++oldStartIdx];
                newStartVNode = newChildren[++newStartIdx];
            }
            // 第二步：oldEndVNode 和 newEndVNode 比较
            // 尾比尾
            else if (oldEndVNode.key === newEndVNode.key) {
                patch(oldEndVNode, newEndVNode, container);
                oldEndVNode = oldChildren[--oldEndIdx];
                newEndVNode = newChildren[--newEndIdx];
            }
            // 第三步：oldStartVNode 和 newEndVNode 比较
            // 头比尾
            else if (oldStartVNode.key === newEndVNode.key) {
                // 调用 patch 函数在 oldStartVNode 和 newEndVNode 之间打补丁
                patch(oldStartVNode, newEndVNode, container);
                // 将旧的一组子节点的头部节点对应的真实 DOM 节点 oldStartVNode.el 移动到
                // 旧的一组子节点的尾部节点对应的真实 DOM 节点后面
                insert(oldStartVNode.el, container, oldEndVNode.el.nextSibling);
                // 更新相关索引到下一个位置
                oldStartVNode = oldChildren[++oldStartIdx];
                newEndVNode = newChildren[--newEndIdx];
            }
            // 第四步：oldEndVNode 和 newStartVNode 比较
            // 尾比头
            else if (oldEndVNode.key === newStartVNode.key) {
                // 仍然需要调用 patch 函数进行打补丁
                patch(oldEndVNode, newStartVNode, container);
                insert(oldEndVNode.el, container, oldStartVNode.el);

                oldEndVNode = oldChildren[--oldEndIdx];
                newStartVNode = newChildren[++newStartIdx];
            } else {
                // 第五步：idxInOld 就是新的一组子节点的头部节点在旧的一组子节点中的索引
                const idxInOld = oldChildren.findIndex(
                    (node) => node.key === newStartVNode.key,
                );
                // idxInOld 大于 0，说明找到了可复用的节点，并且需要将其对应的真实 DOM 移动到头部
                if (idxInOld > 0) {
                    const vnodeToMove = oldChildren[idxInOld];
                    patch(vnodeToMove, newStartVNode, container);
                    // 将 vnodeToMove.el 插入到基准节点之前
                    insert(vnodeToMove.el, container, oldStartVNode.el);
                    // 由于 vnodeToMove 对应的 DOM 节点已经移动到别处，因此将其设置为 null
                    oldChildren[idxInOld] = null;
                } else {
                    // 将 newStartVNode 作为新节点挂载到头部
                    patch(null, newStartVNode, container, oldStartVNode.el);
                }
                // 更新 newStartVNode
                newStartVNode = newChildren[++newStartIdx];
            }
        }

        // 循环结束后检查索引值的情况，
        // 当任一组的 start 指针超过 end 指针时，循环结束。
        // 如果 oldEndIdx < oldStartIdx && newStartIdx <= newEndIdx：说明新节点有剩余，需要挂载
        // 如果 newEndIdx < newStartIdx && oldStartIdx <= oldEndIdx：说明旧节点有剩余，需要卸载
        if (oldEndIdx < oldStartIdx && newStartIdx <= newEndIdx) {
            // 如果满足条件，则说明有新的节点遗留，需要挂载它们
            for (let i = newStartIdx; i <= newEndIdx; i++) {
                patch(null, newChildren[i], container, oldStartVNode.el);
            }
        } else if (newEndIdx < newStartIdx && oldStartIdx <= oldEndIdx) {
            // 如果满足条件，则说明有旧的节点遗留，需要卸载它们
            for (let i = oldStartIdx; i <= oldEndIdx; i++) {
                unmount(oldChildren[i]);
            }
        }
    }

    // 简单diff
    function patchKeyedChildren3(n1, n2, container) {
        const oldChildren = n1.children || [];
        const newChildren = n2.children || [];

        let lastIndex = 0;
        for (let i = 0; i < newChildren.length; i++) {
            const newVNode = newChildren[i];
            let j = 0;
            // 在第一层循环中定义变量 find，代表是否在旧的一组子节点中找到可复用的节点，
            // 初始值为 false，代表没找到
            let find = false;
            for (j; j < oldChildren.length; j++) {
                const oldVNode = oldChildren[j];
                if (newVNode.key === oldVNode.key) {
                    // 一旦找到可复用的节点，则将变量 find 的值设为 true
                    find = true;
                    patch(oldVNode, newVNode, container);
                    if (j < lastIndex) {
                        const prevVNode = newChildren[i - 1];
                        if (prevVNode) {
                            const anchor = prevVNode.el.nextSibling;
                            insert(newVNode.el, container, anchor);
                        }
                    } else {
                        lastIndex = j;
                    }
                    break;
                }
            }
            // 如果代码运行到这里，find 仍然为 false，
            // 说明当前 newVNode 没有在旧的一组子节点中找到可复用的节点
            // 也就是说，当前 newVNode 是新增节点，需要挂载
            if (!find) {
                // 为了将节点挂载到正确位置，我们需要先获取锚点元素
                // 首先获取当前 newVNode 的前一个 vnode 节点
                const prevVNode = newChildren[i - 1];
                let anchor = null;
                if (prevVNode) {
                    // 如果有前一个 vnode 节点，则使用它的下一个兄弟节点作为锚点元素
                    anchor = prevVNode.el.nextSibling;
                } else {
                    // 如果没有前一个 vnode 节点，说明即将挂载的新节点是第一个子节点
                    // 这时我们使用容器元素的 firstChild 作为锚点
                    anchor = container.firstChild;
                }
                // 挂载 newVNode
                patch(null, newVNode, container, anchor);
            }
        }
        // 上一步的更新操作完成后
        // 遍历旧的一组子节点
        for (let i = 0; i < oldChildren.length; i++) {
            const oldVNode = oldChildren[i];
            // 拿旧子节点 oldVNode 去新的一组子节点中寻找具有相同 key 值的节点
            const has = newChildren.find((vnode) => vnode.key === oldVNode.key);
            if (!has) {
                // 如果没有找到具有相同 key 值的节点，则说明需要删除该节点
                // 调用 unmount 函数将其卸载
                unmount(oldVNode);
            }
        }
    }
    function render(vnode, container) {
        if (vnode) {
            patch(container._vnode, vnode, container);
        } else {
            if (container._vnode) {
                unmount(container._vnode);
            }
        }
        container._vnode = vnode;
    }

    return { render, defineAsyncComponent };
}

export { defineAsyncComponent };
