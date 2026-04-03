// 响应式/KeepAlive/demo.js

import { KeepAlive } from './index.js';
import { renderer } from '../index.js';

const CompA = {
    name: 'CompA',
    data() {
        return {
            count: 0
        };
    },
    // 组件的生命周期钩子
    mounted() {
        console.log('CompA 被挂载');
    },
    unmounted() {
        console.log('CompA 被卸载');
    },
    render() {
        return {
            type: 'div',
            props: {
                style: 'padding: 10px; background-color: #f0f8ff; border-radius: 4px;'
            },
            children: [
                {
                    type: 'h3',
                    children: '组件A'
                },
                {
                    type: 'p',
                    children: `当前计数: ${this.count}`
                },
                {
                    type: 'button',
                    props: {
                        onClick: () => {
                            this.count++;
                        },
                        style: 'padding: 5px 10px; margin-right: 10px; background-color: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer;'
                    },
                    children: '增加计数'
                }
            ]
        };
    }
};

const CompB = {
    name: 'CompB',
    data() {
        return {
            message: '这是组件B的消息'
        };
    },
    // 组件的生命周期钩子
    mounted() {
        console.log('CompB 被挂载');
    },
    unmounted() {
        console.log('CompB 被卸载');
    },
    render() {
        return {
            type: 'div',
            props: {
                style: 'padding: 10px; background-color: #fff0f5; border-radius: 4px;'
            },
            children: [
                {
                    type: 'h3',
                    children: '组件B'
                },
                {
                    type: 'input',
                    props: {
                        value: this.message,
                        onInput: (e) => {
                            this.message = e.target.value;
                        },
                        style: 'padding: 5px; margin-bottom: 10px; width: 100%; border: 1px solid #ddd; border-radius: 4px;'
                    }
                },
                {
                    type: 'p',
                    children: `输入的消息: ${this.message}`
                }
            ]
        };
    }
};
const KeepAliveDemo = {
    name: 'KeepAliveDemo',
    data() {
        return {
            currentComponent: 'CompA'
        };
    },
    render() {
        // 根据当前选择的组件类型创建对应的 VNode
        const currentVNode = {
            type: this.currentComponent === 'CompA' ? CompA : CompB
        };
        
        return {
            type: 'div',
            props: {
                style: 'border: 1px solid #ddd; padding: 15px; border-radius: 8px; max-width: 500px; margin: 0 auto;'
            },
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
                                onClick: () => {
                                    this.currentComponent = 'CompA';
                                },
                                style: `padding: 8px 16px; margin-right: 10px; background-color: ${this.currentComponent === 'CompA' ? '#4CAF50' : '#f1f1f1'}; color: ${this.currentComponent === 'CompA' ? 'white' : 'black'}; border: none; border-radius: 4px; cursor: pointer;`
                            },
                            children: '显示组件A'
                        },
                        {
                            type: 'button',
                            props: {
                                onClick: () => {
                                    this.currentComponent = 'CompB';
                                },
                                style: `padding: 8px 16px; background-color: ${this.currentComponent === 'CompB' ? '#4CAF50' : '#f1f1f1'}; color: ${this.currentComponent === 'CompB' ? 'white' : 'black'}; border: none; border-radius: 4px; cursor: pointer;`
                            },
                            children: '显示组件B'
                        }
                    ]
                },
                {
                    type: 'div',
                    props: {
                        style: 'border-top: 1px solid #eee; padding-top: 15px;'
                    },
                    children: [
                        {
                            type: 'h2',
                            children: '使用 KeepAlive:'
                        },
                        {
                            type: KeepAlive,
                            children: {
                                default: () => currentVNode
                            }
                        }
                    ]
                },
                {
                    type: 'div',
                    props: {
                        style: 'border-top: 1px solid #eee; margin-top: 15px; padding-top: 15px;'
                    },
                    children: [
                        {
                            type: 'h2',
                            children: '不使用 KeepAlive:'
                        },
                        currentVNode
                    ]
                }
            ]
        };
    }
};

export function mountKeepAliveDemo() {
    renderer.render({ type: KeepAliveDemo }, document.getElementById('keepalive-demo'));
}