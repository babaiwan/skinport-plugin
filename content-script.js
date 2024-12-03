// content-script.js
console.log('content-script js loaded')

let _csrf = null;
let buyOrder = null;
let paintWearOrder = null;
let paintIndexOrder = null;
let autoBuy = false;
let profitRate = 1
let minAddCartPrice = 0
const cartApi = 'https://skinport.com/api/cart'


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
    console.log(message);
    if (message.action) {
        switch (message.action) {
            case "listed":
                // 1. 添加到购物车
                let cartPrice = 0;
                let arr = []
                message.arr.forEach(sale => {
                    let formattedPrice = sale.salePrice / 100
                    if (buyOrder != null && buyOrder[sale.marketHashName]) {
                        let leastBuyerPrice = buyOrder[sale.marketHashName];
                        if (leastBuyerPrice){
                            if (leastBuyerPrice != null && (formattedPrice / leastBuyerPrice) <= profitRate && formattedPrice >= minAddCartPrice) {
                                cartPrice += sale.salePrice;
                                arr.push(addItemToCart(sale))
                            }
                        }
                    }

                    if(paintWearOrder != null && paintWearOrder[sale.marketHashName]){
                        if (sale.wear > paintWearOrder[sale.marketHashName].minPaintWear && sale.wear < paintWearOrder[sale.marketHashName].maxPaintWear && formattedPrice <= paintWearOrder[sale.marketHashName]){
                            cartPrice += sale.salePrice;
                            arr.push(addItemToCart(sale))
                        }
                    }

                    if(paintIndexOrder != null && paintIndexOrder[sale.marketHashName]){
                        let paintIndexArr = paintIndexOrder[sale.marketHashName].paintIndexArr
                        let pattern = sale.pattern
                        if (pattern && paintIndexArr.indexOf(pattern) !== -1 && formattedPrice <= paintIndexOrder[sale.marketHashName].price){
                            cartPrice += sale.salePrice;
                            arr.push(addItemToCart(sale))
                        }
                    }

                });

                if (arr.length > 0) {
                    Promise.all(arr).then(responseArr => {
                        // 刷新页面,自动结账
                        showAutoDisappearPopup(responseArr.length + '件成功添加至购物车!', 10 * 1000);
                        if (cartPrice >= 1600) {
                            window.location.replace('https://skinport.com/zh/cart');
                        }
                    })
                } else {
                    showAutoDisappearPopup('监听到 ' + message.arr.length + " 件物品上架", 10 * 1000);
                }

                break;
            case "redirectSkinport":
                console.log('定期检查,跳转至cart页面.....')
                window.location.href = "https://skinport.com/zh/cart";
                break;
            case "info":
                console.log(message.data)
                break;
            case "updateProfitRate":
                profitRate = Number(message.value) || 1
                break
            case "updateMinAddCartPrice":
                minAddCartPrice = Number(message.value) || 0
                break
            case "checkSendEmail":
                checkSendEmail()
                break;
            default:
                break;
        }

    }
});

function addItemToCart(sale) {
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

function addObserver() {
    console.log('添加监听函数')
    try {

        chrome.storage.local.get('enableFeature', (data) => {
            autoBuy = data.enableFeature

            if (autoBuy == undefined || autoBuy == false) {
                return
            }

            // 创建一个观察器实例并传入回调函数
            const observer = new MutationObserver(function (mutationsList, observer) {
                for (var mutation of mutationsList) {
                    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                        // 检查是否添加了 checkbox 元素
                        var checkbox = $('input:checkbox');
                        if (checkbox.length > 0) {
                            // 如果checkbox已经出现，断开 MutationObserver 并执行相应操作
                            observer.disconnect();
                            clickButtonIfAmountEnough()
                            return; // 结束函数
                        }
                    }
                }
            });

            // 以上述配置开始观察目标节点
            observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class']
            });
        });

    } catch (e) {
        console.log(e.message)
    }
}

function reloadCsrfAndCurrency() {
    fetch("https://skinport.com/api/data?v=0328a53929f2feefcc94&t=" + Math.floor(new Date().getTime() / 1000), {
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
        chrome.runtime.sendMessage({ type: "checkActiveTabAndSocket",data:data.currency });

    }).catch(error => {
        console.log('Error:' + error)
    })
}

function clickButtonIfAmountEnough() {
    let amountString = $('.SummaryItem--large .SummaryItem-value').text();
    // debugger
    // var cleanedString = amountString.replace(/¥|,/g, ''); // 删除字符串中的"¥"符号和逗号
    // var amount = parseFloat(cleanedString);

    const match = amountString.match(/[\d.,]+/);
    var amount = match ? parseFloat(match[0].replace(/,/g, '')) : 0

    if (amount >= 16) {
        // 1.点击checkbox
        $('input:checkbox').trigger("click");

        // 2.点击提交表单 等待加载信息 最后支付
        // 2 点击submitButton
        $('button:submit').trigger("click");

        // 创建一个 MutationObserver 实例
        var hasAlipay = false;
        var hasPaymentButton = false;
        var hasCfturnstile = false;

        var observer = new MutationObserver(function (mutationsList, observer) {
            mutationsList.forEach(function (mutation) {
                if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                    mutation.addedNodes.forEach(function (node) {
                        // 在这里检查你想要的两个元素是否被添加
                        var alipaySpan = $(node).find('span.adyen-checkout__payment-method__name:contains("AliPay")');
                        var paymentButton = $(node).find('span.adyen-checkout__button__text:contains("继续至 AliPay")');
                        var cfturnstile = $(node).find('#cf-turnstile');

                        if (alipaySpan.length > 0) {
                            hasAlipay = true
                            // 找到 alipaySpan 元素
                            console.log('找到 alipaySpan 元素:', alipaySpan);
                            // 可以在这里执行你的逻辑
                            alipaySpan.trigger("click");
                        }

                        if (paymentButton.length > 0) {
                            hasPaymentButton = true
                            // 找到 paymentButton 元素
                            console.log('找到 paymentButton 元素:', paymentButton);
                        }

                        if (cfturnstile.length > 0) {
                            hasCfturnstile = true
                            // 找到 cf-turnstile 元素
                            console.log('找到 cfturnstile 元素:', cfturnstile);
                        }

                        if (hasAlipay && hasPaymentButton && hasCfturnstile) {
                            // Stop observing further changes
                            observer.disconnect();

                            window.addEventListener('message', function (event) {
                                let data;
                                if (typeof event.data === 'string') {
                                    data = JSON.parse(event.data); // 尝试将字符串解析为 JSON 对象
                                } else {
                                    data = event.data; // 如果不是字符串，直接使用 JSON 对象
                                }
                                console.log('Received message from iframe:' + data);
                                // 处理接收到的消息
                                if (data.type === "deviceFingerprint") {
                                    paymentButton.trigger("click");
                                }
                            }, false);

                            return;
                        }
                    });
                }
            });
        });

        // 开始观察目标节点的子节点添加和属性变化
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class']
        });
    }
}

function checkSendEmail() {
    // 1. 调用cart api 返回结果
    fetch(cartApi).then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // 返回一个Promise
    }).then(json => {
        // {
        //   "cart": [],
        //   "openOrders": [
        //     {
        //       "id": 7386740,
        //       "currency": "CNY",
        //       "price": 220377,
        //       "sales": 1,
        //       "createdAt": "2024-11-27T11:35:12.864Z"
        //     }
        //   ]
        // }
        let totalPrice = 0;
        let openOrders = json.result.openOrders;
        for (let order of openOrders) {
            totalPrice += order.price / 100
        }

        if (openOrders.length > 0) {
            chrome.storage.local.get('email', (data) => {
                if (data.email) {
                    const params = new URLSearchParams({
                        receiverEmail: data.email,
                        totalCounts: openOrders.length,
                        totalPrice: totalPrice
                    }).toString();

                    const apiUrl = 'https://www.hangknife.com/api/base/sendEmail';
                    fetch(`${apiUrl}?${params}`).then(response => {
                        if (!response.ok) {
                            throw new Error('Network response was not ok');
                        }
                        return response.json(); // 返回一个Promise
                    }).then(json => {
                        console.log('Do Send Email')
                    }).catch(error => {
                        console.error('Fetch error:', error);
                    });
                }
            });
        }
    }).catch(error => {
        console.error('Fetch error:', error);
    });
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

    // update profit rate
    chrome.storage.local.get('profitRate', (result) => {
        profitRate  = Number(result.profitRate) || 1
    });

    // update minAddCartPrice
    chrome.storage.local.get('minAddCartPrice', (result) => {
        minAddCartPrice  = Number(result.minAddCartPrice) || 0
    });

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

    chrome.storage.local.get('savedData', (result) => {
        buyOrder = result.savedData;
    });

    // 初始化加载数据
    Promise.all([
        getStorageData('savedData'),            // { name1: price1 , name2:...}
        getStorageData('paintWearSavedData'),   // { name1:{minPaintWear:0,maxPaintWear:0.03,price:11}, name2:... }
        getStorageData('paintIndexSavedData')   // { name1:{paintIndexArr:[879,888],price:25} }
    ]).then(([savedData, paintWearSavedData, paintIndexSavedData]) => {
        buyOrder = savedData
        paintWearOrder = paintWearSavedData
        paintIndexOrder = paintIndexSavedData
    })

    reloadCsrfAndCurrency()

    addObserver()

});
