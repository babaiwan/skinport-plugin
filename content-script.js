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
                message.arr.forEach(sale => {
                    cartPrice += addItemToCart(sale);
                });

                // 2.刷新页面,自动结账
                if (cartPrice >= 16){
                    window.location.replace('https://skinport.com/zh/cart');
                }
                break;
        }

    }
});

function addItemToCart(sale){
    console.log('发送fetch请求,添加至购物车')
    console.log(sale)
    let data = new FormData(); // 将表单节点数据封装为 FormData 格式
    data.append("sales[0][id]",sale.saleId);
    data.append("sales[0][price]",sale.salePrice);
    data.append("sex","male");
    fetch("https://skinport.com/api/cart/add", {
        headers: {
            // 注意这里不要设置 Content-Type 请求头，否则会导致错误
            "cookie":"i18n=zh; _ga=GA1.2.446633341.1702440791; connect.sid=s%3AtZFIuqZrd5AS38ZOfu5T9nPlYKQttXf0.75SnANHilRpFLWAVMoLccH%2FGAWRXKn0IMbd2YBI%2BbiI; _csrf=TaYhDIHjMnsBmVHLX5Dt5MPG; scid=eyJlbmMiOiJBMTI4Q0JDLUhTMjU2IiwiYWxnIjoiQTE5MktXIn0.8YXMFzyLTXeXaCKkXXZXE12S91HKoOCCaL_EQK-mOeQLpa4pLCFJ8A.fIB1xVmO9tIlIU9MejOodA.bkNap_mjEC6UEKVNOLjdiLjzDMqHqm-Jx5E6-n_Qpq4pOWE8D4unZ5xIghmdNTAwd1Zse3YaJy5ncZU0QOgRWjvOX7lx3-yA_UF9i9C7fPgR5gH2H2p9GcWo2HGdiw8WK21BvtoXPCIg9KEjDtxT-3q41AjRy-jqEPVGt8M3xbtQdce1ZfBa1__1DwIgIqGTq7Q9VLy-vDRzvk13yhvOPdqA2gKw6_p5qKN-bW9fDM2ZKn3qs8xK_bLSGkTi8NxTY7KrB5ZQzkN4cN6tnyftqzS57GRH1aAfgm-1lyCBPCpFfKWdg3Mm5l3LpCWvoKSO65rx4-YxinPM8OpXOAcPZ_L3SMnTQd7fu6gq_VWN9X51S3_PgeMrKa21-0jjq_lKE_NSsO8DviHhnkwYjq23EwNj_S8_BdcWRPgRUUnPsJW3nCcFpvM-26u0bJDSyoagr03uXCXLwiI47-wp6CrI6UMBDKoPIALV33OGoclSAwvQHYyCQK8a_KQB-tD8gs3T8KabdU-wZD_0kZAVK3wj01gVfauDD3Yr8bGzlbINdXCYtBRwONvWyu-RUWfzEqEFVcayshu8eQKldLeWMmwUjmDtukwVbJyOqWOP0skEmSYI2czutPxria2vBS6wCu2JrCUbcuZlmmyvmCgSq5kn7_0T3D17S0QokLyTGZLsqoMaK4k3mVsgE2OwU2PPwD02.QLOdnqqZ7hvdGqOnCs-H6Q; __cf_bm=M82YSWkyXmUnXt_rmb2aN50E0ecILUqtoVyoiT_CRhw-1725556546-1.0.1.1-tH1acZvkDCVB4yWLPn9WoZsLAaoit.h7ycROFOk8Ivv7_HTgo_JrnONlqf7V331cFeN.Ig6.8LDmcbazPGYI1Q; cf_clearance=nAf9bqS5PjzZul_7L1SEtoGd5WeyrOdQDhybUmv2mvQ-1725556547-1.2.1.1-ca8UTXgVZ2V3I3Zgo9YK7hmOnh_72JwpVj0zuc9L9xGbnvZuqSa965quLBYq7vTwSjj5jSh1bJfuLQHH2Wy8doE9xvHjEuCJRYPIqjlv7SH0U_prL2WubNSvxMABUyeoH6dZ_H7LNsT43Y2BrgY4UUto5rL.hu8mhBTBktRlRzAlH7iXk4uq89k.C9oHZnef80XT6Y8AMGlJFTlUHP.wS.SlGV7VHy2EFnQyxGoYe9ZnnrSe9Zq14ar3gIShFwCzwEwYZMVx3oTO_5aBZrE7F2mDOreUp59P2hLSYCGooaNeZFAncEUfmZByRgHzb2omVFLm7hPVGNc.4EcHmcPgg9LNPyk44Uc8cf8nc.v4Z6amAlfpQQqSFqORtWRjvoTp; _uetsid=e1962a8069e311efa1036393badbcb01; _uetvid=13c8a410fbe011ee9da86de8930c6dd9; _ga_JQVJ6LN9T1=GS1.2.1725550764.441.1.1725556748.47.0.0",
            "sec-ch-ua":"\"Chromium\";v=\"128\", \"Not;A=Brand\";v=\"24\", \"Google Chrome\";v=\"128\"",
            "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
            "referer": "https://skinport.com/zh/market"
        },
        method: "POST",
        Origin: window.location.protocol + "//" + window.location.host,
        // fetch 的 body 发送 data
        body: data
    }).then(r => {

    })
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
                mutationsList.forEach(function(mutation) {
                    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                        mutation.addedNodes.forEach(function(node) {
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
            const targetDiv =$('#cf-turnstile')[0]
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

                const config = { childList: true };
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
