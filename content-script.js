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
                if (buffOrder !== null){
                    message.arr.forEach(sale => {
                        let buffOrderPrice = buffOrder[sale.marketHashName]
                        console.log(sale.marketHashName+" Buff求购价: "+buffOrderPrice + " 当前售价: "+ sale.salePrice / 100)
                        // if (buffOrderPrice !== null &&  (buffOrderPrice / (sale.salePrice/100) <= 1) )
                        if (sale.salePrice >= 1600)
                        {
                            const itemUrl = `/zh/item/${sale.url}/${sale.saleId}`;
                            addItemToCart(itemUrl);
                            cartPrice += (sale.salePrice/100)
                        }
                    });
                }

                // 2.跳转至购物车,进行结账
                if (cartPrice >= 16){
                    viewCart()
                    clickCheckBox()
                    payBill()
                }
                break;
        }

    }
});


setTimeout(_ => {
    chrome.runtime.sendMessage({action: 'getBuffOrder'}, response => {
        if (response) {
            console.log('Received data from background.js:BuFF Order Price Loaded!');
            buffOrder = response.data
        } else {
            console.error('Failed to receive data from background.js');
        }
    });
}, 8 * 1000)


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
                console.log(`${itemUrl} added to cart.`);
            } else {
                console.log(`"添加到购物车" button not found for ${itemUrl}.`);
            }
        }
    });
}

// 判断当前页面是否是cart
function viewCart() {
    // Click the cart button to show the dropdown
    if (window.location.href.indexOf("skinport.com/zh/market") == -1){
        return;
    }
    const cartDropdown = document.querySelector('.CartDropdown');
    const cartButton = document.querySelector('.HeaderContainer-cart .CartButton-button');
    if (!cartDropdown) {
        cartButton.click();
        console.log('Drop Down clicked.');
    } else {
        console.log('Cart Drop down already exist');
    }

    setTimeout(_=>{
        $('button:submit').click()
    },300)

}

function clickCheckBox(){
    // 创建一个观察器实例并传入回调函数
    const observer = new MutationObserver(function (mutationsList, observer) {
        for (var mutation of mutationsList) {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                // 检查是否添加了 checkbox 元素
                // var checkbox = $('input:checkbox');
                // if (checkbox.length > 0) {
                //     // 如果checkbox已经出现，断开 MutationObserver 并执行相应操作
                //     observer.disconnect();
                //     checkbox.trigger('click')
                //     return; // 结束函数
                // }

                const checkboxes = $('.CartSummary-footer input[type="checkbox"]');
                if (checkboxes.length > 0){
                    checkboxes.each(function() {
                        $(this).click();
                        console.log('Checkbox clicked:', $(this).attr('name'));
                    });
                    observer.disconnect();

                    let amountString = $('.SummaryItem--large .SummaryItem-value').text();
                    var cleanedString = amountString.replace(/¥|,/g, ''); // 删除字符串中的"¥"符号和逗号
                    var amount = parseFloat(cleanedString);
                    if (amount >= 16) {
                        // 1.点击提交表单 等待加载信息
                        $('button:submit').trigger("click");
                    }
                    return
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
}

function payBill() {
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