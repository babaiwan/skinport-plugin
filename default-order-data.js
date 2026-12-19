// 默认求购数据：扩展安装/升级后合并到本地存储，已有数据不会被覆盖。
// 物品名必须是 Skinport 上的 MarketHashName，才能与上架商品匹配。
globalThis.DEFAULT_ORDER_DATA_VERSION = 1;

globalThis.DEFAULT_ORDER_DATA = {
    savedData: {
        'M4A4 | Falak (Factory New)': 2700
    },
    paintWearSavedData: {},
    paintIndexSavedData: {},
    paintFinishSavedData: {},
    stickerIndexData: {},
    charmIndexData: {},
    cnNameDic: {
        'M4A4 | Falak (Factory New)': 'M4A4 | 吞天巨蛇 (崭新出厂)'
    }
};

globalThis.ORDER_DATA_KEYS = [
    'savedData',
    'paintWearSavedData',
    'paintIndexSavedData',
    'paintFinishSavedData',
    'stickerIndexData',
    'charmIndexData',
    'cnNameDic'
];

globalThis.mergeDefaultOrderData = function (stored = {}) {
    const merged = {};
    globalThis.ORDER_DATA_KEYS.forEach((key) => {
        const defaults = globalThis.DEFAULT_ORDER_DATA[key] || {};
        const current = stored[key] &&
        typeof stored[key] === 'object' &&
        !Array.isArray(stored[key]) ? stored[key] : {};
        merged[key] = Object.assign({}, defaults, current);
    });
    return merged;
};
