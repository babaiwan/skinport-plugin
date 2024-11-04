// content-script.js
console.log('content-script js loaded')

let _csrf = null;
let buffOrder = null;
let clickBtn = false;
let savedRules = []

// 加载保存的规则
function loadSavedRules() {
    chrome.storage.local.get('settings', (data) => {
        savedRules = data.settings || []; // 默认是空数组
    });
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    console.log(message);
    if (message.action) {
        switch (message.action) {
            case "listed":
                // 1. 添加到购物车
                let cartPrice = 0;
                let arr = []
                message.arr.forEach(sale => {
                    debugger
                    savedRules.forEach(rule => {
                        let alert_price = rule.alert_price
                        let paint_index = rule.paint_index
                        let paint_wear = rule.paint_wear

                        if (rule.marketHashName === sale.marketHashName && (sale.salePrice / 100 <= alert_price)) {
                            let addToCart = false
                            if (paint_index != null){
                                if (sale.pattern == paint_index){
                                    addToCart = true
                                }
                            }else if (paint_wear != null){
                                if (sale.wear <= paint_wear){
                                    addToCart = true
                                }
                            }
                            if (addToCart){
                                cartPrice += sale.salePrice;
                                arr.push(addItemToCart(sale));
                            }
                        }
                    });
                });

                Promise.all(arr).then(responseArr => {
                    // 刷新页面,自动结账
                    if (cartPrice >= 1600) {
                        window.location.replace('https://skinport.com/zh/cart');
                    }
                })
                break;
            case "redirectSkinport":
                console.log('定期检查,跳转至cart页面.....')
                window.location.href = "https://skinport.com/zh/cart";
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

    } catch (e) {
        console.log(e.message)
    }
}

function reloadCsrfToken() {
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
    }).catch(error => {
        console.log('Error:' + error)
    })
}

function clickButtonIfAmountEnough() {
    let amountString = $('.SummaryItem--large .SummaryItem-value').text();
    var cleanedString = amountString.replace(/¥|,/g, ''); // 删除字符串中的"¥"符号和逗号
    var amount = parseFloat(cleanedString);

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
                                    sendAlertEmail();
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

function sendAlertEmail() {
    if (clickBtn){
        return;
    }else{
        clickBtn = true;
    }
    // 1. 调用cart api 返回结果
    const cartApi = 'https://skinport.com/api/cart'
    fetch(cartApi).then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        return response.json(); // 返回一个Promise
    }).then(json => {
        const extractedData = json.result.cart.map(item => {
            return {
                marketHashName: item.marketHashName,
                marketName: item.marketName,
                salePrice: item.salePrice
            };
        });

        if (extractedData.length > 0) {
            let message = "";
            for (let item of extractedData) {
                message += "\n" + item.marketName + " :" + (item.salePrice / 100).toFixed(2)
            }
            // 构造查询参数
            const params = new URLSearchParams({
                message: message // 将message参数附加到查询字符串中
            }).toString();

            const apiUrl = 'http://1.94.107.116:8081/hangKnife/test/sendEmail';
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

    }).catch(error => {
        console.error('Fetch error:', error);
    });

}


$(document).ready(function () {
    // 当文档加载完成后执行 判断当前网站是否是 skinport
    if (window.location.hostname === "skinport.com") {
        loadSavedRules(); // 加载保存的规则
        addObserver()
        reloadCsrfToken()
    }
});
