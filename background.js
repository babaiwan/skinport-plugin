class BackgroundService {
    constructor() {
        this.socketURL = 'ws://1.94.107.116:8081/hangKnife/websocket';
        this.socketInstance = null;
        this.socketRetryMax = 5;
        this.socketRetry = 0;
    }

    init() {
        console.log('background.js');
        this.connectSocket();
        this.listenSocketEvent();
    }

    connectSocket() {
        if (this.socketInstance && this.socketInstance.readyState === WebSocket.OPEN) {
            this.socketInstance.close();
        }

        this.socketInstance = new WebSocket(this.socketURL);
        console.log("WebSocket建立连接");

        this.socketInstance.onerror = (error) => {
            console.log('Socket error:', error);
            this.socketRetry++;
            if (this.socketRetryMax < this.socketRetry) {
                this.socketInstance.close();
                alert(`已尝试连接${this.socketRetryMax}次，无法连接到socket服务，请排查服务是否可用`);
            }
        };

        // 当连接建立时执行的操作
        this.socketInstance.onopen = function (event) {
            console.log("WebSocket 连接已建立");
        };

// 当连接关闭时执行的操作
        this.socketInstance.onclose = function (event) {
            console.log("WebSocket 连接已关闭");
        };
    }

    static emitMessageToSocketService(socketInstance, params = {}) {
        if (socketInstance && socketInstance.readyState === WebSocket.OPEN) {
            socketInstance.send(JSON.stringify(params));
        }
    }

    listenSocketEvent() {
        this.socketInstance.onmessage = (event) => {
            const msg = JSON.parse(event.data);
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
                        if (callback) callback(this.socketInstance, response);
                    });
                } else {
                    console.log('Tab is not ready yet.');
                }
            });
        });
    }
}

// 监听标签页更新事件
chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
    // 检查标签页是否已经加载完成
    if (tab.url && tab.url.includes("https://skinport.com/zh/cart")) {
        // 在此处添加您的逻辑，例如发送消息给内容脚本或执行其他操作
        if (changeInfo.status !== undefined && changeInfo.status === 'complete') {
            // 发送消息给标签页
            chrome.tabs.sendMessage(tabId, {"event": "createOrder"}, (response) => {
                // 处理消息发送后的回调函数
                if (chrome.runtime.lastError) {
                    alert(chrome.runtime.lastError.message); // 打印错误信息
                }
            });
        }
    }
});



const app = new BackgroundService();
app.init();

