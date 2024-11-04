document.addEventListener('DOMContentLoaded', () => {
    const settingsTableBody = document.querySelector('#settingsTable tbody');
    loadSettings();

    chrome.runtime.onMessage.addListener((message) => {
        if (message.action === 'websocket') {
            displayMessages(message);
        }
    });

    function loadSettings() {
        chrome.storage.local.get(null, (data) => {
            settingsTableBody.innerHTML = ''; // 清空表格内容
            // 遍历所有设置并添加到表格中
            for (const values of data.settings) {
                const newRow = settingsTableBody.insertRow();
                newRow.insertCell(0).textContent = values.marketHashName || '';
                newRow.insertCell(1).textContent = values.paint_wear || '';
                newRow.insertCell(2).textContent = values.paint_index || '';
                newRow.insertCell(3).textContent = values.alert_price || '';
            }
        });
    }

    function displayMessages(message) {
        const messageContainer = document.getElementById('messageContainer');
        const currentMessages = messageContainer.getElementsByClassName('message');
        const sales = message.sales || [];

        sales.forEach(sale => {
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message';
            messageDiv.textContent = `${sale.marketName}, Price: ${(sale.salePrice / 100).toFixed(2)} ${sale.currency}, Pattern: ${sale.pattern}, Wear: ${sale.wear}`;
            messageContainer.appendChild(messageDiv);

            if (currentMessages.length >= 500) {
                messageContainer.removeChild(currentMessages[0]);
            }
        });
    }

    document.getElementById('saveSettingButton').addEventListener('click', () => {
        const marketHashName = document.getElementById('marketHashName').value.trim();
        const paintWear = document.getElementById('paint_wear').value.trim();
        const paintIndex = document.getElementById('paint_index').value.trim();
        const alertPrice = document.getElementById('alert_price').value.trim();

        const settings = {
            marketHashName,
            paint_wear: paintWear,
            paint_index: paintIndex,
            alert_price: alertPrice,
        };

        // 获取现有设置
        chrome.storage.local.get('settings', (data) => {
            const allSettings = data.settings || []; // 默认是一个数组
            allSettings.push(settings); // 添加新设置

            // 保存新的设置到 chrome.storage.local
            chrome.storage.local.set({ settings: allSettings }, () => {
                loadSettings(); // 重新加载设置表格
                clearInputs();
            });
        });
    });

    function clearInputs() {
        document.getElementById('marketHashName').value = '';
        document.getElementById('paint_wear').value = '';
        document.getElementById('paint_index').value = '';
        document.getElementById('alert_price').value = '';
    }
});
