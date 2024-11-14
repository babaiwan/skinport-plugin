document.addEventListener('DOMContentLoaded', () => {
    const settingsTable = document.getElementById('settingsTable').getElementsByTagName('tbody')[0];
    const getOrderDataButton = document.getElementById('getOrderData');
    const connectWebSocketButton = document.getElementById('connectWebSocket')
    const pageContainer = document.getElementById("pageContainer")

    let currentPage = 1;
    const pageSize = 5; // 每页显示的行数
    const maxPageButtons = 5; // 最大显示的页码按钮数量

    chrome.storage.local.get('savedData', (result) => {
        console.log('load saved Data to popup')
        let response = result.savedData
        displayPage(response, currentPage);
        addPaginationControls(response);
    });


    chrome.runtime.onMessage.addListener((message) => {
        if (message.action === 'websocket') {
            displayMessages(message);
        }
    });

    getOrderDataButton.addEventListener('click', async () => {
        try {
            const response = await fetch('https://www.hangknife.com/api/base/buff/orderPrice'); // 使用你的接口URL
            await response.json().then(response=>{
                let dataMap = response.data

                // 将数据传递到 background.js
                chrome.runtime.sendMessage({ action: 'saveData', data: dataMap });

                // 分页显示数据
                displayPage(dataMap, currentPage);

                // 添加分页按钮
                addPaginationControls(dataMap);
            })


        } catch (error) {
            console.error('Error fetching data:', error);
        }
    });

    function displayMessages(message) {
        const messageContainer = document.getElementById('messageContainer');
        const currentMessages = messageContainer.getElementsByClassName('message');
        const sales = message.sales || [];

        sales.forEach(sale => {
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message';
            messageDiv.textContent = `${sale.marketName}, Price: ${(sale.salePrice / 100).toFixed(2)} ${sale.currency}, Pattern: ${sale.pattern}, Wear: ${sale.wear}`;
            messageContainer.appendChild(messageDiv);

            if (currentMessages.length >= 10) {
                messageContainer.removeChild(currentMessages[0]);
            }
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
