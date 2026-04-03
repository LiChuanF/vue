// 响应式/Teleport/demo.js

import { ref } from '../ref/index.js';
import { onMounted } from '../LifeCycle/index.js';
import { Teleport } from './index.js';
import { renderer } from '../index.js';

const TeleportApp = {
    setup() {
        const isTeleported = ref(false);
        const toggleTeleport = () => {
            isTeleported.value = !isTeleported.value;
        };
        onMounted(() => {
            document.getElementById('teleport-toggle').addEventListener('click', toggleTeleport);
        });
        return () => {
            const content = {
                type: 'div',
                props: {
                    class: 'teleport-content'
                },
                children: [
                    {
                        type: 'h3',
                        children: '这是一段可传送的内容'
                    },
                    {
                        type: 'p',
                        children: `当前状态: ${isTeleported.value ? '已传送到目标容器' : '在源容器中'}`
                    }
                ]
            };
            if (isTeleported.value) {
                return {
                    type: Teleport,
                    props: { to: '#teleport-target' },
                    children: [content]
                };
            }
            return content;
        };
    }
};

export function mountTeleportDemo() {
    renderer.render({ type: TeleportApp }, document.getElementById('teleport-source'));
}