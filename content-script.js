// content-script.js
console.log('content-script js loaded')

let buffOrder = {};
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    console.log(message);
    // 根据request查询当前页面是否包含那个元素
    if (message.action) {
        switch (message.action) {
            case "listed":
                // 1. 添加到购物车
                // message.arr.forEach(sale => {
                //     if (true) {  // 满足某种条件
                //         const itemUrl = `/zh/item/${sale.url}/${sale.saleId}`;
                //         addItemToCart(itemUrl);
                //     }
                // });
                // 2.跳转至购物车,进行结账
                // viewCart()
                break;
        }

    }
});

setTimeout(_ => {
    chrome.runtime.sendMessage({action: 'getBuffOrder'}, response => {
        if (response) {
            console.log('Received data from background.js:');
            buffOrder = response.data
        } else {
            console.error('Failed to receive data from background.js');
        }
    });
}, 10 * 1000)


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
                            for (var mutation of mutationsList) {
                                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                                    // 检查是否添加了 .adyen-checkout__payment-method__details__content 元素
                                    var alipaySpan = $('span.adyen-checkout__payment-method__name:contains("AliPay")');
                                    var paymentButton = $('span.adyen-checkout__button__text:contains("继续至 AliPay")')

                                    if (alipaySpan.length > 0) {
                                        alipaySpan.trigger("click");
                                    }

                                    if (paymentButton.length > 0) {
                                        observer.disconnect();
                                        resolve(paymentButton)
                                        return
                                    }

                                }
                            }
                        });

                        // 开始观察目标节点的子节点添加和属性变化
                        observer.observe(document.body, {
                            childList: true,
                            subtree: true,
                            attributes: true,
                            attributeFilter: ['class']
                        });
                    }).then(paymentButton => {
                        // 必须等待
                        // https://challenges.cloudflare.com/turnstile/v0/b/bcc5fb0a8815/api.js?render=explicit&onload=onloadTurnstileCallback 这个接口返回之后才能点击提交
                        // 最好disable network的cache
                        setTimeout(_ => {
                            paymentButton.trigger("click");
                        }, 200)
                    })

                }
            }
        } catch (e) {
            console.log(e.message)
        }

    }
}

function addItemToCart(itemUrl) {
    // Find all items in the catalog
    const items = document.querySelectorAll('.CatalogPage-item.CatalogPage-item--grid');

    // Iterate over the items to find the one with the matching URL
    items.forEach(item => {
        const link = item.querySelector('.ItemPreview-link');
        if (link && link.getAttribute('href') === itemUrl) {
            const addButton = item.querySelector('.ItemPreview-mainAction');
            if (addButton) {
                // Click the "添加到购物车" button
                addButton.click();
                console.log(`Item ${itemUrl} added to cart.`);
            } else {
                console.log(`"添加到购物车" button not found for ${itemUrl}.`);
            }
        }
    });
}

function viewCart() {
    // Click the cart button to show the dropdown
    const cartDropdown = document.querySelector('.CartDropdown');
    const cartButton = document.querySelector('.HeaderContainer-cart .CartButton-button');
    if (cartButton && !cartDropdown) {
        cartButton.click();
        console.log('Cart button clicked.');

        // Use MutationObserver to detect when the cart dropdown appears
        const observer = new MutationObserver(mutations => {
            mutations.forEach(mutation => {
                if (mutation.addedNodes && mutation.addedNodes.length > 0) {
                    const cartDropdown = document.querySelector('.CartDropdown');
                    if (cartDropdown) {
                        const viewCartButton = cartDropdown.querySelector('.SubmitButton.CartDropdown-checkout');
                        if (viewCartButton) {
                            viewCartButton.trigger("click")
                            console.log('查看购物车 button clicked.');
                            observer.disconnect(); // Stop observing once clicked
                        } else {
                            console.log('查看购物车 button not found inside CartDropdown.');
                        }
                    } else {
                        console.log('Cart dropdown not found.');
                    }
                }
            });
        });

        // Observe changes in the CartDropdown
        const cartDropdown = document.querySelector('.CartDropdown-wrapper');
        if (cartDropdown) {
            observer.observe(cartDropdown, {childList: true, subtree: true});
        } else {
            console.log('Cart dropdown not found.');
        }
    } else {
        console.log('Cart Drop down already exist');
    }
}
