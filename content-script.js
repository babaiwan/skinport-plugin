console.log('content-script js loaded');

let observer;
let _csrf = null;
let buyOrder = null;
let paintWearOrder = null;
let paintIndexOrder = null;
let paintFinishOrder = null;
let stickerPriceData = null;
let charmPriceData = null;
let autoBuy = false;
let buydelayTime = 0;
let profitRateData = 1;
let profitData = 0;
let minAddCartPriceData = 0;
const cartApi = 'https://skinport.com/api/cart';
var passedCloudflare = false;
var ignoreChallenge = false;
var repeatCheck = false;
var alipaySpan = null;
var paymentButton;
var cfturnstile;
var iframe;
var cardPayButton;
var paymentMethod = 0;  // 0 支付宝  1 Visa
var clickCheckBox = false;   // 勾选checkBox
var addCloseCheckOutObserver = false;
var canSubmitVisa = false;
var visaInput = "000";
var purchaseStickerGun = false;
var purchaseCharm = false;
var purchaseFloat = false;
var stickerGunRate = 0.01;
var charmRate = 0.5;

// 是否正在下单（初始为false）
var isInCheckout = false;
var stopWhileBuy = false;

// ====================== 新增：页面状态管理 ======================

const TARGET_MARKET_URL = 'https://skinport.com/zh/market?sort=date&order=desc';
var isMarketPage = false;           // 是否在市场页面
var isLiveEnabled = false;          // 实时按钮是否开启
var isCheckingLiveStatus = false;   // 是否正在检查实时状态
var paymentStartTime = null;        // 支付开始时间
var MAX_PAYMENT_TIME = 30000;       // 最大支付等待时间 30 秒
var isInPaymentPage = false;        // 是否在支付页面
var domObserver = null;             // DOM 监听器

const CART_PAGE_URL = 'https://skinport.com/zh/market?sort=date&order=desc';
let isCartPage = false;           // 是否在购物车页面
let cartPageStartTime = null;     // 进入购物车页面的时间
let cartPageTimer = null;         // 购物车页面计时器

// ====================== 工具函数 ======================

function getStorageData(keys) {
    return new Promise((resolve, reject) => {
        chrome.storage.local.get(keys, (result) => {
            if (chrome.runtime.lastError) {
                reject(chrome.runtime.lastError);
            } else {
                resolve(result[keys]);
            }
        });
    });
}

function getFormattedCurrentTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function formatterGameId(gameId) {
    switch (gameId) {
        case 252490: return 'Rust ';
        case 570: return 'Dota2 ';
        case 730: return 'Csgo2 ';
        default: return '未知 ';
    }
}

// ====================== 页面状态检测 ======================

function checkPageStatus() {
    const currentUrl = window.location.href;

    // 1. 检查是否在支付页面（支付宝）- 保持原有逻辑
    if (currentUrl.indexOf('excashier.alipay.com/standard/auth.htm') !== -1) {
        if (!isInPaymentPage) {
            console.log('💳 进入支付页面，开始计时 30 秒');
            isInPaymentPage = true;
            paymentStartTime = Date.now();

            const urlParams = new URLSearchParams(window.location.search);
            const authOrderId = urlParams.get('auth_order_id');
            if (authOrderId) {
                sendAlertEmail(authOrderId);
            }

            setTimeout(() => {
                console.log('⏰ 支付等待超时，跳转回市场页面');
                window.location.href = TARGET_MARKET_URL;
            }, MAX_PAYMENT_TIME);
        }
        return;
    }

    // 重置支付状态
    if (isInPaymentPage) {
        console.log('🔄 离开支付页面，重置状态');
        isInPaymentPage = false;
        paymentStartTime = null;
    }

    // 2. 检查是否在购物车页面
    const isCart = currentUrl === CART_PAGE_URL ||
        currentUrl.startsWith(CART_PAGE_URL) ||
        currentUrl.includes('skinport.com/zh/cart');

    if (isCart !== isCartPage) {
        isCartPage = isCart;
        if (isCartPage) {
            console.log('🛒 进入购物车页面，开始计时 30 秒');
            cartPageStartTime = Date.now();

            // 显示提示
            showAutoDisappearPopup('⏰ 购物车页面停留超过30秒将自动跳转', 5000);

            // 清除旧计时器
            if (cartPageTimer) {
                clearTimeout(cartPageTimer);
                cartPageTimer = null;
            }

            // 30秒后跳转回市场
            cartPageTimer = setTimeout(() => {
                // 检查是否还在购物车页面
                if (window.location.href.includes('skinport.com/zh/cart')) {
                    console.log('⏰ 购物车页面停留超时，跳转回市场页面');
                    showAutoDisappearPopup('⏰ 已自动跳转回市场页面', 3000);
                    window.location.href = TARGET_MARKET_URL;
                }
                cartPageTimer = null;
            }, MAX_PAYMENT_TIME);
        } else {
            console.log('🔄 离开购物车页面，重置计时');
            cartPageStartTime = null;
            if (cartPageTimer) {
                clearTimeout(cartPageTimer);
                cartPageTimer = null;
            }
        }
    }

    // 如果已经在购物车页面，检查是否超时
    if (isCartPage && cartPageStartTime) {
        const elapsed = Date.now() - cartPageStartTime;
        if (elapsed > MAX_PAYMENT_TIME) {
            console.log('⏰ 购物车页面停留超时，强制跳转');
            window.location.href = TARGET_MARKET_URL;
        }
    }

    // 3. 检查是否在目标市场页面
    const isTargetMarket = currentUrl === TARGET_MARKET_URL ||
        currentUrl === 'https://skinport.com/zh/market?sort=date&order=desc' ||
        (currentUrl.includes('skinport.com/zh/market') &&
            currentUrl.includes('sort=date') &&
            currentUrl.includes('order=desc'));

    if (isTargetMarket !== isMarketPage) {
        isMarketPage = isTargetMarket;
        console.log(`📄 页面状态: ${isMarketPage ? '✅ 目标市场页面' : '❌ 非目标市场页面'}`);
        console.log(`   URL: ${currentUrl}`);

        if (isMarketPage) {
            console.log('🔍 进入目标市场页面，检查实时按钮...');
            setTimeout(checkLiveButtonStatus, 1000);
            startPeriodicCheck();
        } else {
            console.log('🛑 离开目标市场页面，停止监听');
            stopDOMObserver();
            stopPeriodicCheck();
        }
    }

    // 如果在目标市场页面，定期检查实时按钮状态
    if (isMarketPage) {
        checkLiveButtonStatus();
    }
}


// ====================== 定时检查控制 ======================

var periodicCheckInterval = null;

function startPeriodicCheck() {
    if (periodicCheckInterval) {
        clearInterval(periodicCheckInterval);
    }
    console.log('🔄 启动定期检查（每 3 秒）');
    periodicCheckInterval = setInterval(() => {
        // 检查是否还在目标市场页面
        if (window.location.href !== TARGET_MARKET_URL) {
            console.log('📍 URL 已变化，重新检查页面状态');
            checkPageStatus();
            return;
        }
        // 检查实时按钮状态
        checkLiveButtonStatus();
    }, 3000);
}

function stopPeriodicCheck() {
    if (periodicCheckInterval) {
        clearInterval(periodicCheckInterval);
        periodicCheckInterval = null;
        console.log('🛑 停止定期检查');
    }
}

// ====================== 实时按钮状态检测 ======================

function checkLiveButtonStatus() {
    if (isCheckingLiveStatus) return;
    isCheckingLiveStatus = true;

    try {
        // 查找实时按钮
        const liveBtn = document.querySelector('button.LiveBtn');

        if (liveBtn) {
            // 检查按钮是否激活（多种可能的激活状态）
            const isActive = liveBtn.classList.contains('LiveBtn--isActive') ||
                liveBtn.getAttribute('data-active') === 'true' ||
                liveBtn.classList.contains('isActive') ||
                liveBtn.classList.contains('active') ||
                liveBtn.getAttribute('aria-pressed') === 'true';

            // 检查按钮文本
            const btnText = liveBtn.textContent?.trim() || '';
            const isLiveText = btnText.includes('实时') || btnText.toLowerCase().includes('live');

            // 综合判断
            const wasLiveEnabled = isLiveEnabled;
            isLiveEnabled = isActive && isLiveText;

            if (wasLiveEnabled !== isLiveEnabled) {
                console.log(`🔴 实时按钮状态变化: ${wasLiveEnabled ? '✅ 已开启' : '❌ 已关闭'} → ${isLiveEnabled ? '✅ 已开启' : '❌ 已关闭'}`);
                console.log(`   LiveBtn 类: ${liveBtn.className}`);
                console.log(`   按钮文本: "${btnText}"`);

                if (isLiveEnabled) {
                    // 实时已开启，启动 DOM 监听
                    console.log('🟢 实时已开启，启动 DOM 监听');
                    startDOMObserver();
                } else {
                    // 实时已关闭，停止 DOM 监听
                    console.log('🔴 实时已关闭，停止 DOM 监听');
                    stopDOMObserver();
                }
            }
        } else {
            // 没找到实时按钮
            if (isLiveEnabled) {
                console.log('⚠️ 实时按钮不存在，重置状态');
                isLiveEnabled = false;
                stopDOMObserver();
            }
        }
    } catch (e) {
        console.log('检查实时按钮状态失败:', e);
    }

    isCheckingLiveStatus = false;
}

// ====================== DOM 监听控制 ======================

function startDOMObserver() {
    if (domObserver) {
        console.log('DOM 监听已存在，跳过');
        return;
    }

    console.log('🟢 启动 DOM 监听（实时已开启）');

    let previousItems = [];
    let previousSaleIds = new Set();

    // 立即提取一次
    setTimeout(() => {
        const items = extractItemsFromDOM();
        if (items.length > 0) {
            previousItems = items;
            previousSaleIds = new Set(items.map(i => i.saleId));
            console.log(`📊 初始 DOM 提取: ${items.length} 件商品`);
        }
    }, 500);

    domObserver = new MutationObserver(() => {
        // 如果不在目标市场页面或实时未开启，不处理
        if (!isMarketPage || !isLiveEnabled) {
            return;
        }

        const items = extractItemsFromDOM();
        if (items.length === 0) return;

        const currentSaleIds = new Set(items.map(i => i.saleId));

        // 检查是否有新的 saleId
        const newItems = [];
        currentSaleIds.forEach(id => {
            if (!previousSaleIds.has(id)) {
                const newItem = items.find(i => i.saleId === id);
                if (newItem) {
                    newItems.push(newItem);
                }
            }
        });

        if (newItems.length > 0) {
            const timestamp = new Date().toLocaleTimeString();
            console.log(`🔄 [${timestamp}] DOM 新增 ${newItems.length} 件商品:`);
            newItems.forEach(item => {
                console.log(`  - ${item.title} | ${item.name}`);
                console.log(`    saleId: ${item.saleId}, 价格: ${item.price}`);
            });

            // 发送给 background 用于匹配
            chrome.runtime.sendMessage({
                action: 'domUpdate',
                newItems: newItems,
                allItems: items
            });
        }

        // 更新缓存
        if (items.length !== previousItems.length || newItems.length > 0) {
            previousItems = items;
            previousSaleIds = currentSaleIds;
        }
    });

    domObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: false
    });

    showAutoDisappearPopup('✅ 实时监测已启动', 3000);
}

function stopDOMObserver() {
    if (domObserver) {
        domObserver.disconnect();
        domObserver = null;
        console.log('🔴 停止 DOM 监听');
    }
}

// ====================== DOM 提取函数 ======================

function extractItemsFromDOM() {
    const items = [];

    document.querySelectorAll('.CatalogPage-item, .ItemPreview-wrapper, .ItemPreview').forEach(el => {
        const link = el.closest('a[href*="/item/"]') || el.querySelector('a[href*="/item/"]');
        if (!link) return;

        const href = link.getAttribute('href');
        const match = href.match(/\/item\/[^\/]+\/(\d+)/);
        if (!match) return;

        const saleId = parseInt(match[1]);

        // 提取商品名称
        const nameEl = el.querySelector('.ItemPreview-itemName');
        const titleEl = el.querySelector('.ItemPreview-itemTitle');
        const marketName = nameEl ? `${titleEl?.textContent?.trim() || ''} | ${nameEl.textContent.trim()}` : '';

        // 提取价格
        const priceEl = el.querySelector('.ItemPreview-priceValue .Tooltip-link');
        const price = priceEl ? parseFloat(priceEl.textContent.replace(/[¥,]/g, '')) : null;

        // 提取磨损
        const wearEl = el.querySelector('.WearBar-value');
        const wear = wearEl ? parseFloat(wearEl.textContent) : null;

        // 提取 URL 名称
        const urlMatch = href.match(/\/item\/([^\/]+)\/\d+/);
        const urlName = urlMatch ? urlMatch[1] : '';

        // 提取贴纸数量
        const stickers = el.querySelectorAll('.ItemPreview-stickers .Tooltip-link img');
        const stickerCount = stickers.length;

        // 尝试获取 productId
        let productId = null;
        const productIdEl = el.closest('[data-product-id]') || el.querySelector('[data-product-id]');
        if (productIdEl) {
            productId = parseInt(productIdEl.dataset.productId) || null;
        }

        items.push({
            saleId: saleId,
            productId: productId,
            marketName: marketName,
            title: titleEl ? titleEl.textContent.trim() : '',
            name: nameEl ? nameEl.textContent.trim() : '',
            price: price,
            wear: wear,
            urlName: urlName,
            href: href,
            stickerCount: stickerCount,
            element: el
        });
    });

    return items;
}

// ====================== 匹配 WebSocket 与 DOM ======================

function matchWebSocketWithDOM(websocketSales) {
    console.log('🔍 匹配 WebSocket 数据与 DOM...');

    const domItems = extractItemsFromDOM();
    console.log(`  DOM 商品数: ${domItems.length}`);
    console.log(`  WebSocket 商品数: ${websocketSales.length}`);

    if (domItems.length === 0) {
        console.log('⚠️ DOM 中没有商品数据，可能页面还没加载完成');
        return { matched: [], unmatched: websocketSales };
    }

    const matchedResults = [];
    const unmatched = [];

    websocketSales.forEach((wsSale, wsIndex) => {
        console.log(`\n📦 匹配 ${wsIndex + 1}: ${wsSale.marketName}`);
        console.log(`  productId: ${wsSale.productId}, url: ${wsSale.url}`);

        let matched = null;
        let matchMethod = '';

        // 1. 使用 productId 匹配
        if (wsSale.productId) {
            matched = domItems.find(domItem => domItem.productId === wsSale.productId);
            if (matched) matchMethod = 'productId';
        }

        // 2. 使用 URL 名称匹配
        if (!matched && wsSale.url) {
            const wsUrlName = wsSale.url.toLowerCase();
            matched = domItems.find(domItem => {
                const domUrlName = domItem.urlName?.toLowerCase() || '';
                return domUrlName === wsUrlName ||
                    domUrlName.includes(wsUrlName) ||
                    wsUrlName.includes(domUrlName);
            });
            if (matched) matchMethod = 'urlName';
        }

        // 3. 使用商品名称匹配
        if (!matched && wsSale.marketName) {
            const wsName = wsSale.marketName.toLowerCase();
            matched = domItems.find(domItem => {
                const domName = domItem.marketName?.toLowerCase() || '';
                return domName.includes(wsName) || wsName.includes(domName);
            });
            if (matched) matchMethod = 'marketName';
        }

        // 4. 使用贴纸数量匹配
        if (!matched && wsSale.stickers) {
            const wsStickerCount = wsSale.stickers.length || 0;
            matched = domItems.find(domItem => {
                return domItem.stickerCount === wsStickerCount &&
                    domItem.marketName?.toLowerCase().includes(wsSale.marketName?.toLowerCase() || '');
            });
            if (matched) matchMethod = 'stickerCount';
        }

        if (matched) {
            console.log(`✅ [${matchMethod}] 匹配成功!`);
            console.log(`   WebSocket saleId: ${wsSale.saleId} → DOM saleId: ${matched.saleId}`);
            console.log(`   WebSocket price: ${wsSale.salePrice / 100} → DOM price: ${matched.price}`);

            matchedResults.push({
                ...wsSale,
                saleId: matched.saleId,
                domPrice: matched.price,
                domWear: matched.wear,
                domHref: matched.href,
                matchMethod: matchMethod
            });
        } else {
            console.log(`❌ 未匹配: ${wsSale.marketName}`);
            unmatched.push(wsSale);
        }
    });

    console.log(`\n📊 匹配结果: ${matchedResults.length}/${websocketSales.length} 匹配成功`);
    if (unmatched.length > 0) {
        console.log('❌ 未匹配的商品:', unmatched.map(s => s.marketName));
    }

    return {
        matched: matchedResults,
        unmatched: unmatched
    };
}

// ====================== 处理匹配成功的商品 ======================

function handleMatchedSales(sales) {
    console.log(`\n🛒 处理 ${sales.length} 件匹配成功的商品`);

    if (sales.length === 0) {
        console.log('⚠️ 没有匹配成功的商品');
        return;
    }

    let cartPrice = 0;
    const addPromises = [];

    sales.forEach((sale, index) => {
        console.log(`\n${index + 1}. ${sale.marketName}`);
        console.log(`   saleId: ${sale.saleId} (${sale.matchMethod || 'unknown'})`);
        console.log(`   价格: ${sale.salePrice / 100}`);

        if (!sale.saleId || sale.saleId === 0) {
            console.log(`   ⚠️ 无效的 saleId，跳过`);
            return;
        }

        let leastBuyerPrice = null;
        if (buyOrder != null) {
            leastBuyerPrice = buyOrder[sale.marketHashName];
        }

        let message = `[${getFormattedCurrentTime()} ${formatterGameId(sale.appid)}]: ${sale.marketName}`;
        message += `, 磨损: ${sale.wear == null ? '无' : sale.wear.toFixed(5)}`;
        message += `, 上架价格: ${(sale.salePrice / 100).toFixed(2)} ${sale.currency}`;
        message += `, 求购底价: ${leastBuyerPrice || '无'} CNY`;

        let formattedPrice = sale.salePrice / 100;

        // 底价捡漏
        if (leastBuyerPrice != null && leastBuyerPrice > 0) {
            let profit = leastBuyerPrice - formattedPrice;
            if (formattedPrice / leastBuyerPrice <= profitRateData && formattedPrice >= minAddCartPriceData) {
                if (profitData > 0 && profit < profitData) {
                    return;
                }
                Logger.addLog("[底价捡漏] " + message);
                cartPrice += sale.salePrice;
                addPromises.push(addItemToCart(sale));
                return;
            }
        }

        // 磨损捡漏
        if (purchaseFloat && paintWearOrder != null && paintWearOrder[sale.marketHashName]) {
            const paintWearRules = paintWearOrder[sale.marketHashName] || [];
            let matched = false;
            for (const rule of paintWearRules) {
                if (sale.wear > rule.minPaintWear && sale.wear < rule.maxPaintWear) {
                    Logger.addLog("[磨损捡漏] " + message + ' 设置的价格: ' + rule.price.toFixed(2));
                    if (formattedPrice <= rule.price) {
                        cartPrice += sale.salePrice;
                        addPromises.push(addItemToCart(sale));
                        matched = true;
                        break;
                    }
                }
            }
            if (matched) return;
        }

        // 模板/图案捡漏
        let pattern = sale.pattern;
        if (paintIndexOrder != null && pattern && paintIndexOrder[sale.marketHashName]) {
            let paintInfosArr = paintIndexOrder[sale.marketHashName];
            for (let paintInfos of paintInfosArr) {
                let paintIndexArr = paintInfos.paintIndexArr || [];
                let alertPrice = paintInfos.price.toFixed(2);
                if (paintIndexArr.indexOf(pattern) !== -1) {
                    Logger.addLog("[模版捡漏] " + message + ' 设置的价格: ' + alertPrice);
                    if (formattedPrice <= alertPrice) {
                        cartPrice += sale.salePrice;
                        addPromises.push(addItemToCart(sale));
                    }
                    continue;
                }
            }
        }

        // 宝石涂装捡漏
        let finish = sale.finish;
        if (paintFinishOrder != null && paintFinishOrder[sale.marketHashName]) {
            let paintInfosArr = paintFinishOrder[sale.marketHashName];
            for (let paintInfos of paintInfosArr) {
                let paintFinishArr = paintInfos.paintFinishArr || [];
                let alertPrice = paintInfos.price.toFixed(2);
                if (paintFinishArr.indexOf(finish) != -1) {
                    Logger.addLog("[宝石涂装] " + message + ' 图案: ' + finish + ' 设置的价格: ' + alertPrice);
                    if (formattedPrice <= alertPrice) {
                        cartPrice += sale.salePrice;
                        addPromises.push(addItemToCart(sale));
                    }
                    continue;
                }
            }
        }

        // 贴纸枪捡漏
        if (purchaseStickerGun && sale.stickers && sale.stickers.length > 0 && stickerGunRate != 0 && sale.marketHashName.indexOf('Souvenir') == -1) {
            let stickerPrice = 0;
            let stickerMsg = "[贴纸:";
            for (let sticker of sale.stickers) {
                stickerMsg += "Sticker | " + sticker.name + ", ";
                stickerPrice += stickerPriceData[`Sticker | ${sticker.name}`] || 0;
            }
            stickerMsg += " 贴纸总价:" + stickerPrice.toFixed(2);

            if (stickerPrice > 0) {
                let curStickerGunRate = Number(((sale.salePrice / 100 - (leastBuyerPrice || 0)) / stickerPrice).toFixed(2));
                stickerMsg += ", 贴纸溢价率:" + Math.floor(curStickerGunRate * 100) + "%";
                console.log(stickerMsg);
                if (curStickerGunRate <= stickerGunRate) {
                    cartPrice += sale.salePrice;
                    Logger.addLog("[贴纸枪捡漏] " + stickerMsg);
                    addPromises.push(addItemToCart(sale));
                    return;
                }
            }
        }

        // 挂件捡漏
        if (purchaseCharm && sale.charms && sale.charms.length > 0) {
            let charmPrice = 0;
            let charmMsg = "[挂件:";
            for (let charm of sale.charms) {
                charmMsg += charm.name_localized + ":" + charm.pattern + ", ";
                charmPrice += charmPriceData[`Charm | ${charm.name}`] || 0;
            }
            charmMsg += " 挂件总价:" + charmPrice.toFixed(2);
            if (charmPrice > 0) {
                let curCharmRate = Number(((sale.salePrice / 100 - (leastBuyerPrice || 0)) / charmPrice).toFixed(2));
                charmMsg += ", 挂件溢价率:" + Math.floor(curCharmRate * 100) + "%";
                console.log(charmMsg);
                if (sale.salePrice / 100 <= (leastBuyerPrice || 0) + charmPrice && curCharmRate <= charmRate) {
                    cartPrice += sale.salePrice;
                    Logger.addLog("[挂件捡漏] " + charmMsg);
                    addPromises.push(addItemToCart(sale));
                    return;
                }
            }
        }
    });

    // 执行添加购物车
    if (addPromises.length > 0) {
        console.log(`\n🛒 添加 ${addPromises.length} 件商品到购物车`);
        showAutoDisappearPopup(`发现 ${addPromises.length} 件可捡漏商品，正在添加...`, 5000);

        Promise.allSettled(addPromises).then(results => {
            const successfulResponses = results.filter(result => result.status === 'fulfilled');
            if (successfulResponses.length > 0) {
                showAutoDisappearPopup(successfulResponses.length + '件成功添加至购物车!', 10 * 1000);
                if (cartPrice >= 100 * 100) {
                    console.log('💰 购物车金额超过 100 元，跳转到购物车页面');
                    window.location.href = "https://skinport.com/zh/cart";
                }
            } else {
                showAutoDisappearPopup('添加购物车失败，请检查网络', 3000);
            }
        });
    }
}

// ====================== 添加购物车 ======================

function addItemToCart(sale) {
    if (isInCheckout && stopWhileBuy) {
        Logger.addLog(`正在下单中，暂不支持添加商品：${sale.marketName}`);
        return Promise.reject(new Error("正在下单中，暂不支持添加商品"));
    }

    console.log(`🛒 添加商品到购物车: ${sale.marketName}, saleId: ${sale.saleId}, price: ${sale.salePrice}`);

    const params = new URLSearchParams();
    params.append("sales[0][id]", sale.saleId);
    params.append("sales[0][price]", sale.salePrice);
    params.append("_csrf", _csrf);

    return fetch("https://skinport.com/api/cart/add", {
        headers: {
            "Content-type": "application/x-www-form-urlencoded",
            "Sec-Ch-Ua-Mobile": "?0",
            "Sec-Ch-Ua-Platform": "\"Windows\"",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Site": "same-origin",
            "Sec-Fetch-Mode": "cors"
        },
        method: "POST",
        body: params
    }).then(response => {
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
    }).then(data => {
        console.log(`✅ 添加成功: ${sale.marketName}`, data);
        return data;
    }).catch(error => {
        console.error(`❌ 添加失败: ${sale.marketName}`, error);
        throw error;
    });
}

// ====================== 消息监听 ======================

chrome.runtime.onMessage.addListener(async function (message, sender, sendResponse) {
    console.log('received from background:', message.action);

    if (!message.action) return;

    switch (message.action) {
        case "listed": {
            if (window.location.host !== "skinport.com") {
                return;
            }

            // 检查是否在目标市场页面且实时已开启
            if (!isMarketPage) {
                console.log('⚠️ 不在目标市场页面，忽略');
                return;
            }

            if (!isLiveEnabled) {
                console.log('⚠️ 实时按钮未开启，忽略');
                // 提示用户开启实时
                showAutoDisappearPopup('⚠️ 请点击"实时"按钮开启实时监测', 5000);
                return;
            }

            const websocketSales = message.arr;
            console.log(`\n📨 收到 WebSocket 消息: ${websocketSales.length} 件商品`);

            // 等待 DOM 渲染完成
            console.log('⏳ 等待 DOM 渲染...');
            await new Promise(resolve => setTimeout(resolve, 1500));

            // 匹配 DOM 数据
            const result = matchWebSocketWithDOM(websocketSales);

            // 处理匹配成功的商品
            handleMatchedSales(result.matched);

            // 如果有未匹配的商品，延迟重试
            if (result.unmatched.length > 0) {
                console.log('⏳ 延迟重试匹配未匹配的商品...');
                setTimeout(() => {
                    const retryResult = matchWebSocketWithDOM(result.unmatched);
                    handleMatchedSales(retryResult.matched);
                }, 3000);
            }
            break;
        }

        case "refreshOnTime":
            console.log('定期检查: 检查页面状态');
            checkPageStatus();
            break;

        case "updateProfitRate":
            profitRateData = Number(message.value) || 1;
            break;

        case "updateProfit":
            profitData = Number(message.value) || 0;
            break;

        case "updateMinAddCartPrice":
            minAddCartPriceData = Number(message.value) || 0;
            break;

        case "sendAlertEmail":
            sendAlertEmail(message.data);
            break;

        case "updateBuyConfig":
            updateBuyConfig();
            break;

        default:
            break;
    }
});

// ====================== 其他函数 ======================

function updateBuyConfig() {
    Promise.all([
        getStorageData('ignoreChallenge'),
        getStorageData('enableFeature'),
        getStorageData('delayTime'),
        getStorageData('paymentMethod'),
        getStorageData('visaInput'),
        getStorageData('repeatCheck'),
        getStorageData('stopWhileBuy'),
        getStorageData('purchaseStickerGun'),
        getStorageData('stickerGunRate'),
        getStorageData('purchaseCharm'),
        getStorageData('purchaseFloat'),
        getStorageData('charmRate')
    ]).then(([
                 ignoreChallenge, enableFeature, delayTime, payMethod,
                 storedVisaInput, repeatCheckInput, stopWhileBuyInput,
                 purchaseStickerGunInput, purchaseCharmInput, purchaseFloatInput, charmRateInput
             ]) => {
        autoBuy = ignoreChallenge || enableFeature;
        buydelayTime = delayTime * 1000 || 0;
        paymentMethod = payMethod || 0;
        visaInput = storedVisaInput || '000';
        repeatCheck = repeatCheckInput || false;
        purchaseStickerGun = purchaseStickerGunInput || false;
        purchaseCharm = purchaseCharmInput || false;
        purchaseFloat = purchaseFloatInput || false;
        charmRate = charmRateInput || 0.5;
        stopWhileBuy = stopWhileBuyInput || false;
    });
}

function reloadCsrfAndCurrency() {
    fetch("https://skinport.com/api/data?v=657cfe2c677caa1e8c6f&t=" + Math.floor(new Date().getTime() / 1000), {
        method: "GET"
    }).then(response => {
        if (response.ok) {
            return response.json();
        }
        throw new Error("Network response was not ok");
    }).then(data => {
        console.log('refresh csrf:' + data.csrf);
        _csrf = data.csrf;
        chrome.storage.local.set({ currency: data.currency });
        chrome.runtime.sendMessage({ type: "checkActiveTabAndSocket", data: data.currency });
    }).catch(error => {
        console.log('Error:' + error);
    });
}

function sendAlertEmail(authOrderId) {
    chrome.storage.local.get('email', (data) => {
        if (data.email) {
            fetch('https://www.hangknife.com/api/base/sendPaymentEmail', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    receiverEmail: data.email,
                    authOrderId: authOrderId
                })
            }).then(response => response.json())
                .then(data => console.log(data))
                .catch(error => console.error('Error:', error));
        }
    });
}

// ====================== 弹窗 ======================

function showAutoDisappearPopup(message, duration = 3000) {
    // 移除旧弹窗
    const oldPopup = document.querySelector('.auto-disappear-popup');
    if (oldPopup) {
        oldPopup.remove();
    }

    const popup = document.createElement('div');
    popup.className = 'auto-disappear-popup';
    popup.style.position = 'fixed';
    popup.style.top = '20px';
    popup.style.left = '50%';
    popup.style.transform = 'translateX(-50%)';
    popup.style.padding = '10px 20px';
    popup.style.backgroundColor = '#333';
    popup.style.color = '#fff';
    popup.style.borderRadius = '5px';
    popup.style.fontSize = '16px';
    popup.style.zIndex = '9999';
    popup.style.maxWidth = '90%';
    popup.style.boxShadow = '0 4px 6px rgba(0,0,0,0.3)';
    popup.innerText = message;
    document.body.appendChild(popup);

    setTimeout(() => {
        popup.style.transition = 'opacity 0.5s ease-out';
        popup.style.opacity = '0';
        setTimeout(() => {
            if (popup.parentNode) {
                popup.remove();
            }
        }, 500);
    }, duration);
}

// ====================== 自动通过验证码 ======================

function autoPassCloudflare() {
    try {
        const root = document.getElementById('root') || document.body;
        const cfTurnstile = root.querySelector('#cf-turnstile');
        if (!cfTurnstile || passedCloudflare) {
            return;
        }

        console.log('✅ [精准监听] 发现 #cf-turnstile，等待内部 iframe 渲染...');

        const turnstileObserver = new MutationObserver((mutations) => {
            for (const mut of mutations) {
                const iframe = cfTurnstile.querySelector('iframe[src*="challenges.cloudflare.com"]');
                if (iframe) {
                    turnstileObserver.disconnect();
                    console.log('✅ [精准监听] 验证码 iframe 已加载，准备点击...');

                    iframe.onload = () => {
                        setTimeout(() => {
                            try {
                                iframe.focus();
                                iframe.click();
                                console.log('✅ 已点击 Cloudflare Turnstile 验证码');
                                passedCloudflare = true;
                                window.postMessage({ type: "deviceFingerprint" }, "*");
                                checkCanSubmit();
                            } catch (e) {
                                console.log('点击 iframe 失败，尝试兜底通过:', e.message);
                                passedCloudflare = true;
                                window.postMessage({ type: "deviceFingerprint" }, "*");
                                checkCanSubmit();
                            }
                        }, 500);
                    };
                    return;
                }
            }
        });

        turnstileObserver.observe(cfTurnstile, {
            childList: true,
            subtree: true
        });
    } catch (e) {
        console.log('精准自动点击验证码失败:', e.message);
    }
}

// ====================== 支付相关 ======================

function addPaymentObserver() {
    console.log('添加支付监听函数');
    window.addEventListener('message', function (event) {
        let data;
        if (typeof event.data === 'string') {
            try {
                data = JSON.parse(event.data);
            } catch (e) {
                data = event.data;
            }
        } else {
            data = event.data;
        }

        if (data.type === "deviceFingerprint") {
            console.log('passedCloudflare');
            passedCloudflare = true;
        }
        checkCanSubmit();
    }, false);

    try {
        Promise.all([
            getStorageData('enableFeature'),
            getStorageData('ignoreChallenge'),
            getStorageData('repeatCheck'),
            getStorageData('delayTime'),
            getStorageData('paymentMethod'),
            getStorageData('visaInput')
        ]).then(([enableFeature, ignoreC, repeat, delayTime, method, storedVisaInput]) => {
            autoBuy = ignoreC || enableFeature;
            ignoreChallenge = ignoreC;
            repeatCheck = repeat;
            buydelayTime = delayTime * 1000 || 0;
            paymentMethod = method || 0;
            visaInput = storedVisaInput || '000';

            if (!autoBuy) return;

            observer = new MutationObserver(function (mutationsList) {
                for (var mutation of mutationsList) {
                    if (mutation.type === 'childList') {
                        var checkbox = $('input:checkbox');
                        if (checkbox.length > 0) {
                            let amountString = $('.SummaryItem--large .SummaryItem-value').text();
                            const match = amountString.match(/[\d.,]+/);
                            var amount = match ? parseFloat(match[0].replace(/,/g, '')) : 0;
                            if (amount >= 100 && !clickCheckBox) {
                                isInCheckout = true;
                                if (!checkbox[0].checked) {
                                    checkbox.trigger("click");
                                    console.log('点击checkBox');
                                }
                                $('button:submit').trigger("click");
                                clickCheckBox = true;
                            }
                        }

                        if (mutation.addedNodes.length > 0) {
                            mutation.addedNodes.forEach(function (node) {
                                let node_alipaySpan = $(node).find('span.adyen-checkout__payment-method__name:contains("AliPay")');
                                let node_paymentButton = $(node).find('span.adyen-checkout__button__text:contains("继续至 AliPay")');
                                let node_cfturnstile = $(node).find('#cf-turnstile');
                                let node_iframe = $(node).find("span[data-cse='encryptedSecurityCode'] iframe.js-iframe");
                                let node_cardPayButton = $(node).find('span.adyen-checkout__button__text').filter(function () {
                                    return $(this).text().includes('支付') || $(this).text().includes('确认预先授权');
                                });
                                let node_CommonLayout = document.querySelector('div.CommonLayout');

                                if (node_alipaySpan.length > 0) {
                                    alipaySpan = node_alipaySpan;
                                    isInCheckout = true;
                                    console.log('找到 alipaySpan 元素:', node_alipaySpan);
                                }
                                if (node_paymentButton.length > 0) {
                                    paymentButton = node_paymentButton;
                                    isInCheckout = true;
                                    console.log('找到 paymentButton 元素:', node_paymentButton);
                                }
                                if (node_cfturnstile.length > 0) {
                                    cfturnstile = node_cfturnstile;
                                    isInCheckout = true;
                                    console.log('找到 cfturnstile 元素:', node_cfturnstile);
                                    autoPassCloudflare();
                                }
                                if (node_cardPayButton.length > 0) {
                                    cardPayButton = node_cardPayButton.closest('button');
                                    isInCheckout = true;
                                    console.log('找到 cardPayButton 元素:', cardPayButton);
                                }
                                if (node_iframe.length > 0) {
                                    iframe = node_iframe[0];
                                    isInCheckout = true;
                                    console.log('找到 node_iframe 元素:', node_cfturnstile);
                                    iframe.addEventListener('load', fillCvvCode);
                                }
                                if (node_CommonLayout && !addCloseCheckOutObserver) {
                                    console.log('找到 checkOut 元素:', node_cfturnstile);
                                    addCloseCheckOutObserver = true;
                                    const closeCheckOutObserver = new MutationObserver(mutations => {
                                        mutations.forEach(mutation => {
                                            if (mutation.type === 'childList') {
                                                mutation.removedNodes.forEach(removedNode => {
                                                    if (removedNode.className === 'Checkout') {
                                                        console.log('移除checkOut，重置状态！');
                                                        cardPayButton = null;
                                                        passedCloudflare = false;
                                                        clickCheckBox = !repeatCheck;
                                                        cfturnstile = null;
                                                        canSubmitVisa = false;
                                                        isInCheckout = false;
                                                        if (iframe) {
                                                            iframe.removeEventListener('load', fillCvvCode);
                                                        }
                                                    }
                                                });
                                            }
                                        });
                                    });
                                    closeCheckOutObserver.observe(node_CommonLayout, {childList: true, subtree: true});
                                }
                                checkCanSubmit();
                            });
                        }
                    }
                }
            });
            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        });
    } catch (e) {
        console.log(e.message);
    }
}

function checkCanSubmit() {
    let timeoutTriggered = false;
    if (cfturnstile || passedCloudflare) {
        if (alipaySpan && paymentMethod === 0) {
            alipaySpan.trigger("click");
            if (ignoreChallenge || passedCloudflare) {
                if (ignoreChallenge) {
                    if (!timeoutTriggered) {
                        timeoutTriggered = true;
                        setTimeout(() => {
                            if (paymentButton) {
                                console.log(paymentButton);
                                console.log('点击Button提交');
                                paymentButton.trigger("click");
                                paymentButton = null;
                                timeoutTriggered = false;
                            }
                        }, buydelayTime);
                    }
                } else {
                    if (passedCloudflare && paymentButton) {
                        console.log(paymentButton);
                        console.log('点击Button提交');
                        paymentButton.trigger("click");
                        paymentButton = null;
                        isInCheckout = false;
                    }
                }
            }
        }

        if (cardPayButton && paymentMethod === 1) {
            if ((ignoreChallenge || passedCloudflare) && canSubmitVisa) {
                if (ignoreChallenge) {
                    if (!timeoutTriggered) {
                        timeoutTriggered = true;
                        setTimeout(() => {
                            console.log('提交信用卡支付');
                            cardPayButton.click();
                            timeoutTriggered = false;
                            canSubmitVisa = false;
                            isInCheckout = false;
                        }, buydelayTime);
                    }
                } else {
                    if (passedCloudflare) {
                        console.log('提交信用卡支付');
                        cardPayButton.click();
                        canSubmitVisa = false;
                        isInCheckout = false;
                    }
                }
            }
        }
    }
}

function fillCvvCode() {
    chrome.runtime.sendMessage({type: 'fillCvv', value: visaInput}).then(response => {
        console.log(response);
        canSubmitVisa = response.success;
        checkCanSubmit();
    });
}

function clickLiveButton() {
    console.log('🔄 尝试点击实时按钮...');
    setTimeout(() => {
        // 查找实时按钮
        const targetButton = document.querySelector('button.LiveBtn');
        if (targetButton) {
            // 检查是否已经激活
            const isActive = targetButton.classList.contains('LiveBtn--isActive') ||
                targetButton.classList.contains('isActive') ||
                targetButton.classList.contains('active');

            if (!isActive) {
                targetButton.click();
                console.log('✅ 已点击实时按钮');
                showAutoDisappearPopup('✅ 已自动开启实时监测', 3000);
            } else {
                console.log('✅ 实时按钮已开启');
                isLiveEnabled = true;
                startDOMObserver();
            }
        } else {
            console.log('❌ 未找到实时按钮，可能页面未完全加载');
        }
    }, 3000);
}

// ====================== 调试工具 ======================

window.__debugMatch = function() {
    console.log('🔍 调试匹配工具');
    console.log('📄 当前URL:', window.location.href);
    console.log('📄 目标URL:', TARGET_MARKET_URL);
    console.log('📄 是否目标市场:', isMarketPage);
    console.log('🔴 实时开启:', isLiveEnabled);
    console.log('');

    console.log('1. 提取 DOM 商品:');
    const domItems = extractItemsFromDOM();
    console.table(domItems.map(item => ({
        saleId: item.saleId,
        name: item.marketName,
        price: item.price,
        url: item.urlName
    })));
    console.log(`共 ${domItems.length} 件商品`);
    return domItems;
};

window.__getStatus = function() {
    return {
        isMarketPage: isMarketPage,
        isLiveEnabled: isLiveEnabled,
        isInPaymentPage: isInPaymentPage,
        paymentStartTime: paymentStartTime,
        isInCheckout: isInCheckout,
        currentUrl: window.location.href,
        targetUrl: TARGET_MARKET_URL
    };
};

window.__forceCheckLive = function() {
    console.log('🔍 强制检查实时按钮...');
    checkLiveButtonStatus();
    return { isLiveEnabled: isLiveEnabled };
};

// ====================== Logger ======================

const MAX_LOGS = 50000;

const Logger = {
    tobeLoggedData: [],
    writingQueue: [],
    isWriting: false,

    addLog(message) {
        console.log(message);
        this.tobeLoggedData.push(message);
        if (!this.isWriting) {
            this.flushLogs();
        }
    },

    async flushLogs() {
        if (this.isWriting) return;
        this.isWriting = true;

        try {
            this.writingQueue = this.tobeLoggedData;
            this.tobeLoggedData = [];

            if (this.writingQueue.length === 0) {
                this.isWriting = false;
                return;
            }

            const existingLogs = await this.getLogs();
            const newLogs = existingLogs.concat(this.writingQueue);
            const trimmedLogs = newLogs.slice(-MAX_LOGS);
            await chrome.storage.local.set({ logs: trimmedLogs });
            console.log("Logs saved:", trimmedLogs.length);
            this.writingQueue = [];
        } catch (error) {
            console.error("Error saving logs:", error);
        } finally {
            this.isWriting = false;
            if (this.tobeLoggedData.length > 0) {
                this.flushLogs();
            }
        }
    },

    async getLogs() {
        return new Promise((resolve, reject) => {
            chrome.storage.local.get({ logs: [] }, (data) => {
                if (chrome.runtime.lastError) {
                    return reject(chrome.runtime.lastError);
                }
                resolve(data.logs || []);
            });
        });
    },

    async clearLogs() {
        return new Promise((resolve, reject) => {
            chrome.storage.local.set({ logs: [] }, () => {
                if (chrome.runtime.lastError) {
                    return reject(chrome.runtime.lastError);
                }
                console.log("Logs cleared.");
                resolve();
            });
        });
    },

    getLogSize(logs) {
        return logs.reduce((size, log) => size + new TextEncoder().encode(log).length, 0);
    }
};

// ====================== 页面初始化 ======================

// ====================== 页面初始化修改 ======================

$(document).ready(function () {
    console.log('🚀 content-script 初始化');
    console.log('📍 当前URL:', window.location.href);
    console.log('🎯 目标市场URL:', TARGET_MARKET_URL);
    console.log('🛒 购物车URL:', CART_PAGE_URL);

    // 首先检查是否在购物车页面
    if (window.location.href.includes('skinport.com/zh/cart')) {
        console.log('🛒 检测到购物车页面，开始30秒计时');
        isCartPage = true;
        cartPageStartTime = Date.now();

        showAutoDisappearPopup('⏰ 购物车页面停留超过30秒将自动跳转', 5000);

        // 清除旧计时器
        if (cartPageTimer) {
            clearTimeout(cartPageTimer);
            cartPageTimer = null;
        }

        // 30秒后跳转回市场
        cartPageTimer = setTimeout(() => {
            if (window.location.href.includes('skinport.com/zh/cart')) {
                console.log('⏰ 购物车页面停留超时，跳转回市场页面');
                showAutoDisappearPopup('⏰ 已自动跳转回市场页面', 3000);
                window.location.href = TARGET_MARKET_URL;
            }
            cartPageTimer = null;
        }, MAX_PAYMENT_TIME);
    }

    // 检查是否在目标市场页面
    const isTargetMarket = window.location.href === TARGET_MARKET_URL ||
        (window.location.href.includes('skinport.com/zh/market') &&
            window.location.href.includes('sort=date') &&
            window.location.href.includes('order=desc'));

    if (isTargetMarket) {
        console.log('✅ 在目标市场页面');
        isMarketPage = true;
        startPeriodicCheck();
        setTimeout(clickLiveButton, 2000);
    } else {
        console.log('ℹ️ 不在目标市场页面');
    }

    if (window.location.host === "skinport.com") {
        updateBuyConfig();

        Promise.all([
            getStorageData('savedData'),
            getStorageData('paintWearSavedData'),
            getStorageData('paintIndexSavedData'),
            getStorageData('paintFinishSavedData'),
            getStorageData('profitRate'),
            getStorageData('minAddCartPrice'),
            getStorageData('profit'),
            getStorageData('stickerIndexData'),
            getStorageData('charmIndexData')
        ]).then(([
                     savedData, paintWearSavedData, paintIndexSavedData, paintFinishSavedData,
                     profitRate, minAddCartPrice, profit, stickerIndexData, charmIndexData
                 ]) => {
            buyOrder = savedData;
            paintWearOrder = paintWearSavedData;
            paintIndexOrder = paintIndexSavedData;
            paintFinishOrder = paintFinishSavedData;
            profitRateData = Number(profitRate) || 1;
            minAddCartPriceData = Number(minAddCartPrice) || 0;
            profitData = Number(profit) || 0;
            stickerPriceData = stickerIndexData || {};
            charmPriceData = charmIndexData || {};
        });

        reloadCsrfAndCurrency();
        addPaymentObserver();

        // 调用cart判断是否已登录
        fetch(cartApi).then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        }).then(json => {
            if (json.success === false) {
                showAutoDisappearPopup('Skinport插件加载失败:尚未登陆,请登陆后刷新页面!', 10 * 1000);
            }
        });
    } else if (window.location.href.indexOf('excashier.alipay.com/standard/auth.htm') !== -1) {
        const urlParams = new URLSearchParams(window.location.search);
        const authOrderId = urlParams.get('auth_order_id');
        sendAlertEmail(authOrderId);

        // 30 秒后跳转回市场
        setTimeout(() => {
            window.location.href = TARGET_MARKET_URL;
        }, MAX_PAYMENT_TIME);
    }
});

// ====================== 更新状态查询工具 ======================

window.__getStatus = function() {
    return {
        isMarketPage: isMarketPage,
        isLiveEnabled: isLiveEnabled,
        isCartPage: isCartPage,
        cartPageStartTime: cartPageStartTime,
        cartTimeRemaining: isCartPage && cartPageStartTime ?
            Math.max(0, (MAX_PAYMENT_TIME - (Date.now() - cartPageStartTime)) / 1000) : 0,
        isInPaymentPage: isInPaymentPage,
        paymentStartTime: paymentStartTime,
        isInCheckout: isInCheckout,
        currentUrl: window.location.href,
        targetUrl: TARGET_MARKET_URL
    };
};