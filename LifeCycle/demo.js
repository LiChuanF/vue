// 响应式/LifeCycle/demo.js

import { ref } from '../ref/index.js';
import { onBeforeMount, onMounted, onBeforeUpdate, onUpdated, onBeforeUnmount, onUnmounted } from './index.js';
import { renderer } from '../index.js';

const LifeCycleDemoComponent = {
    name: 'LifeCycleDemoComponent',
    props: {
        msg: String
    },
    setup(props) {
        const count = ref(0);
        const logs = ref([]);

        const addLog = (msg) => {
            console.log(msg);
            logs.value.push(msg);
        };

        onBeforeMount(() => {
            addLog('Hook: onBeforeMount executed');
        });

        onMounted(() => {
            addLog('Hook: onMounted executed');
        });

        onBeforeUpdate(() => {
            addLog(`Hook: onBeforeUpdate executed (count: ${count.value}, msg: ${props.msg})`);
        });

        onUpdated(() => {
            addLog(`Hook: onUpdated executed (count: ${count.value}, msg: ${props.msg})`);
        });

        onBeforeUnmount(() => {
            addLog('Hook: onBeforeUnmount executed');
        });

        onUnmounted(() => {
            addLog('Hook: onUnmounted executed');
        });

        return {
            count,
            logs,
            increment: () => count.value++,
            clearLogs: () => logs.value = []
        };
    },
    render() {
        return {
            type: 'div',
            props: {
                style: 'padding: 20px; border: 1px solid #3498db; border-radius: 8px; background-color: #f0f8ff;'
            },
            children: [
                {
                    type: 'h3',
                    children: `生命周期钩子演示 - ${this.msg}`
                },
                {
                    type: 'p',
                    children: `当前计数: ${this.count}`
                },
                {
                    type: 'button',
                    props: {
                        onClick: this.increment,
                        style: 'padding: 8px 16px; margin-right: 10px; background-color: #2ecc71; color: white; border: none; border-radius: 4px; cursor: pointer;'
                    },
                    children: '增加计数 (触发Update)'
                },
                {
                    type: 'button',
                    props: {
                        onClick: this.clearLogs,
                        style: 'padding: 8px 16px; background-color: #e74c3c; color: white; border: none; border-radius: 4px; cursor: pointer;'
                    },
                    children: '清除日志'
                },
                {
                    type: 'div',
                    props: {
                        style: 'margin-top: 15px; padding: 10px; background-color: #333; color: #0f0; border-radius: 4px; font-family: monospace; max-height: 150px; overflow-y: auto;'
                    },
                    children: this.logs.length ? this.logs.map((log, index) => ({
                        type: 'div',
                        key: String(index),
                        children: log
                    })) : '暂无日志...'
                }
            ]
        };
    }
};

export function mountLifeCycleDemo() {
    const container = document.getElementById('lifecycle-demo');
    if (!container) return;

    const showComponent = ref(true);
    const parentMsg = ref('初始属性');

    const ParentComponent = {
        name: 'ParentComponent',
        setup() {
            return {
                showComponent,
                parentMsg,
                toggleComponent: () => showComponent.value = !showComponent.value,
                changeMsg: () => parentMsg.value = parentMsg.value === '初始属性' ? '更新后的属性' : '初始属性'
            };
        },
        render() {
            return {
                type: 'div',
                children: [
                    {
                        type: 'div',
                        props: {
                            style: 'margin-bottom: 15px;'
                        },
                        children: [
                            {
                                type: 'button',
                                props: {
                                    onClick: this.toggleComponent,
                                    style: 'padding: 8px 16px; margin-right: 10px; background-color: #9b59b6; color: white; border: none; border-radius: 4px; cursor: pointer;'
                                },
                                children: this.showComponent ? '卸载组件 (触发Unmount)' : '挂载组件 (触发Mount)'
                            },
                            {
                                type: 'button',
                                props: {
                                    onClick: this.changeMsg,
                                    style: 'padding: 8px 16px; background-color: #f39c12; color: white; border: none; border-radius: 4px; cursor: pointer;'
                                },
                                children: '更改传入的Props (触发Update)'
                            }
                        ]
                    },
                    this.showComponent ? {
                        type: LifeCycleDemoComponent,
                        props: {
                            msg: this.parentMsg
                        }
                    } : {
                        type: 'div',
                        props: {
                            style: 'padding: 20px; color: #7f8c8d; font-style: italic;'
                        },
                        children: '组件已卸载'
                    }
                ]
            };
        }
    };

    renderer.render({ type: ParentComponent }, container);
}