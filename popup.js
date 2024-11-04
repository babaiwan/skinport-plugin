document.addEventListener('DOMContentLoaded', () => {
    const settingsTableBody = document.querySelector('#settingsTable tbody');
    loadSettings();

    // 只在DOMContentLoaded中注册一次
    chrome.runtime.onMessage.addListener((message) => {
        if (message.action === 'websocket') {
            displayMessages(message);
        }
    });

    function loadSettings() {
        chrome.storage.local.get(null, (items) => {
            Object.entries(items).forEach(([key, value]) => addSettingToTable(key, value));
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

            // 如果当前消息数量超过 500，则移除最旧的消息
            if (currentMessages.length >= 500) {
                messageContainer.removeChild(currentMessages[0]);
            }
        });
    }

    document.getElementById('saveSettingButton').addEventListener('click', () => {
        const settings = {
            'Market Hash Name': document.getElementById('marketHashName').value,
            'Paint Wear': document.getElementById('paint_wear').value,
            'Paint Index': document.getElementById('paint_index').value,
            'Alert Price': document.getElementById('alert_price').value,
        };

        // 保存设置到表格并 chrome.storage.local
        for (const [key, value] of Object.entries(settings)) {
            addSettingToTable(key, value);
        }
        chrome.storage.local.set(settings, clearInputs);
    });

    function clearInputs() {
        document.getElementById('marketHashName').value = '';
        document.getElementById('paint_wear').value = '';
        document.getElementById('paint_index').value = '';
        document.getElementById('alert_price').value = '';
    }

    function addSettingToTable(key, value) {
        const newRow = settingsTableBody.insertRow();
        newRow.insertCell(0).textContent = key;
        newRow.insertCell(1).textContent = value;
    }
});
