// 响应式/index.js

import { createdRenderer, defineAsyncComponent } from './Renderer/渲染器.js';
import { normalizeClass, shouldSetAsProps } from './common/index.js';
import { onMounted } from './LifeCycle/index.js';
import { ref } from './ref/index.js';
import { LoadingComp } from './components/loading.js';
import { ErrorComp } from './components/error.js';
import { MyErrorComp } from './components/AsyncComp.js';
import { mountKeepAliveDemo } from './KeepAlive/demo.js';
import { mountTeleportDemo } from './Teleport/demo.js';
import { mountLifeCycleDemo } from './LifeCycle/demo.js';

export const renderer = createdRenderer({
    createElement (tag) {
        return document.createElement(tag);
    },
    setElementText (el, text) {
        el.textContent = text;
    },
    insert (el, parent, anchor = null) {
        parent.insertBefore(el, anchor);
    },
    createText (text) {
        return document.createTextNode(text);
    },
    setText (el, text) {
        el.nodeValue = text;
    },
    patchProps (el, key, prevValue, nextValue) {
        if (/^on/.test(key)) {
            const invokers = el._vei || (el._vei = {});
            let invoker = invokers[key];
            const name = key.slice(2).toLowerCase();
            if (nextValue) {
                if (!invoker) {
                    invoker = el._vei[key] = (e) => {
                        if (e.timeStamp < invoker.attached) return;
                        if (Array.isArray(invoker.value)) {
                            invoker.value.forEach(fn => fn(e));
                        } else {
                            invoker.value(e);
                        }
                    };
                    invoker.value = nextValue;
                    invoker.attached = performance.now();
                    el.addEventListener(name, invoker);
                } else {
                    invoker.value = nextValue;
                }
            } else if (invoker) {
                el.removeEventListener(name, invoker);
            }
        } else if (key === 'class') {
            el.className = nextValue || '';
        } else if (shouldSetAsProps(el, key, nextValue)) {
            const type = typeof el[key];
            if (type === 'boolean' && nextValue === '') {
                el[key] = true;
            } else {
                el[key] = nextValue;
            }
        } else {
            el.setAttribute(key, nextValue);
        }
    },
});


const sortComp = {
    type: "div",
    children: [
        { type: "p", children: "a", key: "k1" },
        { type: "p", children: "b", key: "k2" },
        { type: "p", children: "c", key: "k3" },
        { type: "p", children: "d", key: "k4" },
        { type: "p", children: "f", key: "k6" },
        { type: "p", children: "e", key: "k5" },
    ],
};

const newSortComp = {
    type: "div",
    props: {
        class: ["foo", "bar"],
    },
    children: [
        {
            type: "p",
            children: "a.1",
            key: "k1",
            props: {
                onClick: [
                    () => {
                        alert("clicked 1");
                    },
                ],
                class: normalizeClass(["foo", "bar"]),
            },
        },
        { type: "p", children: "c.3", key: "k3" },
        { type: "p", children: "d.4", key: "k4" },
        { type: "p", children: "b.2", key: "k2" },
        // { type: "p", children: "g.7", key: "k7" },
        // { type: "p", children: "e.5", key: "k5" },
    ],
};

renderer.render(sortComp, document.getElementById("a"));
document.getElementById("b").addEventListener("click", () => {
    renderer.render(newSortComp, document.getElementById("a"));
});

// Component Demos
// 渲染组件
const MyComponent = {
    name: "MyComponent",
    props: {
        title: String,
    },
    data () {
        return {
            foo: "这是渲染组件的 foo",
        };
    },
    render () {
        return {
            type: "div",
            children: `foo 的值是: ${this.foo} ---- 传递的title的值是: ${this.title}`, // 同时使用组件状态和props
        };
    },
};
renderer.render({ type: MyComponent, props: { title: "我是传入的title值" } }, document.getElementById("c"));
document.getElementById("d").addEventListener("click", () => {
    renderer.render({ type: MyComponent, props: { title: '我是传入的title值变化' } }, document.getElementById("c"));
});

const MyComponent2 = {
    name: "MyComponent2",
    props: {
        title: String,
    },
    setup (props, { emit }) {
        emit('change', 1, 2)
        return () => {
            return {
                type: "div",
                children: `title 的值是: ${props.title}`, // 同时使用组件状态和props
            };
        }
    },
}
renderer.render({ type: MyComponent2, props: { title: "SET up", onChange: (v1, v2) => console.log(v1, v2) } }, document.getElementById("e"));


// Loading Component Demo
const LoadingComponent = {
    name: "LoadingComponent",
    props: {
        delay: {
            type: Number,
            default: 2000
        }
    },
    setup (props) {
        const isLoading = ref(true);
        const data = ref(null);
        const error = ref(null);

        // 模拟异步数据加载
        const loadData = async () => {
            try {
                isLoading.value = true;
                error.value = null;
                console.log('开始加载数据...');

                // 模拟网络请求延迟
                await new Promise(resolve => setTimeout(resolve, props.delay || 2000));

                // 模拟随机成功或失败
                if (Math.random() > 0.2) {
                    const newData = {
                        title: "数据加载成功",
                        content: "这是从服务器获取的数据内容",
                        timestamp: new Date().toLocaleString()
                    };
                    data.value = newData;
                    console.log('数据加载成功:', newData);
                } else {
                    throw new Error("网络请求失败");
                }
            } catch (err) {
                error.value = err.message;
                console.log('数据加载失败:', err.message);
            } finally {
                isLoading.value = false;
                console.log('加载状态更新为:', isLoading.value);
            }
        };

        // 组件挂载时开始加载数据
        onMounted(() => {
            console.log('组件已挂载，开始加载数据');
            loadData();
        });

        // 返回状态和方法，让渲染函数可以访问
        return {
            isLoading,
            data,
            error,
            loadData
        };
    },
    render () {
        console.log('渲染函数执行，当前状态:', {
            isLoading: this.isLoading,
            hasData: !!this.data,
            hasError: !!this.error
        });

        if (this.isLoading) {
            return LoadingComp
        }
        if (this.error) {
            return ErrorComp(this.error, this.loadData)
        }

        if (this.data) {
            return {
                type: 'div',
                props: {
                    class: 'content-container',
                    style: 'text-align: center; '
                },
                children: [
                    {
                        type: 'h2',
                        props: {
                            style: 'color: #27ae60; margin: 0 0 10px 0;'
                        },
                        children: this.data.title,
                        key: 'title'
                    },
                    {
                        type: 'p',
                        props: {
                            style: 'margin: 0 0 10px 0;'
                        },
                        children: this.data.content,
                        key: 'content'
                    },
                    {
                        type: 'h2',
                        props: {
                            style: 'color: #666;'
                        },
                        children: `加载时间: ${this.data.timestamp}`,
                        key: 'timestamp'
                    },
                    {
                        type: 'br'
                    },
                    {
                        type: 'button',
                        props: {
                            style: 'margin-top: 10px; padding: 8px 16px; background-color: #3498db; color: white; border: none; border-radius: 4px; cursor: pointer;',
                            onClick: () => this.loadData()
                        },
                        children: '重新加载',
                        key: 'reload'
                    }
                ]
            };
        }

        return {
            type: 'div',
            children: '没有数据'
        };
    }
};
renderer.render({ type: LoadingComponent, props: { delay: 300 } }, document.getElementById("loading-demo"));


// Async Component Demo

const AsyncComp = defineAsyncComponent({
    loader: () => {
        return new Promise((resolve) => {
            // 模拟异步加载组件
            setTimeout(() => {
                resolve({
                    setup () {
                        return () => {
                            return {
                                type: 'div',
                                props: {
                                    style: 'padding: 20px; background-color: #f0f8ff; border-radius: 8px;'
                                },
                                children: [
                                    {
                                        type: 'h2',
                                        children: '这是一个异步加载的组件',
                                        key: 'title'
                                    },
                                    {
                                        type: 'p',
                                        children: `加载时间: ${new Date().toLocaleString()}`,
                                        key: 'time'
                                    }
                                ]
                            }
                        }
                    }
                });
            }, 1500); // 1.5秒后加载完成
        });
    },
    delay: 200, // 延迟时间，其单位为 ms
    loadingComponent: LoadingComp,
    errorComponent: MyErrorComp, // 指定出错时要渲染的组件
    timeout: 2000, // 超时时长，其单位为 ms
});
renderer.render({ type: AsyncComp }, document.getElementById("async-demo"));


// 3. Mount Demos from other files
mountKeepAliveDemo();
mountTeleportDemo();
mountLifeCycleDemo();