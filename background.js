class BackgroundService {
    constructor() {
        this.socketURL = 'ws://43.132.121.184:8081/hangKnife/websocket';
        this.socketInstance = null;
        this.socketRetryMax = 5;
        this.socketRetry = 0;
    }

    init() {
        this.connectSocket();
        this.listenSocketEvent();
    }

    connectSocket() {
        if (this.socketInstance && this.socketInstance.readyState === WebSocket.OPEN) {
            this.socketInstance.close();
        }

        this.socketInstance = new WebSocket(this.socketURL);

        this.socketInstance.onerror = (error) => {
            this.socketRetry++;
            if (this.socketRetryMax < this.socketRetry) {
                this.socketInstance.close();
                alert(`已尝试连接${this.socketRetryMax}次，无法连接到socket服务，请排查服务是否可用`);
            } else {
                // Retry connecting
                setTimeout(() => {
                    this.connectSocket();
                }, 10 * 1000); // Retry after 3 seconds
            }
        };

        // 当连接建立时执行的操作
        this.socketInstance.onopen = function (event) {
            alert("WebSocket 连接已建立");
            this.socketRetry = 0; // Reset retry count upon successful connection
        }.bind(this);

        // 当连接关闭时执行的操作
        this.socketInstance.onclose = function (event) {
            // Retry connecting
            if (this.socketRetryMax < this.socketRetry) {
                alert("WebSocket 连接已关闭,10秒后尝试重连,已尝试:" + this.socketRetry + "次");
            } else {
                // Retry connecting
                this.socketRetry++;
                setTimeout(() => {
                    this.connectSocket();
                }, 10 * 1000); // Retry after 3 seconds
            }
        }.bind(this);
    }

    static emitMessageToSocketService(socketInstance, params = {}) {
        if (socketInstance && socketInstance.readyState === WebSocket.OPEN) {
            // 检查参数类型
            if (typeof params === 'string') {
                // 如果参数是字符类型，直接发送
                socketInstance.send(params);
            } else {
                // 如果参数不是字符类型，进行JSON序列化后发送
                socketInstance.send(JSON.stringify(params));
            }
        }
    }

    listenSocketEvent() {
        this.socketInstance.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.message === 'pong') {
                alert(event.data)
            }
            // alert("Message received:" + event.data)
            this.sendMessageToContentScript(msg, BackgroundService.emitMessageToSocketService);
        };
    }

    sendMessageToContentScript(message, callback) {
        const operateTabIndex = message.operateTabIndex || 0;
        chrome.tabs.query({index: operateTabIndex}, (tabs) => {
            const tabId = tabs[0].id;
            chrome.tabs.executeScript(tabId, {code: 'document.readyState'}, (result) => {
                if (result && result[0] === 'complete') {
                    chrome.tabs.sendMessage(tabId, message, (response) => {
                        console.log(response)
                        // if (callback) callback(this.socketInstance, response);   // 发送消息回server
                    });
                } else {
                    console.log('Tab is not ready yet.');
                }
            });
        });
    }
}

const backgroundService = new BackgroundService();
backgroundService.init();

// 监听标签页更新事件
chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
    // 检查标签页是否已经加载完成
    if (tab.url && tab.url.includes("https://skinport.com/zh/cart")) {
        // 在此处添加您的逻辑，例如发送消息给内容脚本或执行其他操作
        if (changeInfo.status !== undefined && changeInfo.status === 'complete') {
            // 发送消息给标签页
            chrome.tabs.sendMessage(tabId, {"event": "createOrder"}, (response) => {
            });
        }
    }
});

// Background Script 监听其他js发送过来的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // 可以在这里处理收到的消息，比如向 WebSocket 服务器发送消息
    // 如果需要的话，可以调用 sendResponse() 来回复消息给发送方
    BackgroundService.emitMessageToSocketService(backgroundService.socketInstance, message)
});

