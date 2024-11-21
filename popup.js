document.addEventListener('DOMContentLoaded', () => {
    const settingsTable = document.getElementById('settingsTable').getElementsByTagName('tbody')[0];
    const getOrderDataButton = document.getElementById('getOrderData');
    const pageContainer = document.getElementById("pageContainer");

    let currentPage = 1;
    const pageSize = 5; // 每页显示的行数
    const maxPageButtons = 5; // 最大显示的页码按钮数量

    chrome.runtime.onMessage.addListener((message) => {
        if (message.action === 'websocket') {
            let cachedMessages = []

            // 1. 从cache中取数据
            chrome.storage.local.get('messageCache', (result) => {
                cachedMessages = result.messageCache || [];
            })
            // 2. 拼接传过来的数据,并更新到cachedMessages
            let sales = message.sales
            sales.forEach(sale => {
                const message = `${getFormattedCurrentTime()} ${sale.marketName}, Price: ${(sale.salePrice / 100).toFixed(2)} ${sale.currency}, Pattern: ${sale.pattern}, Wear: ${sale.wear}`;
                cachedMessages.push(message);
            });
            chrome.storage.local.set({cachedMessages: cachedMessages});

            displayMessages(cachedMessages);
        }
    });

    chrome.storage.local.get('cachedMessages', (result) => {
        let cachedMessages = result.cachedMessages || [];
        displayMessages(cachedMessages);
    });

    chrome.storage.local.get('savedData', (result) => {
        let response = result.savedData;
        if (response) {
            displayPage(response, currentPage);
            addPaginationControls(response);
        }else{
            loadOrderData()
        }
    });

    // 显示当前WebScoket连接情况
    chrome.storage.local.get('connectedWebSocket', (result) => {
        const connectedWebSocket = result.connectedWebSocket;
        const websocketText = connectedWebSocket ? '已连接' : '未连接';
        const webSocketStatusElement = document.getElementById('webSocketStatus');
        webSocketStatusElement.textContent = `WebSocket 状态: ${websocketText}`;
    });

    // 恢复 switch 开关状态
    chrome.storage.local.get('enableFeature', (data) => {
        const enableFeatureSwitch = document.getElementById('enableFeature');
        enableFeatureSwitch.checked = data.enableFeature || false;
    });

    // 渲染邮箱地址
    chrome.storage.local.get('email', (data) => {
        const emailInput = document.getElementById('emailInput');
        emailInput.value = data.email || ''; // 默认值为空
    });

    // 监听 switch 开关的变化
    document.getElementById('enableFeature').addEventListener('change', (event) => {
        const enableFeature = event.target.checked;
        chrome.storage.local.set({enableFeature: enableFeature});
    });

    // 监听邮箱地址输入框的变化
    document.getElementById('emailInput').addEventListener('input', (event) => {
        const email = event.target.value;
        chrome.storage.local.set({email: email});
    });

    getOrderDataButton.addEventListener('click', async () => {
        try {
            loadOrderData()
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    });

    // 求购数据
    function loadOrderData(){
        fetch('https://www.hangknife.com/api/base/buff/orderPrice').then(function(response){
            return response.json()
        }).then(function (res){
            // 缓存
            chrome.storage.local.set({savedData: res.data});

            // 分页显示数据
            displayPage(res.data, currentPage);

            // 添加分页按钮
            addPaginationControls(res.data);
        })
    }

    function displayMessages(cachedMessages) {
        const messageContainer = document.getElementById('messageContainer');

        // 渲染消息
        messageContainer.innerHTML = ''; // 清空现有消息
        cachedMessages.forEach((message, index) => {
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message';
            messageDiv.textContent = message;
            messageContainer.appendChild(messageDiv);
        });
    }

    function displayPage(dataMap, page) {
        settingsTable.innerHTML = ''; // 清空现有数据
        const entries = Object.entries(dataMap);
        const start = (page - 1) * pageSize;
        const end = start + pageSize;
        const pageEntries = entries.slice(start, end);

        pageEntries.forEach(([key, value]) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${key}</td>
                <td>${value}</td>
            `;
            settingsTable.appendChild(row);
        });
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

    function addPaginationControls(dataMap) {
        const totalPages = Math.ceil(Object.keys(dataMap).length / pageSize);
        const paginationContainer = document.createElement('div');
        paginationContainer.className = 'pagination';
        paginationContainer.innerHTML = ''; // 清空现有分页

        // 创建 "上一页" 按钮
        const prevButton = document.createElement('button');
        prevButton.textContent = '上一页';
        prevButton.disabled = currentPage === 1;
        prevButton.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                displayPage(dataMap, currentPage);
                updatePaginationControls(dataMap);
            }
        });
        paginationContainer.appendChild(prevButton);

        // 添加页码按钮
        const startPage = Math.max(1, currentPage - Math.floor(maxPageButtons / 2));
        const endPage = Math.min(totalPages, startPage + maxPageButtons - 1);

        for (let i = startPage; i <= endPage; i++) {
            const button = document.createElement('button');
            button.textContent = i;
            button.className = i === currentPage ? 'active' : '';
            button.addEventListener('click', () => {
                currentPage = i;
                displayPage(dataMap, currentPage);
                updatePaginationControls(dataMap);
            });
            paginationContainer.appendChild(button);
        }

        // 创建 "下一页" 按钮
        const nextButton = document.createElement('button');
        nextButton.textContent = '下一页';
        nextButton.disabled = currentPage === totalPages;
        nextButton.addEventListener('click', () => {
            if (currentPage < totalPages) {
                currentPage++;
                displayPage(dataMap, currentPage);
                updatePaginationControls(dataMap);
            }
        });
        paginationContainer.appendChild(nextButton);

        // 清空旧的分页按钮并添加新的分页容器
        pageContainer.innerHTML = '';
        pageContainer.appendChild(paginationContainer);
    }

    function updatePaginationControls(dataMap) {
        addPaginationControls(dataMap);
    }
});
