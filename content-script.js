// content-script.js
console.log('content-script js loaded')

let buffOrder = null;
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    console.log(message);
    // 根据request查询当前页面是否包含那个元素
    if (message.action) {
        switch (message.action) {
            case "listed":
                // 1. 添加到购物车
                let cartPrice = 0;
                // message.arr.forEach(sale => {
                //     cartPrice += addItemToCart(sale);
                // });
                addItemToCart(message.arr[0])

                // 2.刷新页面,自动结账
                if (cartPrice >= 16) {
                    window.location.replace('https://skinport.com/zh/cart');
                }
                break;
        }

    }
});

function addItemToCart(sale) {
    console.log('发送fetch请求,添加至购物车')
    console.log(sale)
    const params = new URLSearchParams();
    params.append("sales[0][id]", sale.saleId);
    params.append("sales[0][price]", sale.salePrice);
    params.append("_csrf", "MR7o32uH-03zvTW_-zZOqFWNLDpCyqjq8OtQ");

    debugger
    fetch("https://skinport.com/api/cart/add", {
        headers: {
            "Content-type":"application/x-www-form-urlencoded",
            "Cookie": "i18n=zh; _ga=GA1.2.446633341.1702440791; __cf_bm=u57yjuPa6DZMkaBqZecEn.IxQEmvzS0B6kn5akYJWcs-1725193225-1.0.1.1-wZTAIRMF0qUtaxzeLBXNFq8voAUaAW0nFdMhEiv0rAAIumJIefnmiptiwc2q3xxWdX1RfUmyk8Xz7V6Cnb6Faw; cf_clearance=3ycc37C.ikEeQbafs8Ygxyk7XU1wAaXWUgOP3hxFUIk-1725193230-1.2.1.1-f8kAL4Da_6VJfee9KLiuHzoACbSkPK3PxlFAKOyFDtr6.Tct0ZDZ.9xRNZ6.LrWMxmOCuJFareemC1yxhGZJm6UK3ky8s0Ovg_o4eZi9hfwnL37kyQ0m5FO9i6XXPjdKEt1xHWPfy0EKhwtStwg2iZeTFOzc4P0ID47CeG3DQu6ZOdKH1MHPiqkFKiqKPEBRSgSkn_K1CvqTg1VwaCJtBXgogz_.tJmud38ZIHqgtH.WZ9XAwpVNaLD7lW7zVzT0sEPT.JsOm.3_AadfUKywDQ.m0N3al2Em06gXqpf83dz6Keg1uPSaT8Wqt_W6o9Eme4kOElO826nwD5rcuOgnr3RuTpohFomw89GMoYSg5pSK5jqstz.mFELgIRJrZuiq; scid=eyJlbmMiOiJBMTI4Q0JDLUhTMjU2IiwiYWxnIjoiQTE5MktXIn0.f-_c44Twjy_BuQX3V73gULLnoR-B3ZWsY7v9Q85qwmgEBbz4Cw0PrA.Ok4UKJEDhTb7yemX53FkxA.u3IVQE6vr5xMRQOF57K64Dn5z5JpH_OTjqgiNZ45BzfYf1pP9xfNQdaCVpLMnLNbbzjDSbzRk5KbwY7nbPgXKRWo4fFPpgLyw4j0iURXtKz2Q8WSUPhm-gMlX4D0V_RgX-2AVtIsgjSFidAMszu6_8v-EsW-MrE6rownx5PMVuMcE9M2dM6HMpPc6tWIMl1SYa6tDxZjhgg6L1oVyTU9ycZvLZc9qqgNuklMP-h2f_1W4Rf13byMS2bFHk0oSjmdNpxW3-CWGOZee3BFcv_sqG5D_DLP7M5_wy2fttUbVU_MrJZaIkO3XVerNoCLGKCF85e_0hXcmn0yks_8wL81O5Dt0iUwFyJDRHV-40VWEXgCuljra6LdkBTKPv5m2t07UbVfunKguBqcybETEqF9Syobd01ah28viEedgpjPCVAsB-gmZE-mKuWPDcCHJU477NZ0axs8Gpfvm8kdoFf0-zGd0NDcgjv0dlgHWDx_wuctAvkyUA19AtimTgFhNH0nTr__enHOGsS20xoZo_ULjnlUT5myU3KMPhveI0zI3ujUxaWN3e2l2qJTWLMqYgPWWPGWiXu6UzNh6218NzaO3O_hPa3lKLas8WDG0MjeofGfwW76iQT-_sOjXsOw_HIHGKihRzVFmrLMFCMKPRi1gzq1vHSjlA70Ygls7dYZxynrsAfk3qt6DDCFRzNo6T_w.KheVovDRadBIRFDF45kjcQ; connect.sid=s%3AtZFIuqZrd5AS38ZOfu5T9nPlYKQttXf0.75SnANHilRpFLWAVMoLccH%2FGAWRXKn0IMbd2YBI%2BbiI; _csrf=SipCdeb8ky7b4qiR3NUTl40a; _ga_JQVJ6LN9T1=GS1.2.1725193254.426.1.1725193860.45.0.0; _uetsid=a4bc8dc0685c11efaf590f72fd2054cc; _uetvid=13c8a410fbe011ee9da86de8930c6dd9",
            "Sec-Ch-Ua": "\"Chromium\";v=\"128\", \"Not;A=Brand\";v=\"24\", \"Google Chrome\";v=\"128\"",
            "User-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
            "Referer": "https://skinport.com/zh/market",
            "Origin":"https://skinport.com",
            // Other headers
            "Sec-Ch-Ua-Mobile": "?0",
            "Sec-Ch-Ua-Platform": "\"Windows\"",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Site": "same-origin",
            "Sec-Fetch-Mode": "cors"
        },
        method: "POST",
        body: params.toString()
    })
        .then(response => {
            console.log(response)
            debugger
        })
        .catch(error => {
            debugger
            console.error('Error:', error)
        });
    return 0;
}

// setTimeout(_ => {
//     chrome.runtime.sendMessage({action: 'getBuffOrder'}, response => {
//         if (response) {
//             console.log('Received data from background.js:BuFF Order Price Loaded!');
//             buffOrder = response.data
//         } else {
//             console.error('Failed to receive data from background.js');
//         }
//     });
// }, 8 * 1000)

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

function clickButtonIfAmountEnough() {
    let amountString = $('.SummaryItem--large .SummaryItem-value').text();
    var cleanedString = amountString.replace(/¥|,/g, ''); // 删除字符串中的"¥"符号和逗号
    var amount = parseFloat(cleanedString);
    let data = {
        amount: amount
    }

    if (amount >= 16) {
        // 1.点击checkbox
        $('input:checkbox').trigger("click");

        // 2.点击提交表单 等待加载信息 最后支付
        // 2 点击submitButton
        $('button:submit').trigger("click");

        // 创建一个 MutationObserver 实例
        new Promise(resolve => {
            var observer = new MutationObserver(function (mutationsList, observer) {
                mutationsList.forEach(function (mutation) {
                    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                        mutation.addedNodes.forEach(function (node) {
                            // 在这里检查你想要的两个元素是否被添加
                            var alipaySpan = $(node).find('span.adyen-checkout__payment-method__name:contains("AliPay")');
                            var paymentButton = $(node).find('span.adyen-checkout__button__text:contains("继续至 AliPay")');

                            if (alipaySpan.length > 0) {
                                // 找到 alipaySpan 元素
                                console.log('找到 alipaySpan 元素:', alipaySpan);
                                // 可以在这里执行你的逻辑
                                alipaySpan.trigger("click");
                            }

                            if (paymentButton.length > 0) {
                                // 找到 paymentButton 元素
                                console.log('找到 paymentButton 元素:', paymentButton);
                                // 可以在这里执行你的逻辑
                                observer.disconnect();
                                resolve(paymentButton)
                                return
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
        }).then(paymentButton => {
            const targetDiv = $('#cf-turnstile')[0]
            if (targetDiv) {
                const observer = new MutationObserver((mutationsList, observer) => {
                    for (let mutation of mutationsList) {
                        if (mutation.type === 'childList') {
                            const wrapperElement = $('.cf-turnstile-wrapper');
                            if (wrapperElement) {
                                console.log('cf-turnstile-wrapper exists, triggering event');

                                // Perform actions or trigger events here
                                paymentButton.trigger("click");

                                // Stop observing further changes
                                observer.disconnect();
                            }
                        }
                    }
                });

                const config = {childList: true};
                observer.observe(targetDiv, config);
            } else {
                console.error('targetDiv is not a valid DOM node.');
            }
        })

    }
}

$(document).ready(function () {
    // 当文档加载完成后执行
    // addObserver()
});
