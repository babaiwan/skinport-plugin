let socket;
importScripts('js/msgpack.min.js')
console.log('background.js loaded')

// 连接 WebSocket 的函数
async function connectWebSocket() {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        console.log('WebSocket 已经连接或正在连接中');
        return; // 防止重复连接
    }

    // 获取货币单位
    chrome.storage.local.get('currency', (result) => {
        let currency = result.currency;
        if (currency == null || currency == undefined) {
            return
        }

        socket = new WebSocket('wss://skinport.com/socket.io/?EIO=4&transport=websocket');
        sendMessageToContentScript({data: `WebSocket 尝试重连 货币单位:${currency}`, action: 'info'});
        socket.onopen = () => {
            console.log('WebSocket 已连接');
            chrome.storage.local.set({connectedWebSocket: true});
            chrome.runtime.sendMessage({action: 'connectWebSocket', value: true}, function (response) {
            });
            sendMessageToContentScript({data: 'WebSocket 已连接', action: 'info'});
        };
        socket.onclose = () => {
            console.log('WebSocket 已关闭');
            chrome.storage.local.set({connectedWebSocket: false});
            chrome.runtime.sendMessage({action: 'connectWebSocket', value: true}, function (response) {
            });
            sendMessageToContentScript({data: 'WebSocket 关闭', action: 'info'});
        };
        socket.onerror = (error) => {
            console.log('WebSocket 错误: ', error);
            socket.close();  // 强制关闭以重新连接
            chrome.storage.local.set({connectedWebSocket: false});
            chrome.runtime.sendMessage({action: 'connectWebSocket', value: true}, function (response) {
            });
            sendMessageToContentScript({data: 'WebSocket 异常', action: 'info'});
        };
        socket.onmessage = (event) => {
            const data = event.data;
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
                                    // 获取currency
                                    let csgo = {
                                        "type": 2,
                                        "data": [
                                            "saleFeedJoin",
                                            {
                                                "appid": 730,
                                                "currency": currency,
                                                "locale": "zh"
                                            }
                                        ],
                                        "options": {
                                            "compress": true
                                        },
                                        "nsp": "/"
                                    }
                                    let dota2 = {
                                        "type": 2,
                                        "data": [
                                            "saleFeedJoin",
                                            {
                                                "appid": 570,
                                                "currency": currency,
                                                "locale": "zh"
                                            }
                                        ],
                                        "options": {
                                            "compress": true
                                        },
                                        "nsp": "/"
                                    }
                                    let rust = {
                                        "type": 2,
                                        "data": [
                                            "saleFeedJoin",
                                            {
                                                "appid": 252490,
                                                "currency": currency,
                                                "locale": "zh"
                                            }
                                        ],
                                        "options": {
                                            "compress": true
                                        },
                                        "nsp": "/"
                                    }
                                    socket.send(msgpack.encode(csgo));
                                    // socket.send(msgpack.encode(dota2));
                                    // socket.send(msgpack.encode(rust))
                                    break;
                                case 'saleFeed':
                                    let dataInfo = dataArray[1]
                                    if (dataInfo.eventType === "listed") {
                                        const sales = dataInfo.sales

                                        sendMessageToContentScript({arr: sales, action: 'listed'});

                                        // 1. 从cache中取数据
                                        chrome.storage.local.get('cachedMessages', (result) => {
                                            let cachedMessages = result.cachedMessages || [];

                                            // 2. 拼接传过来的数据,并更新到cachedMessages
                                            sales.forEach(sale => {
                                                let message = `[${getFormattedCurrentTime()} ${formatterGameId(sale.appid)}]: ${sale.marketName}, 价格: ${(sale.salePrice / 100).toFixed(2)} ${sale.currency} ${sale.pattern == null ? '' : ', 图案: ' + sale.pattern} ${sale.wear == null ? '' : ', Wear: ' + (sale.wear).toFixed(5)}  `;
                                                if (sale.stickers.length != 0) {
                                                    message += "[贴纸]:"
                                                    for (sticker of sale.stickers) {
                                                        message += "Sticker | " + sticker.name + ", "
                                                    }
                                                }

                                                cachedMessages.push(message);
                                                if (cachedMessages.length >= 10) {
                                                    cachedMessages.shift()
                                                }
                                            });
                                            chrome.storage.local.set({cachedMessages: cachedMessages});

                                            // 发送给popup.js
                                            chrome.runtime.sendMessage({
                                                cachedMessages: cachedMessages,
                                                action: 'websocket'
                                            });
                                        })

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
                    console.error('[Protobuf 解码错误]:', error);
                }
            } else if (typeof data === 'string') {
                console.log(data)
                if (data.startsWith("0")) {
                    socket.send(decodeBase64ToBlob('g6R0eXBlAKRkYXRh1AAAo25zcKEv'))
                } else if (data.startsWith("2")) {
                    socket.send("3");
                }
            }
        };
    })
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

function formatterGameId(gameId) {
    switch (gameId) {
        case 252490:
            return 'Rust '
        case 570:
            return 'Dota2 '
        case 730:
            return 'Csgo2 '
        default:
            return '未知 '
    }
}

function getFormattedCurrentTime() {
    const now = new Date();

    // 获取年份、月份、日期、小时、分钟和秒
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0'); // 月份从 0 开始，需加 1
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    // 格式化为 "YYYY-MM-DD HH:MM:SS"
    const formattedTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

    return formattedTime;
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

function getStorageData(keys) {
    return new Promise((resolve, reject) => {
        chrome.storage.local.get(keys, (result) => {
            if (chrome.runtime.lastError) {
                reject(chrome.runtime.lastError);
            } else {
                resolve(result[keys]);
            }
        });
    });
}

// background.js
function checkActiveTabAndSocket() {
    console.log('check websocket status')
    sendMessageToContentScript({data: `Websocket 定时校验`, action: 'info'});
    Promise.all([
        getStorageData('activationCode'),
        getStorageData('connectedWebSocket')
    ]).then(([activationCode, connectedWebSocket]) => {
        if (activationCode) {
            const params = new URLSearchParams({
                authCode: activationCode,
                loginId: chrome.runtime.id
            }).toString();
            const apiUrl = 'https://www.hangknife.com/api/base/verifyAuthCode';
            fetch(`${apiUrl}?${params}`).then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json(); // 返回一个Promise
            }).then(json => {
                if (json.flag == 'T') {
                    // 校验websocket状态
                    sendMessageToContentScript({data: `当前授权码有效`, action: 'info'});
                    if (socket == null || socket.readyState !== WebSocket.OPEN || connectedWebSocket == false) {
                        connectWebSocket(); // 调用你的 WebSocket 连接函数
                    }
                    chrome.storage.local.set({isActivated: true})
                } else {
                    sendMessageToContentScript({data: `[${getFormattedCurrentTime()}]: 授权码无效`, action: 'info'});
                    overlay.style.display = 'flex';
                    content.style.display = 'none';
                    chrome.storage.local.set({isActivated: false})
                }
            }).catch(e => {
                sendMessageToContentScript({data: `[${getFormattedCurrentTime()}]: 校验失败`, action: 'info'});
                overlay.style.display = 'flex';
                content.style.display = 'none';
                chrome.storage.local.set({isActivated: false})
            })
        } else {
            sendMessageToContentScript({data: `[${getFormattedCurrentTime()}]: 授权码无效`, action: 'info'});
            overlay.style.display = 'flex';
            content.style.display = 'none';
            chrome.storage.local.set({isActivated: false})
        }
    })
}

function refreshOnTime() {
    console.log('定时刷新')
    // 校验是否打开着skinport/cart页面
    chrome.tabs.query({}, function (tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {action: 'refreshOnTime'});
    });
}

chrome.windows.onRemoved.addListener(() => {
    chrome.windows.getAll({}, (windows) => {
        if (windows.length === 0) {
            // 所有窗口都关闭了，可以在这里清理 WebSocket
            chrome.storage.local.set({connectedWebSocket: false});
            console.log("All Chrome windows closed. Disconnecting WebSocket...");
            // 如果你有全局 WebSocket 实例，可以直接关闭
            if (socket && socket.readyState === WebSocket.OPEN) {
                socket.close();
            }
        }
    });
});

// 检查 WebSocket 状态
// 监听定时器触发
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'webSocketStatusCheck') {
        checkActiveTabAndSocket();
    } else if (alarm.name === 'refreshOnTime') {
        refreshOnTime()
    }
});

// 初始化定时任务
chrome.runtime.onInstalled.addListener(() => {
    console.log("插件已安装，设置定时检测任务");
    // 校验websocket状态
    chrome.alarms.create("webSocketStatusCheck", {
        periodInMinutes: 10,
    });

    // 定时刷新
    // chrome.alarms.create("refreshOnTime", {
    //     periodInMinutes: 5,
    // })
});

// background.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
        case 'fillCvv':
            console.log('Received fillCvv request')
            console.log(message)
            chrome.scripting.executeScript({
                target: {tabId: sender.tab.id, allFrames: true},
                func: fillCvvField,
                args: [ message.value ] // pass "000" as CVV  ["000"]
            }, (injectionResults) => {
                // 执行完脚本后，将结果通过 sendResponse 返回给 content.js
                console.log(injectionResults)
                let injectSuccess = false
                for (let injectionResult of injectionResults){
                    if (injectionResult.result) {
                        injectSuccess = true
                        break
                    }
                }
                if (injectSuccess){
                    sendResponse({success: true, message: 'CVV filled successfully'});
                }else{
                    sendResponse({success: false, message: 'Fail to fill CVV'});
                }
            });
            return true;  // 表示我们需要异步响应)
        case 'activeAuthCode':
            let activationCode = message.activationCode

            const params = new URLSearchParams({
                authCode: activationCode,
                loginId: chrome.runtime.id
            }).toString();

            const apiUrl = 'https://www.hangknife.com/api/base/activeAuthCode';
            fetch(`${apiUrl}?${params}`).then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json(); // 返回一个Promise
            }).then(json => {
                if (json.flag == 'T') {
                    sendResponse({success: true});
                    connectWebSocket();
                    chrome.tabs.query({}, (tabs) => {
                        const targetUrl = 'https://skinport.com/zh/market?sort=date&order=desc';  // 设置重定向的目标 URL
                        chrome.tabs.update(tabs[0].id, {url: targetUrl})
                    });
                } else {
                    sendResponse({success: false, message: json.data});
                }
            }).catch(error => {
                sendResponse({success: false});
            });

            return true;
        case 'checkActiveTabAndSocket':
            checkActiveTabAndSocket(message.data)
            break;
    }
});

// function fillCvvField(cvvValue) {
//     const cvvInput = document.querySelector('input[id^="adyen-checkout-encryptedSecurityCode-"]')
//     if (cvvInput) {
//         cvvInput.focus({focusVisible:true})
//         document.execCommand('selectAll',false,null);
//         document.execCommand('insertText',false,cvvValue)
//         console.log('Prefill CVV:',cvvValue)
//         return true
//     }else{
//         return false
//     }
// }

function fillCvvField(cvvValue) {
    return new Promise((resolve, reject) => {
        if (document.getElementById('shiftTabField')) {
            // 把监听事件传入all iframe 创建 MutationObserver 来监听 DOM 变化
            const observer = new MutationObserver((mutationsList) => {
                for (const mutation of mutationsList) {
                    // 检查是否有新元素被添加到 DOM 中
                    if (mutation.type === 'childList') {
                        const cvvInput = document.querySelector('input[id^="adyen-checkout-encryptedSecurityCode-"]');
                        if (cvvInput) {
                            observer.disconnect(); // 停止监听

                            cvvInput.focus({focusVisible: true})
                            document.execCommand('selectAll', false, null);
                            document.execCommand('insertText', false, cvvValue)

                            resolve(true)
                        }
                    }
                }
            });

            // 配置 MutationObserver，监听子元素变化
            observer.observe(document.body, {childList: true, subtree: true});
        } else {
            reject(false)
        }
    })
}
