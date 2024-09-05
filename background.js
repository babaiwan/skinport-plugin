let socket;
let buffOrder;
let reconnectInterval = 120 * 1000; // 重连间隔时间，单位毫秒
let maxReconnectAttempts = 10; // 最大重连次数

function connectWebSocket() {
    sendMessageToContentScript({message: '尝试连接到Websocket'})

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        socket = new WebSocket('wss://skinport.com/socket.io/?EIO=4&transport=websocket');
        socket.onopen = () => {
            sendMessageToContentScript({message: 'Connected to WebSocket'})
        };
        socket.onclose = () => {
            sendMessageToContentScript({message: 'WebSocket connection closed'})
        };
        socket.onerror = (error) => {
            sendMessageToContentScript({message: 'WebSocket error:', error})
        };
        socket.onmessage = (event) => {
            const receivedMessage = event.data;
            sendMessageToContentScript({message:receivedMessage})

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
        .then(data => {
            buffOrder = data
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
    if (maxReconnectAttempts > 0) {
        setTimeout(() => {
            maxReconnectAttempts--;
            sendMessageToContentScript({message: `Attempting to reconnect. Attempts left: ${maxReconnectAttempts}`});
            connectWebSocket();
        }, reconnectInterval);
    } else {
        sendMessageToContentScript({message: 'Max reconnect attempts reached. Please refresh the page.'});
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
// connectWebSocket();
// initBuffOrderData();
