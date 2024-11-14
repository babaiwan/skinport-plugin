let socket;
let isConnected = false;  // 跟踪连接状态
let savedData = {}
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'saveData') {
        savedData = message.data;

        // 通知 content.js 数据已更新
        notifyContentScripts(savedData);

    } else if (message.action === 'getData') {
        sendResponse(savedData);  // 返回保存的数据
    }
});

function connectWebSocket() {
    console.log('尝试连接到Websocket')
    chrome.runtime.sendMessage({text: '尝试连接到Websocket', action: 'websocket'});

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        socket = new WebSocket('wss://skinport.com/socket.io/?EIO=4&transport=websocket');
        socket.onopen = () => {
            console.log('WebSocket connected');
            isConnected = true;  // 连接成功，更新状态

            // 发送消息到 popup.js
            chrome.runtime.sendMessage({text: 'Websocket连接成功', action: 'websocket'});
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
            // console.log(receivedMessage)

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

                            // 将消息发送给 content-script.js(最好后期发给skinport的tab)
                            sendMessageToContentScript({arr: events.sales, action: 'listed'})

                            // 发送消息给 popup.js
                            chrome.runtime.sendMessage({sales: events.sales, action: 'websocket'});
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

// 通知所有活动标签页的 content.js 刷新数据
function notifyContentScripts(data) {
    chrome.storage.local.set({ savedData: savedData });

    // 刷新所有标签页,加载content.js
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        tabs.forEach((tab) => {
            chrome.tabs.reload(tab.id);
        });
    });
}

// 发送数据给content-script.js
function sendMessageToContentScript(message) {
    chrome.tabs.query({}, function (tabs) {
        if (tabs.length === 0) {
            console.log("No tabs found.");
            return;
        }

        tabs.forEach((tab) => {
            chrome.tabs.sendMessage(tab.id, message);
        });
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

// 在扩展启动时连接 WebSocket
connectWebSocket();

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
