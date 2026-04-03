// 响应式/components/AsyncComp.js

export const MyErrorComp = {
    name: "MyErrorComp",
    props: {
        error: {
            type: Error,
            required: true,
        },
    },
    // 使用 render 函数替代原来的 template, methods, style 写法
    render() {
        return {
            type: 'div',
            props: {    
                class: 'error-container',
                style: 'padding: 20px; border: 1px solid #ff6b6b; border-radius: 4px; background-color: #ffe0e0; text-align: center;'
            },
            children: [
                {
                    type: 'h3',
                    children: '组件加载失败'
                },
                {
                    type: 'p',
                    props: {
                        style: 'color: #d63031; margin: 10px 0;'
                    },
                    children: this.error ? this.error.message : '未知错误'
                },
                {
                    type: 'button',
                    props: {
                        onClick: () => {
                            // 简单的重试机制：刷新页面
                            window.location.reload();
                        }
                    },
                    children: '重试'
                }
            ]
        };
    }
};