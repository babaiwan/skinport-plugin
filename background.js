let socket;
importScripts('js/msgpack.min.js')
console.log('background.js loaded')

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
            sendMessageToContentScript({data: 'Websocket connected', action: 'info'});
        };
        socket.onclose = () => {
            console.log('WebSocket closed');
            sendMessageToContentScript({data: 'Websocket closed', action: 'info'});
        };
        socket.onerror = (error) => {
            console.log('WebSocket error: ', error);
            socket.close();       // 强制关闭以重新连接
            sendMessageToContentScript({data: 'Websocket error', action: 'info'});
        };
        socket.onmessage = (event) => {
            const data = event.data;

            // 如果消息是二进制数据
            if (data instanceof Blob) {
                try {
                    blobToArrayBuffer(data).then(arrayBuffer => {
                        const decodedMessage = msgpack.decode(new Uint8Array(arrayBuffer)); // 解码为原始对象
                        console.log(decodedMessage); // 打印解析结果
                        const dataArray = decodedMessage.data
                        if (dataArray != undefined && dataArray instanceof Array) {
                            let dataType = dataArray[0]
                            switch (dataType) {
                                case 'steamStatusUpdated':
                                    socket.send(decodeBase64ToBlob("hKR0eXBlAqRkYXRhkqxzYWxlRmVlZEpvaW6DpWFwcGlkzQLaqGN1cnJlbmN5o0NOWaZsb2NhbGWieminb3B0aW9uc4GoY29tcHJlc3PDo25zcKEv")); // csgo
                                    socket.send(decodeBase64ToBlob("hKR0eXBlAqRkYXRhkqxzYWxlRmVlZEpvaW6DpWFwcGlkzQI6qGN1cnJlbmN5o0NOWaZsb2NhbGWieminb3B0aW9uc4GoY29tcHJlc3PDo25zcKEv")); // dota2
                                    break;
                                case 'saleFeed':
                                    let dataInfo = dataArray[1]
                                    if (dataInfo.eventType === "listed") {
                                        const sales = dataInfo.sales
                                        // 将消息发送给 content-script.js
                                        sendMessageToContentScript({arr: sales, action: 'listed'});

                                        // 发送消息给 popup.js
                                        chrome.runtime.sendMessage({sales: sales, action: 'websocket'});
                                    } else if (dataInfo.eventType === 'sold') {
                                        // do nothing
                                    }
                                    break;
                                default:
                                    break;
                            }

                        }
                    })
                } catch (error) {
                    console.error('[Protobuf Decoding Error]:', error);
                }
            } else if (typeof data === 'string') {
                console.log(data)
                // 处理文本消息
                if (data.startsWith("0")) {
                    socket.send(decodeBase64ToBlob('g6R0eXBlAKRkYXRh1AAAo25zcKEv'))
                } else if (data.startsWith("2")) {
                    socket.send("3");
                }
            }
        };
    } else {
        console.log('已经连接至WebSocket')
    }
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

function blobToArrayBuffer(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result); // 成功读取 ArrayBuffer
        reader.onerror = () => reject(reader.error); // 处理错误
        reader.readAsArrayBuffer(blob); // 将 Blob 读取为 ArrayBuffer
    });
}

// 将 Base64 字符串解码为 Blob
function decodeBase64ToBlob(base64) {
    const binaryData = atob(base64); // 解码为普通字符串
    const byteArray = new Uint8Array(binaryData.length); // 创建字节数组
    for (let i = 0; i < binaryData.length; i++) {
        byteArray[i] = binaryData.charCodeAt(i); // 填充字节数组
    }
    return new Blob([byteArray]); // 创建 Blob 对象
}

function base64ToBytes(base64) {
    // 解码 Base64 为字符串
    const binaryString = atob(base64);
    // 创建 Uint8Array
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

function reconnect() {
    setTimeout(() => {
        console.log('Attempting to reconnect...');
        connectWebSocket();
    }, 30 * 1000);  // 每30秒尝试一次
}

// background.js
function checkActiveTabAndSocket() {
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
setInterval(checkActiveTabAndSocket, 5 * 60 * 1000);
