// content-script.js
// alert('content-script js loaded')
chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
    const operateRes = OperateConstant.operateByEventType(request.event, request)
    const res = {
        code: 0,
        data: operateRes,
        message: '操作成功'
    }
    sendResponse(res)
});


const operateTypeMap = {
    CLICK: 'click',
    INPUT: 'input',
    GETELEMENTTEXT: 'getElementText',
    CLICK_CHECKBOX: 'clickCheckBox',
    CREATE_ORDER: 'createOrder',
    REFRESH_PAGE: 'refreshPage'
}

class OperateConstant {

    static operateByEventType(type, payload = {}) {
        let res
        switch (type) {
            case operateTypeMap.CREATE_ORDER:
                res = OperateConstant.handleCreateOrder()
                break;
            case operateTypeMap.REFRESH_PAGE:
                res = OperateConstant.refreshPage()
                break;
            case operateTypeMap.CLICK_CHECKBOX:
                res = OperateConstant.handleClickCheckBox(payload)
                break;
            case operateTypeMap.CLICK:
                res = OperateConstant.handleClickEvent(payload)
                break;
            case operateTypeMap.INPUT:
                res = OperateConstant.handleInputEvent(payload)
                break;
            case operateTypeMap.GETELEMENTTEXT:
                res = OperateConstant.handleGetElementTextEvent(payload)
                break;
            default:
                break;
        }
        return res
    }

    static handleClickEvent(payload) {
        let data = null
        if (payload.element) {
            $(payload.element).click()
        }
        return data
    }

    static handleInputEvent(payload) {
        let data = null
        if (payload.element) {
            $(payload.element).val(payload.params.inputValue)
        }
        return data
    }

    static handleGetElementTextEvent(payload) {
        let data = []
        if (payload.element && $(payload.element)) {
            Array.from($(payload.element)).forEach((item) => {
                const resItem = {
                    value: $(item).text()
                }
                data.push(resItem)
            })
        }
        return data
    }

    static handleClickCheckBox() {
        let data = []
        $(document).ready(function () {
            // 当文档加载完成后执行
            $('input:checkbox').trigger("click");
        });
        return data
    }

    static refreshPage() {
        let data = 'refreshPage';
        window.location.replace('https://skinport.com/zh/cart');
        return data;
    }

    static handleCreateOrder() {
        try {
            let data = {};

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

            // 点击按钮的函数
            function clickButtonIfAmountEnough() {
                let amountString = $('.SummaryItem--large .SummaryItem-value').text();
                var cleanedString = amountString.replace(/¥|,/g, ''); // 删除字符串中的"¥"符号和逗号
                var amount = parseFloat(cleanedString);
                data = {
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
        } catch (e) {
            console.log(e.message)
        }

    }
}
