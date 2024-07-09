let socket;

function connectWebSocket() {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
        socket = new WebSocket('wss://skinport.com/socket.io/?EIO=4&transport=websocket');
        socket.onopen = () => {
            // 可以在这里添加重连逻辑
            chrome.tabs.query({active:true}, function(tabs) {
                if (tabs.length > 0) {
                    chrome.tabs.sendMessage(tabs[0].id, { message: 'Connected to WebSocket' });
                } else {
                    console.log("没有找到当前激活的标签页。");
                }
            });
        };
        socket.onclose = () => {
            // 可以在这里添加重连逻辑
            chrome.tabs.query({active:true}, function(tabs) {
                if (tabs.length > 0) {
                    chrome.tabs.sendMessage(tabs[0].id, { message: 'WebSocket connection closed' });
                } else {
                    console.log("没有找到当前激活的标签页。");
                }
            });
        };
        socket.onerror = (error) => {
            // 可以在这里添加错误处理逻辑
            chrome.tabs.query({active:true}, function(tabs) {
                if (tabs.length > 0) {
                    chrome.tabs.sendMessage(tabs[0].id, { message: 'WebSocket error:', error });
                } else {
                    console.log("没有找到当前激活的标签页。");
                }
            });
        };
        socket.onmessage = (event) => {
            const receivedMessage = event.data;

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
                            chrome.tabs.query({}, function(tabs) {
                                if (tabs.length > 0) {
                                    chrome.tabs.sendMessage(tabs[0].id, {arr:sales,action:'listed'});
                                } else {
                                    console.log("没有找到当前激活的标签页。");
                                }
                            });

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

// 在扩展启动时连接 WebSocket
connectWebSocket();
