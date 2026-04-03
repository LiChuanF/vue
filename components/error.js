export const ErrorComp = (error, loadData) => ({
    type: 'div',
    props: {
        class: 'error-container',
        style: 'text-align: center; '
    },
    children: [
        {
            type: 'h3',
            props: {
                style: 'color: #e74c3c; margin: 0 0 10px 0;'
            },
            children: '加载失败'
        },
        {
            type: 'p',
            props: {
                style: 'color: #666; margin: 0 0 15px 0;'
            },
            children: error
        },
        {
            type: 'button',
            props: {
                style: 'padding: 8px 16px; background-color: #3498db; color: white; border: none; border-radius: 4px; cursor: pointer;',
                onClick: () => loadData()
            },
            children: '重新加载'
        }
    ]
});
