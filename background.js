let socket;
let isConnected = false;  // 跟踪连接状态
importScripts('./protobuf.min.js'); // Chrome 插件需要用 importScripts 加载外部文件

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'saveData') {
        chrome.storage.local.set({savedData: message.data});
    } else if (message.action === 'connectWebSocket') {
        connectWebSocket()
    }
});

// 在扩展启动时连接 WebSocket
connectWebSocket();

function connectWebSocket() {
    console.log('尝试连接到Websocket')
    chrome.runtime.sendMessage({text: '尝试连接到Websocket', action: 'websocket'});

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        socket = new WebSocket('wss://skinport.com/socket.io/?EIO=4&transport=websocket');
        socket.onopen = () => {
            console.log('WebSocket connected');
            // 发送消息到 popup.js
            chrome.runtime.sendMessage({text: 'Websocket连接成功', action: 'websocket'});

            // 加载 .proto 文件
            fetchProtoFile()
                .then(protoText => {
                    console.log('protoText:')
                    console.log(protoText)
                    // 将 proto 文本解析成 Root
                    const root = protobuf.Root.fromJSON(protoText);
                    console.log('root')
                    console.log(root)
                    const SaleFeedJoin = root.lookupType('SaleFeedJoin');

                    // 创建 SaleFeedJoin 消息对象
                    const saleFeedJoinMessage = SaleFeedJoin.create({
                        appid: '730',
                        currency: 'CNY',
                        locale: 'zh'
                    });

                    // 编码为二进制格式
                    const buffer = SaleFeedJoin.encode(saleFeedJoinMessage).finish();
                    console.log('发送二进制数据:', buffer);

                    // 发送二进制数据
                    socket.send(buffer);
                })
                .catch(err => {
                    console.error('加载.proto文件失败', err);
                });
        };
        socket.onclose = () => {
            console.log('WebSocket closed');
        };
        socket.onerror = (error) => {
            console.log('WebSocket error: ', error);
            socket.close();       // 强制关闭以重新连接
        };
        socket.onmessage = (event) => {
            const data = event.data;

            // 如果消息是二进制数据
            if (data instanceof ArrayBuffer) {
                try {
                    // const decodedMessage = protobuf.SaleFeed.decode(new Uint8Array(data));
                    console.log('Decoded Protobuf message:', new Uint8Array(data));
                    debugger
                    // if (decodedMessage.eventType === "listed") {
                    //     const sales = decodedMessage.sales;
                    //
                    //     // 将消息发送给 content-script.js
                    //     sendMessageToContentScript({ arr: sales, action: 'listed' });
                    //
                    //     // 发送消息给 popup.js
                    //     chrome.runtime.sendMessage({ sales: sales, action: 'websocket' });
                    // }
                } catch (error) {
                    console.error('[Protobuf Decoding Error]:', error);
                }
            } else if (typeof data === 'string') {
                // 处理文本消息
                if (data.startsWith("2")) {
                    socket.send("3");
                } else {
                    console.log(data);
                }
            }
        };
    } else {
        console.log('已经连接至WebSocket')
    }
}

function fetchProtoFile() {
    // 使用 chrome.runtime.getURL 获取 proto 文件的 URL
    const protoUrl = chrome.runtime.getURL('assets/SaleFeedJoin.proto');
    return fetch(protoUrl)
        .then(response => response.text()) // 获取文件内容
        .then(text => {
            return text; // 返回加载的文本
        })
        .catch(error => {
            console.error("加载 proto 文件失败", error);
            throw error;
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
    setTimeout(() => {
        console.log('Attempting to reconnect...');
        connectWebSocket();
    }, 30 * 1000);  // 每30秒尝试一次
}

// background.js
function checkActiveTabAndSocket() {
    console.log('checkActiveTabAndSocket')
    console.log(socket)

    chrome.tabs.query({}, function (tabs) {
        // 每分钟校验是否打开着skinport/cart页面
        let haveSkinport = false
        tabs.forEach(tab => {
            if (tab.url.includes("skinport.com")) {
                haveSkinport = true
            }
        })
        // 如果没有打开着skinport 把第一个页面打开
        if (!haveSkinport) {
            chrome.tabs.sendMessage(tabs[0].id, {action: 'redirectSkinport'});
        }
    });
}

// Periodically check the active tab's URL (every 1 min)
setInterval(checkActiveTabAndSocket, 1 * 60 * 1000);
