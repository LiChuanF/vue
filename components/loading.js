export const LoadingComp = {
    name: 'LoadingComp',
    type: 'div',
    props: {
        class: 'loading-container',
        style: 'text-align: center;'
    },
    children: [
        {
            type: 'div',
            props: {
                class: 'loading-spinner',
                style: 'display: inline-block; width: 20px; height: 20px;border-top: 2px solid #3498db; border-radius: 50%; animation: spin 1s linear infinite;'
            },
            children: '',
            key: 'loading-spinner'
        },
        {
            type: 'p',
            props: {
                style: 'margin-top: 10px; color: #666;'
            },
            children: '正在加载数据...',
            key: 'loading-text'
        }
    ]
}