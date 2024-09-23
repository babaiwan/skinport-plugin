let socket;
let isConnected = false;  // 跟踪连接状态
let buffOrder = null;

function connectWebSocket() {
    console.log('尝试连接到Websocket')

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        socket = new WebSocket('wss://skinport.com/socket.io/?EIO=4&transport=websocket');
        socket.onopen = () => {
            console.log('WebSocket connected');
            isConnected = true;  // 连接成功，更新状态
        };
        socket.onclose = () => {
            console.log('WebSocket closed');
            isConnected = false;  // 连接关闭，更新状态
            reconnect();          // 重新连接
        };
        socket.onerror = (error) => {
            console.log('WebSocket error: ', error);
            isConnected = false;  // 发生错误，更新状态
            socket.close();       // 强制关闭以重新连接
        };
        socket.onmessage = (event) => {
            const receivedMessage = event.data;
            console.log(receivedMessage)
            // sendMessageToContentScript({message:receivedMessage})

            // 检查收到的消息，根据不同的开头进行不同的处理
            if (receivedMessage.startsWith("0")) {
                // 发送回应消息
                socket.send("40");
            } else if (receivedMessage.startsWith("40")) {
                // 发送特定格式的消息
                socket.send("42[\"saleFeedJoin\",{\"appid\":730,\"currency\":\"CNY\",\"locale\":\"zh\"}]");
                socket.send("42[\"saleFeedJoin\",{\"appid\":570,\"currency\":\"CNY\",\"locale\":\"zh\"}]");
            } else if (receivedMessage.startsWith("2")) {
                // 发送回应消息
                socket.send("3");
            } else if (receivedMessage.startsWith("42")) {
                try {
                    // 解析实际的消息内容
                    const realMsg = receivedMessage.substring(3, receivedMessage.length - 1);
                    const msgParts = realMsg.split(",");
                    const event = msgParts[0];

                    if (event === "\"saleFeed\"") {
                        const msg = realMsg.split("\"saleFeed\",")[1];
                        const events = JSON.parse(msg);
                        const eventType = events.eventType;

                        if (eventType === "listed") {
                            const sales = events.sales;

                            // 将消息发送给 content-script.js(最好后期发给skinport的tab)
                            sendMessageToContentScript({arr: sales, action: 'listed'})

                            // 处理饰品信息
                            // 这里可以调用处理函数来处理销售信息
                            // handleSales(sales);
                        }
                    }
                } catch (error) {
                    console.error("[WebSocket Error]:", error);
                }
            } else {
                console.log(receivedMessage);
            }
        };
    }
}

function initBuffOrderData() {
    const apiUrl = 'http://1.94.107.116:8081/hangKnife/base/buff/orderPrice';
    fetch(apiUrl)
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json(); // 返回一个Promise
        })
        .then(json => {
            console.log('init Buff Order Data done')
            buffOrder = json.data
        })
        .catch(error => {
            console.error('Fetch error:', error);
        });
}

// 发送数据给content-script.js
function sendMessageToContentScript(message) {
    chrome.tabs.query({}, function (tabs) {
        chrome.tabs.sendMessage(tabs[0].id, message);
    });
}

function reconnect() {
    if (!isConnected) {  // 只有在没有连接的情况下，才尝试重新连接
        setTimeout(() => {
            console.log('Attempting to reconnect...');
            connectWebSocket();
        }, 30 * 1000);  // 每30秒尝试一次
    }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
        case "getBuffOrder":
            sendResponse(buffOrder);
            break;
    }
});

// 在扩展启动时连接 WebSocket
connectWebSocket();
initBuffOrderData();


// background.js
function checkActiveTabUrl() {
    chrome.tabs.query({active: true, currentWindow: true}, function (tabs) {
        let activeTab = tabs[0];
        let tabUrl = activeTab.url;

        // Check if the URL is not skinport.com
        if (!tabUrl.includes("skinport.com")) {
            // Redirect to skinport.com
            sendMessageToContentScript({action: 'redirectSkinport'});
        }
    });
}

// Periodically check the active tab's URL (every 15 min)
setInterval(checkActiveTabUrl, 15 * 60 * 1000);
