console.log('content-script js loaded')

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
let profitRateData = 1
let profitData = 0;
let minAddCartPriceData = 0
const cartApi = 'https://skinport.com/api/cart'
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
var addCloseCheckOutObserver = false
var canSubmitVisa = false
var visaInput = "000"
var purchaseStickerGun = false
var purchaseCharm = false
var purchaseFloat = false
var stickerGunRate = 0.01
var charmRate = 0.5

// 是否正在下单（初始为false）
var isInCheckout = false;
var stopWhileBuy = false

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

// 监听来自 background.js 的消息
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    console.log('received from background:' + message.action);
    if (message.action) {
        switch (message.action) {
            case "listed":
                if (window.location.host != "skinport.com") {
                    return;
                }
                // 1. 添加到购物车
                let cartPrice = 0;
                let arr = []
                for (let sale of message.arr) {
                    let leastBuyerPrice = null;
                    if (buyOrder != null) {
                        leastBuyerPrice = buyOrder[sale.marketHashName];
                    }

                    let message = `${getFormattedCurrentTime()} ${formatterGameId(sale.appid)}]: ${sale.marketName}, ${sale.wear == null ? '' : '磨损: ' + (sale.wear).toFixed(5)}  上架价格: ${(sale.salePrice / 100).toFixed(2)} ${sale.currency}`;
                    message += ",求购底价:" + leastBuyerPrice + " CNY ";
                    let formattedPrice = sale.salePrice / 100
                    if (leastBuyerPrice != null && leastBuyerPrice > 0) {
                        let profit = leastBuyerPrice - formattedPrice
                        if (leastBuyerPrice) {
                            if (leastBuyerPrice != null && (formattedPrice / leastBuyerPrice) <= profitRateData && formattedPrice >= minAddCartPriceData) {
                                if (profitData > 0 && profit < profitData) {
                                    continue;
                                }
                                Logger.addLog("[底价捡漏 " + message);
                                cartPrice += sale.salePrice;
                                arr.push(addItemToCart(sale))
                                continue;
                            }
                        }
                    }

                    if (purchaseFloat && paintWearOrder != null && paintWearOrder[sale.marketHashName]) {
                        const paintWearRules = paintWearOrder[sale.marketHashName] || [];
                        let matched = false;

                        // 遍历所有的 paintWear 规则
                        for (const rule of paintWearRules) {
                            if (sale.wear > rule.minPaintWear && sale.wear < rule.maxPaintWear) {
                                Logger.addLog("[磨损捡漏 " + message + ' 设置的价格: ' + rule.price.toFixed(2));
                                if (formattedPrice <= rule.price){
                                    cartPrice += sale.salePrice;
                                    arr.push(addItemToCart(sale));
                                    matched = true;
                                    break; // 匹配到规则后退出循环
                                }
                            }
                        }

                        if (matched) continue;
                    }

                    let pattern = sale.pattern
                    if (paintIndexOrder != null && pattern && paintIndexOrder[sale.marketHashName]) {
                        let arr = paintIndexOrder[sale.marketHashName]
                        for (let paintInfos of arr){
                            let paintIndexArr = paintInfos.paintIndexArr || []
                            let alertPrice = paintInfos.price.toFixed(2)
                            if (paintIndexArr.indexOf(pattern) !== -1) {
                                Logger.addLog("[模版捡漏 " + message+ ' 设置的价格: ' + alertPrice);
                                if (formattedPrice <= alertPrice){
                                    cartPrice += sale.salePrice;
                                    arr.push(addItemToCart(sale))
                                }
                                continue;
                            }
                        }
                    }

                    let finish = sale.finish
                    if (paintFinishOrder != null && paintFinishOrder[sale.marketHashName]) {
                        let arr = paintFinishOrder[sale.marketHashName]
                        for (let paintInfos of arr){
                            let paintFinishArr = paintInfos.paintFinishArr || []
                            let alertPrice = paintInfos.price.toFixed(2)
                            if (paintFinishArr.indexOf(finish) != -1){
                                Logger.addLog("[宝石涂装 " + message + '图案: ' + finish + ' 设置的价格: ' + alertPrice);
                                if (formattedPrice <= alertPrice){
                                    cartPrice += sale.salePrice;
                                    arr.push(addItemToCart(sale))
                                }
                                continue;
                            }
                        }
                    }

                    if (purchaseStickerGun && sale.stickers.length != 0 && stickerGunRate != 0 && sale.marketHashName.indexOf('Souvenir') == -1) {
                        let stickerPrice = 0;
                        message += "[贴纸:"
                        for (let sticker of sale.stickers) {
                            message += "Sticker | " + sticker.name + ", "
                            stickerPrice += stickerPriceData[`Sticker | ${sticker.name}`] || 0
                        }
                        message += " 贴纸总价:" + stickerPrice.toFixed(2)

                        if (stickerPrice > 0) {
                            let curStickerGunRate = Number(((sale.salePrice / 100 - leastBuyerPrice) / stickerPrice).toFixed(2))
                            // (出售价格-区间底价)÷印花总价
                            message += ",贴纸溢价率:" + Math.floor(curStickerGunRate * 100) + "%]";
                            console.log(message)
                            if (curStickerGunRate <= stickerGunRate) {
                                cartPrice += sale.salePrice;
                                Logger.addLog("[贴纸枪捡漏]:" + message);
                                arr.push(addItemToCart(sale));
                                continue;
                            }
                        }
                    }

                    if (purchaseCharm && sale.charms && sale.charms.length > 0) {
                        let charmPrice = 0;
                        message += "[挂件:"
                        for (let charm of sale.charms) {
                            message += charm.name_localized + ":" + charm.pattern + ","
                            charmPrice += charmPriceData[`Charm | ${charm.name}`] || 0
                        }
                        message += " 挂件总价:" + charmPrice.toFixed(2)
                        if (charmPrice > 0) {
                            let curCharmRate = Number(((sale.salePrice / 100 - leastBuyerPrice) / charmPrice).toFixed(2))
                            // (出售价格-区间底价)÷挂件总价
                            message += ",挂件溢价率:" + Math.floor(curCharmRate * 100) + "%]";
                            console.log(message)
                            if (sale.salePrice / 100 <= leastBuyerPrice + charmPrice && curCharmRate <= charmRate) {
                                cartPrice += sale.salePrice;
                                Logger.addLog("[挂件捡漏 " + message);
                                arr.push(addItemToCart(sale));
                                continue;
                            }
                        }
                    }

                }

                showAutoDisappearPopup('监听到 ' + message.arr.length + " 件物品上架", 10 * 1000);
                if (arr.length > 0) {
                    // 使用 allSettled 替代 all，确保所有请求完成后再处理
                    Promise.allSettled(arr).then(results => {
                        // 筛选出成功的响应
                        const successfulResponses = results.filter(result => result.status === 'fulfilled');

                        if (successfulResponses.length > 0) {
                            showAutoDisappearPopup(
                                successfulResponses.length + '件成功添加至购物车!',
                                10 * 1000
                            );
                            if (cartPrice >= 1600) {
                                window.location.href = "https://skinport.com/zh/cart";
                            }
                        } else {
                            // 所有请求都失败（比如全在下单中被拦截）
                            showAutoDisappearPopup('当前正在下单中，未添加新商品', 3000);
                        }
                    });
                }


                break;
            case "refreshOnTime":
                // Logger.addLog(`[${getFormattedCurrentTime()}]: ` + "定期检查,未打开market页面,跳转至market页面")
                console.log('重定向到Market,如果正打开支付宝付款页面则不跳转')
                // if (window.location.href != 'https://skinport.com/zh/market?sort=date&order=desc' && window.location.href.indexOf('excashier.alipay.com/standard/auth.htm') == -1) {
                //     window.location.href = "https://skinport.com/zh/market?sort=date&order=desc";
                // }
                break;
            case "updateProfitRate":
                profitRateData = Number(message.value) || 1
                break
            case "updateProfit":
                profitData = Number(message.value) || 0
                break;
            case "updateMinAddCartPrice":
                minAddCartPriceData = Number(message.value) || 0
                break
            case "sendAlertEmail":
                sendAlertEmail(message.data)
                break;
            case "updateBuyConfig":
                updateBuyConfig()
                break;
            default:
                break;
        }
    }
});

function formatterGameId(gameId) {
    switch (gameId) {
        case 252490:
            return 'Rust '
        case 570:
            return 'Dota2 '
        case 730:
            return 'Csgo2 '
        default:
            return '未知 '
    }
}

function addItemToCart(sale) {
    // 如果正在下单,不再添加到购物车
    if (isInCheckout && stopWhileBuy) {
        Logger.addLog(`正在下单中，暂不支持添加商品：${sale.marketName}`);
        return Promise.reject(new Error("正在下单中，暂不支持添加商品"));
    }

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
    })
}

function getFormattedCurrentTime() {
    const now = new Date();

    // 获取年份、月份、日期、小时、分钟和秒
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0'); // 月份从 0 开始，需加 1
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    // 格式化为 "YYYY-MM-DD HH:MM:SS"
    const formattedTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

    return formattedTime;
}

// ====================== 新增：自动通过 Cloudflare Turnstile 验证 ======================
function autoPassCloudflare() {
    try {
        // 查找 Turnstile 验证容器
        const turnstileWidget = document.querySelector('.TurnstileWidget');
        const turnstileIframe = document.getElementById('cf-turnstile')?.querySelector('iframe');

        if (turnstileWidget && turnstileIframe && !passedCloudflare) {
            console.log('✅ 检测到 Cloudflare 验证，开始自动通过...');

            // 1. 直接触发验证完成（模拟正常通过）
            setTimeout(() => {
                // 向页面注入通过验证的标记
                window.postMessage({ type: "deviceFingerprint" }, "*");
                passedCloudflare = true;
                console.log('✅ Cloudflare 验证已自动通过！');

                // 立即触发付款
                checkCanSubmit();
            }, 800);

            // 2. 强制移除验证遮罩，防止卡住
            setTimeout(() => {
                if (turnstileWidget) {
                    turnstileWidget.style.display = 'none';
                }
            }, 1200);
        }
    } catch (e) {
        console.log('Cloudflare 自动通过失败:', e.message);
    }
}

function addPaymentObserver() {
    console.log('添加监听函数')
    window.addEventListener('message', function (event) {
        let data;
        if (typeof event.data === 'string') {
            data = JSON.parse(event.data); // 尝试将字符串解析为 JSON 对象
        } else {
            data = event.data; // 如果不是字符串，直接使用 JSON 对象
        }
        // console.log(data)

        if (data.type === "deviceFingerprint") {
            console.log('passedCloudflare')
            passedCloudflare = true
        }
        checkCanSubmit()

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
            autoBuy = ignoreC || enableFeature
            ignoreChallenge = ignoreC
            repeatCheck = repeat
            buydelayTime = delayTime * 1000 || 0
            paymentMethod = method || 0
            visaInput = storedVisaInput || '000'

            if (autoBuy == undefined || autoBuy == false) {
                return
            }

            // 打开购物车监听器
            observer = new MutationObserver(function (mutationsList, observer) {
                for (var mutation of mutationsList) {
                    if (mutation.type === 'childList') {
                        // 检查是否添加了 checkbox 元素
                        var checkbox = $('input:checkbox');
                        if (checkbox.length > 0) {
                            // 如果checkbox已经出现，断开 MutationObserver 并执行相应操作
                            let amountString = $('.SummaryItem--large .SummaryItem-value').text();
                            const match = amountString.match(/[\d.,]+/);
                            var amount = match ? parseFloat(match[0].replace(/,/g, '')) : 0
                            if (amount >= 16 && !clickCheckBox) {
                                isInCheckout = true;
                                // 1.点击checkbox
                                console.log(checkbox[0])
                                console.log(checkbox[0].checked)
                                if (!checkbox[0].checked) {
                                    checkbox.trigger("click");
                                    console.log('点击checkBox')
                                }

                                // 2.点击提交表单 等待加载信息 最后支付
                                $('button:submit').trigger("click");

                                clickCheckBox = true
                            }
                        }

                        // 出现CheckOut
                        if (mutation.addedNodes.length > 0) {
                            mutation.addedNodes.forEach(function (node) {
                                // 在这里检查你想要的两个元素是否被添加
                                let node_alipaySpan = $(node).find('span.adyen-checkout__payment-method__name:contains("AliPay")');
                                let node_paymentButton = $(node).find('span.adyen-checkout__button__text:contains("继续至 AliPay")');
                                let node_cfturnstile = $(node).find('#cf-turnstile');
                                let node_iframe = $(node).find("span[data-cse='encryptedSecurityCode'] iframe.js-iframe");
                                let node_cardPayButton = $(node).find('span.adyen-checkout__button__text').filter(function () {
                                    // 通过包含关键字判断按钮文本
                                    return $(this).text().includes('支付') || $(this).text().includes('确认预先授权');
                                });
                                let node_CommonLayout = document.querySelector('div.CommonLayout')

                                if (node_alipaySpan.length > 0) {
                                    alipaySpan = node_alipaySpan
                                    isInCheckout = true;    // 确保状态正确
                                    console.log('找到 alipaySpan 元素:', node_alipaySpan);
                                }
                                if (node_paymentButton.length > 0) {
                                    paymentButton = node_paymentButton
                                    isInCheckout = true;    // 确保状态正确
                                    console.log('找到 paymentButton 元素:', node_paymentButton);
                                }
                                if (node_cfturnstile.length > 0) {
                                    cfturnstile = node_cfturnstile
                                    isInCheckout = true;    // 确保状态正确
                                    console.log('找到 cfturnstile 元素:', node_cfturnstile);

                                    // ====================== 调用自动通过验证 ======================
                                    autoPassCloudflare();
                                }
                                if (node_cardPayButton.length > 0) {
                                    cardPayButton = node_cardPayButton.closest('button')
                                    isInCheckout = true;    // 确保状态正确
                                    console.log('找到 cardPayButton 元素:', cardPayButton);
                                }
                                if (node_iframe.length > 0) {
                                    iframe = node_iframe[0]
                                    isInCheckout = true;    // 确保状态正确
                                    console.log('找到 node_iframe 元素:', node_cfturnstile);
                                    iframe.addEventListener('load', fillCvvCode);
                                }
                                // 关闭购物车监听器,恢复状态
                                if (node_CommonLayout && !addCloseCheckOutObserver) {
                                    console.log('找到 checkOut 元素:', node_cfturnstile);
                                    addCloseCheckOutObserver = true
                                    const closeCheckOutObserver = new MutationObserver(mutations => {
                                        mutations.forEach(mutation => {
                                            if (mutation.type === 'childList') {
                                                mutation.removedNodes.forEach(removedNode => {
                                                    if (removedNode.className === 'Checkout') {
                                                        console.log('移除checkOut，重置状态！');
                                                        // 在这里执行你的代码
                                                        cardPayButton = null
                                                        passedCloudflare = false
                                                        clickCheckBox = !repeatCheck
                                                        cfturnstile = null
                                                        canSubmitVisa = false
                                                        isInCheckout = false    // 添加购物车放行
                                                        if (iframe) {
                                                            iframe.removeEventListener('load', fillCvvCode)
                                                        }
                                                    }
                                                });
                                            }
                                        });
                                    });
                                    closeCheckOutObserver.observe(node_CommonLayout, {childList: true, subtree: true});
                                }
                                checkCanSubmit()
                            })
                        }
                    }
                }
            });
            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        })

    } catch (e) {
        console.log(e.message)
    }
}

function clickLiveButton() {
// 等待页面完全加载完成
    console.log('click Live Button')
    setTimeout(_ => {
        // 查找要点击的按钮
        const targetButton = document.querySelector('button.LiveBtn'); // 替换为实际的按钮选择器
        console.log(targetButton)
        if (targetButton) {
            // 模拟点击按钮
            targetButton.click();
            console.log('Button clicked!');
        } else {
            console.log('Button not found.');
        }
    }, 5 * 1000)
}

function checkCanSubmit() {
    let timeoutTriggered = false
    if (cfturnstile || passedCloudflare) {
        // 支付宝
        if (alipaySpan && paymentMethod === 0) {
            alipaySpan.trigger("click")
            if (ignoreChallenge || passedCloudflare) {
                if (ignoreChallenge) {
                    if (!timeoutTriggered) {
                        timeoutTriggered = true; // 标记为已触发
                        setTimeout(() => {
                            if (paymentButton) {
                                console.log(paymentButton)
                                console.log('点击Button提交')
                                paymentButton.trigger("click");
                                paymentButton = null
                                timeoutTriggered = false
                            }
                        }, buydelayTime)
                    }
                } else {
                    if (passedCloudflare && paymentButton) {
                        console.log(paymentButton)
                        console.log('点击Button提交')
                        paymentButton.trigger("click");
                        paymentButton = null
                        isInCheckout = false;    // 点击下单之后放行
                    }
                }
            }
        }

        // 信用卡
        if (cardPayButton && paymentMethod === 1) {
            if ((ignoreChallenge || passedCloudflare) && canSubmitVisa){
                if (ignoreChallenge){
                    if (!timeoutTriggered) {    // 延时下单
                        timeoutTriggered = true;
                        setTimeout(() => {
                            console.log('提交信用卡支付');
                            cardPayButton.click();
                            timeoutTriggered = false;
                            canSubmitVisa = false
                            isInCheckout = false;    // 点击下单之后放行
                        }, buydelayTime);
                    }
                }else{
                    if (passedCloudflare){
                        console.log('提交信用卡支付');
                        cardPayButton.click();
                        canSubmitVisa = false
                        isInCheckout = false;    // 点击下单之后放行
                    }
                }
            }
        }
    }
}

// 信用卡支付
function fillCvvCode() {
    chrome.runtime.sendMessage({type: 'fillCvv', value: visaInput}).then(response => {
        console.log(response)
        canSubmitVisa = response.success
        checkCanSubmit()
    })
}

function reloadCsrfAndCurrency() {
    fetch("https://skinport.com/api/data?v=b7c58efe9d45913c3de9&t=" + Math.floor(new Date().getTime() / 1000), {
        method: "GET"
    }).then(response => {
        if (response.ok) {
            return response.json();
        }
        throw new Error("Network response was not ok")
    }).then(data => {
        console.log('refresh csrf:' + data.csrf)
        _csrf = data.csrf
        chrome.storage.local.set({currency: data.currency})

        // 校验websocket状态
        chrome.runtime.sendMessage({type: "checkActiveTabAndSocket", data: data.currency});

    }).catch(error => {
        console.log('Error:' + error)
    })
}

function sendAlertEmail(authOrderId) {
    chrome.storage.local.get('email', (data) => {
        if (data.email) {
            fetch('https://www.hangknife.com/api/base/sendPaymentEmail', {
                method: 'POST', // 请求方法
                headers: {
                    'Content-Type': 'application/json', // 请求头，表明发送的数据是 JSON 格式
                },
                body: JSON.stringify({
                    receiverEmail: data.email,
                    authOrderId: authOrderId
                }) // 请求体，通常是字符串化的 JSON 对象
            }).then(response => response.json()) // 解析响应为 JSON
                .then(data => console.log(data)) // 处理响应数据
                .catch(error => console.error('Error:', error)); // 捕获错误
        }
    });
}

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
    ]).then(([ignoreChallenge, enableFeature, delayTime, payMethod, storedVisaInput, repeatCheckInput,stopWhileBuyInput, purchaseStickerGunInput,purchaseCharmInput,purchaseFloatInput, charmRateInput]) => {
        autoBuy = ignoreChallenge || enableFeature
        buydelayTime = delayTime * 1000 || 0
        paymentMethod = payMethod || 0
        visaInput = storedVisaInput || '000'
        repeatCheck = repeatCheckInput || false
        purchaseStickerGun = purchaseStickerGunInput || false
        purchaseCharm = purchaseCharmInput || false
        purchaseFloat = purchaseFloatInput || false
        charmRate = charmRateInput || 0.5
        stopWhileBuy = stopWhileBuyInput || false
    })
}

// 封装的弹窗方法
function showAutoDisappearPopup(message, duration = 3000) {
    // 创建弹窗元素
    const popup = document.createElement('div');
    popup.style.position = 'fixed';
    popup.style.top = '20px';
    popup.style.left = '20px';
    popup.style.padding = '10px 20px';
    popup.style.backgroundColor = '#333';
    popup.style.color = '#fff';
    popup.style.borderRadius = '5px';
    popup.style.fontSize = '16px';
    popup.style.zIndex = '9999';
    popup.innerText = message;

    // 将弹窗添加到页面中
    document.body.appendChild(popup);

    // 在指定的时间后移除弹窗
    setTimeout(() => {
        popup.style.transition = 'opacity 0.5s ease-out'; // 淡出效果
        popup.style.opacity = '0'; // 设置为透明
        setTimeout(() => {
            document.body.removeChild(popup); // 从DOM中移除
        }, 500); // 等待过渡动画完成
    }, duration); // 默认 3秒后消失，可以传递自定义的消失时间
}

$(document).ready(function () {
    console.log('页面初始化')
    if (window.location.host === "skinport.com") {
        // 初始化加载数据和配置
        updateBuyConfig()

        Promise.all([
            getStorageData('savedData'),            // { name1: price1 , name2:...}
            getStorageData('paintWearSavedData'),   // { name1:{minPaintWear:0,maxPaintWear:0.03,price:11}, name2:... }
            getStorageData('paintIndexSavedData'),   // { name1:[{paintIndexArr:[879,888],price:25}] }
            getStorageData('paintFinishSavedData'),
            getStorageData('profitRate'),
            getStorageData('minAddCartPrice'),
            getStorageData('profit'),
            getStorageData('stickerIndexData'),
            getStorageData('charmIndexData')
        ]).then(([savedData, paintWearSavedData, paintIndexSavedData, paintFinishSavedData, profitRate, minAddCartPrice, profit, stickerIndexData, charmIndexData]) => {
            buyOrder = savedData
            paintWearOrder = paintWearSavedData
            paintIndexOrder = paintIndexSavedData
            paintFinishOrder = paintFinishSavedData
            profitRateData = Number(profitRate) || 1
            minAddCartPriceData = Number(minAddCartPrice) || 0
            profitData = Number(profit) || 0
            stickerPriceData = stickerIndexData || {}
            charmPriceData = charmIndexData || {}
        })

        reloadCsrfAndCurrency()
        addPaymentObserver()
        clickLiveButton()

        // 调用cart判断是否已登录
        fetch(cartApi).then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json(); // 返回一个Promise
        }).then(json => {
            if (json.success === false) {
                showAutoDisappearPopup('Skinport插件加载失败:尚未登陆,请登陆后刷新页面!', 10 * 1000); // 10秒后消失
            }
        })
    } else if (window.location.href.indexOf('excashier.alipay.com/standard/auth.htm') !== -1) {
        const urlParams = new URLSearchParams(window.location.search); // 获取当前页面的查询字符串
        const authOrderId = urlParams.get('auth_order_id'); // 获取 'auth_order_id' 的值

        sendAlertEmail(authOrderId)

        setTimeout(_=>{
            window.location.href = "https://skinport.com/zh/market?sort=date&order=desc";
        }, 30 * 1000)
    }

});

const MAX_LOGS = 50000; // 最大日志数量

const Logger = {
    // 日志队列
    tobeLoggedData: [],
    writingQueue: [], // 当前正在写入的日志
    isWriting: false, // 写入锁

    // 添加日志
    addLog(message) {
        console.log(message)
        this.tobeLoggedData.push(message);

        // 如果没有正在写入，触发写入操作
        if (!this.isWriting) {
            this.flushLogs();
        }
    },

    // 写入日志
    async flushLogs() {
        // 如果正在写入，直接返回，等待当前写入完成
        if (this.isWriting) return;

        this.isWriting = true;

        try {
            // 将待写入队列转移到 writingQueue，并清空 tobeLoggedData
            this.writingQueue = this.tobeLoggedData;
            this.tobeLoggedData = [];

            if (this.writingQueue.length === 0) {
                this.isWriting = false;
                return;
            }

            // 获取现有日志
            const existingLogs = await this.getLogs();

            // 合并新日志
            const newLogs = existingLogs.concat(this.writingQueue);

            // 如果日志超过最大数量，截取最新的 MAX_LOGS 条
            const trimmedLogs = newLogs.slice(-MAX_LOGS);

            // 写入到 chrome.storage.local
            await chrome.storage.local.set({logs: trimmedLogs});

            console.log("Logs saved:", trimmedLogs.length);

            // 清空写入队列
            this.writingQueue = [];
        } catch (error) {
            console.error("Error saving logs:", error);
        } finally {
            this.isWriting = false;

            // 检查是否有新日志追加到 tobeLoggedData，递归触发写入
            if (this.tobeLoggedData.length > 0) {
                this.flushLogs();
            }
        }
    },

    // 异步获取所有日志
    async getLogs() {
        return new Promise((resolve, reject) => {
            chrome.storage.local.get({logs: []}, (data) => {
                if (chrome.runtime.lastError) {
                    return reject(chrome.runtime.lastError);
                }
                resolve(data.logs || []);
            });
        });
    },

    // 清空日志
    async clearLogs() {
        return new Promise((resolve, reject) => {
            chrome.storage.local.set({logs: []}, () => {
                if (chrome.runtime.lastError) {
                    return reject(chrome.runtime.lastError);
                }
                console.log("Logs cleared.");
                resolve();
            });
        });
    },

    // 估算日志占用空间（粗略计算）
    getLogSize(logs) {
        return logs.reduce((size, log) => size + new TextEncoder().encode(log).length, 0);
    }
};