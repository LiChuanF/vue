// 响应式/common/index.js

// The setCurrentInstance function has been moved to Renderer/渲染器.js

export function shouldSetAsProps(el, key, value) {
    if (key === "form" && el.tagName === "INPUT") return false;
    return key in el;
}

export function normalizeClass(value) {
    let res = "";
    if (typeof value === "string") {
        res = value;
    } else if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
            const normalized = normalizeClass(value[i]);
            if (normalized) {
                res += normalized + " ";
            }
        }
    } else if (typeof value === "object") {
        for (const name in value) {
            if (value[name]) {
                res += name + " ";
            }
        }
    }
    return res.trim();
}

export function resolveProps(options, propsData) {
    const props = {};
    const attrs = {};
    for (const key in propsData) {
        if ((options && key in options) || key.startsWith("on")) {
            props[key] = propsData[key];
        } else {
            attrs[key] = propsData[key];
        }
    }
    return [props, attrs];
}

export function hasPropsChanged(prevProps, nextProps) {
    if (!prevProps) prevProps = {};
    if (!nextProps) nextProps = {};
    const nextKeys = Object.keys(nextProps);
    if (nextKeys.length !== Object.keys(prevProps).length) {
        return true;
    }
    for (let i = 0; i < nextKeys.length; i++) {
        const key = nextKeys[i];
        if (nextProps[key] !== prevProps[key]) return true;
    }
    return false;
}

export function lis(arr) {
    // 处理边界情况
    if (arr.length === 0) return [];

    // 用于存储以arr[i]结尾的最长递增子序列的长度
    const p = Array(arr.length).fill(0);
    // 用于回溯，p[i]的值表示在递增子序列中arr[i]前面的那个元素的索引
    const result = Array(arr.length).fill(0);

    let len = 0; // 当前找到的最长递增子序列的长度

    for (let i = 0; i < arr.length; i++) {
        // 当前要处理的元素
        const arrI = arr[i];

        // 跳过值为-1的元素，这些通常表示无效或需要特殊处理的位置
        if (arrI === -1) {
            continue;
        }

        // 二分查找，找到第一个大于arrI的位置
        let left = 0;
        let right = len;
        while (left < right) {
            const mid = Math.floor((left + right) / 2);
            if (arr[result[mid]] < arrI) {
                left = mid + 1;
            } else {
                right = mid;
            }
        }

        // 计算新的位置
        const pos = left;

        // 保存前驱节点的索引
        if (pos > 0) {
            p[i] = result[pos - 1];
        }

        // 更新result数组
        result[pos] = i;

        // 更新最长递增子序列的长度
        if (pos >= len) {
            len = pos + 1;
        }
    }

    // 回溯构建最终结果
    const finalResult = Array(len);
    let curr = result[len - 1];
    for (let i = len - 1; i >= 0; i--) {
        finalResult[i] = curr;
        curr = p[curr];
    }

    return finalResult;
}