document.addEventListener('DOMContentLoaded', () => {
    const settingsTable = document.getElementById('settingsTable').getElementsByTagName('tbody')[0];
    const pageContainer = document.getElementById("pageContainer");

    const overlay = document.getElementById('overlay');
    const content = document.getElementById('content');
    const activateBtn = document.getElementById('activateBtn');
    const activationCodeInput = document.getElementById('activationCode');

    let currentPage = 1;
    const pageSize = 4;
    const maxPageButtons = 5;

    // 每次打开插件 刷新csrf
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tabId = tabs[0].id;

        // 向 content-script 发送消息
        chrome.tabs.sendMessage(tabId, { action: 'reloadCsrfAndCurrency' }, (response) => {
            // 处理 content-script 返回的回调
            if (response && response.data) {
                console.log('Received currency:', response);
            } else {
                console.log('No data received from content script');
            }
        });
    });

    // 检查插件是否已激活 授权码是否已过期
    chrome.storage.local.get('isActivated', function (result) {
        // 校验授权码是否有效
        chrome.storage.local.get('activationCode', (result) => {
            let activationCode = result.activationCode || '';
            if (activationCode !== '') {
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
                        overlay.style.display = 'none';
                        content.style.display = 'block';
                        chrome.storage.local.set({isActivated: true})
                    } else {
                        overlay.style.display = 'flex';
                        content.style.display = 'none';
                        chrome.storage.local.set({isActivated: false})
                    }
                })
            } else {
                // 未激活，显示蒙版
                chrome.storage.local.set({isActivated: false})
                overlay.style.display = 'flex';
                content.style.display = 'none';
            }
        });
    });

    // 激活按钮点击事件
    activateBtn.addEventListener('click', function () {
        const activationCode = activationCodeInput.value;
        chrome.storage.local.set({activationCode: activationCode});

        chrome.runtime.sendMessage({
            type: 'activeAuthCode',
            activationCode: activationCode
        }, (response) => {
            if (response.success) {
                chrome.storage.local.set({isActivated: true}, function () {
                    loadOrderData()
                    overlay.style.display = 'none';
                    content.style.display = 'block';
                    alert("激活成功！");
                });
            } else {
                alert("激活失败！" + response.message);
            }
        });
    });


    chrome.runtime.onMessage.addListener((message) => {
        if (message.action === 'websocket') {
            displayMessages(message.cachedMessages);
        } else if (message.action === 'connectWebSocket') {
            const websocketText = message.value ? '已连接' : '未连接';
            const webSocketStatusElement = document.getElementById('webSocketStatus');
            webSocketStatusElement.textContent = `WebSocket 状态: ${websocketText}`;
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
        }
    });

    chrome.storage.local.get('connectedWebSocket', (result) => {
        const connectedWebSocket = result.connectedWebSocket;
        const websocketText = connectedWebSocket ? '已连接' : '未连接';
        const webSocketStatusElement = document.getElementById('webSocketStatus');
        webSocketStatusElement.textContent = `WebSocket 状态: ${websocketText}`;
    });

    chrome.storage.local.get('enableFeature', (data) => {
        const enableFeatureSwitch = document.getElementById('enableFeature');
        enableFeatureSwitch.checked = data.enableFeature;
    });

    chrome.storage.local.get('email', (data) => {
        const emailInput = document.getElementById('emailInput');
        emailInput.value = data.email || '';
    });

    chrome.storage.local.get('profitRate', (result) => {
        const profitRateInput = document.getElementById('profitRate');
        profitRateInput.value = result.profitRate || 1;
    });

    chrome.storage.local.get('minAddCartPrice', (result) => {
        const minAddCartPrice = document.getElementById('minAddCartPrice');
        minAddCartPrice.value = result.minAddCartPrice || 0;
    });

    document.getElementById('enableFeature').addEventListener('change', (event) => {
        const enableFeature = event.target.checked;
        chrome.storage.local.set({enableFeature: enableFeature});
    });

    document.getElementById('emailInput').addEventListener('input', (event) => {
        const email = event.target.value;
        chrome.storage.local.set({email: email});
    });

    document.getElementById('profitRate').addEventListener('input', (event) => {
        const profitRate = event.target.value;
        chrome.storage.local.set({profitRate: profitRate});

        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action':'updateProfitRate',value:profitRate});
            });
        });

    });

    document.getElementById('minAddCartPrice').addEventListener('input', (event) => {
        const minAddCartPrice = event.target.value;
        chrome.storage.local.set({minAddCartPrice: minAddCartPrice});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action':'updateMinAddCartPrice',value:minAddCartPrice});
            });
        });
    });

    document.getElementById('reloadOrder').addEventListener('click',()=>{
        loadOrderData()
    })

    document.getElementById('exportOrderData').addEventListener('click',()=>{
        exportAlertData()
    })

    // 绑定按钮事件
    document.getElementById('importOrderData').addEventListener('click', function() {
        importAlertData();
    });

    // 监听搜索按钮点击事件
    document.getElementById('searchButton').addEventListener('click', () => {
        const searchTerm = document.getElementById('searchInput').value.trim().toLowerCase(); // 获取用户输入的搜索关键词
        chrome.storage.local.get('savedData', (result) => {
            let savedData = result.savedData;
            if (searchTerm) {
                const filteredData = Object.entries(savedData).filter(([key, value]) => {
                    return key.toLowerCase().includes(searchTerm); // 根据键进行搜索（忽略大小写）
                });
                const filteredDataMap = Object.fromEntries(filteredData); // 转回对象格式
                displayPage(filteredDataMap, 1); // 显示第一页的结果
                addPaginationControls(filteredDataMap); // 更新分页
            } else {
                displayPage(savedData, 1); // 如果搜索框为空，则显示所有数据
                addPaginationControls(savedData);
            }
        });
    });

    async function loadOrderData() {
        fetch('https://www.hangknife.com/api/base/buff/orderPrice').then(function (response) {
            return response.json();
        }).then(function (res) {
            if (res.flag == 'T') {
                chrome.storage.local.set({savedData: res.data});
                displayPage(res.data, currentPage);
                addPaginationControls(res.data);

                chrome.tabs.query({}, (tabs) => {
                    const targetUrl = 'https://skinport.com/zh/cart';  // 设置重定向的目标 URL
                    chrome.tabs.update(tabs[0].id, {url: targetUrl})
                });
            } else {
                showAutoDisappearPopup("加载求购数据失败!", 3 * 1000)
            }
        });
    }

    function displayMessages(cachedMessages) {
        const messageContainer = document.getElementById('messageContainer');
        cachedMessages.forEach((message) => {
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message';
            messageDiv.textContent = message;
            messageContainer.appendChild(messageDiv);
        });
    }

    function displayPage(dataMap, page) {
        settingsTable.innerHTML = '';
        const entries = Object.entries(dataMap);
        const start = (page - 1) * pageSize;
        const end = start + pageSize;
        const pageEntries = entries.slice(start, end);

        pageEntries.forEach(([key, value]) => {
            const row = document.createElement('tr');

            row.innerHTML = `
            <td class="marketHashName">${key}</td>
            <td class="price">${value}</td>
            <td>
                <button class="editBtn">编辑</button>
                <button class="saveBtn" style="display: none;">保存</button>
                <button class="deleteBtn">删除</button>
            </td>
        `;

            const editButton = row.querySelector('.editBtn');
            const saveButton = row.querySelector('.saveBtn');
            const priceCell = row.querySelector('.price');
            const marketHashNameCell = row.querySelector('.marketHashName');

            // 编辑按钮点击事件
            editButton.addEventListener('click', () => {
                const currentPrice = priceCell.textContent;

                // 显示输入框来编辑价格
                priceCell.innerHTML = `<input style="width: 105px" type="text" value="${currentPrice}">`;

                // 隐藏编辑按钮，显示保存按钮
                editButton.style.display = 'none';
                saveButton.style.display = 'inline-block'; // 显示保存按钮
            });

            // 保存按钮点击事件
            saveButton.addEventListener('click', () => {
                const newPrice = priceCell.querySelector('input').value;

                // 更新价格单元格的内容
                priceCell.textContent = newPrice;

                const marketHashName = marketHashNameCell.textContent

                // 更新保存的数据
                updateSavedData(marketHashName, newPrice);

                dataMap[marketHashName] = newPrice

                // 隐藏保存按钮，显示编辑按钮
                editButton.style.display = 'inline-block';
                saveButton.style.display = 'none';

                addPaginationControls(dataMap); // 更新分页
            });

            // 删除按钮点击事件
            row.querySelector('.deleteBtn').addEventListener('click', () => {
                const marketHashName = row.querySelector('.marketHashName').textContent;
                settingsTable.removeChild(row);
                deleteSavedData(marketHashName);
            });

            settingsTable.appendChild(row);
        });
    }

    function updateSavedData(marketHashName, price) {
        chrome.storage.local.get('savedData', (result) => {
            let savedData = result.savedData || {};
            savedData[marketHashName] = price;
            chrome.storage.local.set({savedData: savedData});
        });
    }

    function exportAlertData() {
        chrome.storage.local.get('savedData', (result) => {
            let data = result.savedData || {};

            // 转换为适合 Excel 的格式
            const formattedData = Object.entries(data).map(([name, price]) => ([name, price]));  // 生成数组而不是对象

            // 创建工作表并转化为 Excel 格式，设置 header: false 以避免列头
            const ws = XLSX.utils.aoa_to_sheet(formattedData);

            // 设置列宽 (第一列宽度为 50，第二列宽度为 10)
            ws['!cols'] = [
                { wch: 50 },  // 第一列宽度设置为 50
                { wch: 10 }   // 第二列宽度设置为 10
            ];

            // 创建工作簿并添加工作表
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Sheet1");

            // 将工作簿导出为二进制 Excel 数据
            const wbout = XLSX.write(wb, { bookType: "xlsx", type: "binary" });

            // 创建一个 Blob 对象，并使用 chrome.downloads.download API 下载文件
            const blob = new Blob([s2ab(wbout)], { type: "application/octet-stream" });
            const url = URL.createObjectURL(blob);
            chrome.downloads.download({
                url: url,
                filename: "export.xlsx", // 设置下载的文件名
                saveAs: true
            });
        });
    }

    // 将二进制字符串转换为 ArrayBuffer
    function s2ab(s) {
        const buf = new ArrayBuffer(s.length);
        const view = new Uint8Array(buf);
        for (let i = 0; i < s.length; i++) {
            view[i] = s.charCodeAt(i) & 0xFF;
        }
        return buf;
    }

    function importAlertData() {
        const input = document.createElement('input');
        input.type = 'file';

        input.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = function(e) {
                const data = e.target.result;
                const workbook = XLSX.read(data, { type: 'binary' });

                // 获取工作表
                const sheetName = workbook.SheetNames[0];  // 获取第一个工作表
                const sheet = workbook.Sheets[sheetName];

                // 将工作表转换为 JSON 格式
                const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });  // { header: 1 } 表示每一行作为数组，第一行作为字段
                console.log(jsonData);

                // 将 jsonData 转换为对象 { key: value }
                const savedData = jsonData.reduce((acc, row) => {
                    if (row.length >= 2) {  // 确保每一行有至少两列
                        acc[row[0]] = row[1];  // 第一列为 key，第二列为 value
                    }
                    return acc;
                }, {});

                console.log(savedData);  // 输出转换后的对象

                // 保存到 chrome storage
                chrome.storage.local.set({ savedData: savedData });
            };
            reader.readAsBinaryString(file);  // 读取文件为二进制格式
        });

        input.click();  // 模拟点击 input 让用户选择文件
    }

// JSON 校验函数
    function validateJSON(content) {
        try {
            return JSON.parse(content);
            // 这里可以进行额外的校验，例如检查特定字段
            // 例如：检查是否有必需的字段
        } catch (error) {
            alert('导入失败,无效的json')
            return null;  // 如果 JSON 解析失败，返回 null
        }
    }

    function deleteSavedData(marketHashName) {
        chrome.storage.local.get('savedData', (result) => {
            let savedData = result.savedData || {};
            delete savedData[marketHashName];
            chrome.storage.local.set({savedData: savedData});
        });
    }

    function addPaginationControls(dataMap) {
        const totalPages = Math.ceil(Object.keys(dataMap).length / pageSize);
        const paginationContainer = document.createElement('div');
        paginationContainer.className = 'pagination';
        paginationContainer.innerHTML = '';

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

        pageContainer.innerHTML = '';
        pageContainer.appendChild(paginationContainer);
    }

    function updatePaginationControls(dataMap) {
        addPaginationControls(dataMap);
    }

    function showAutoDisappearPopup(message, duration = 3000) {
        // 创建弹窗元素
        const popup = document.createElement('div');
        popup.style.position = 'fixed';
        popup.style.top = '20px';
        popup.style.left = '20px';
        popup.style.padding = '10px 20px';
        popup.style.backgroundColor = '#333';
        popup.style.color = '#fff';
        popup.style.borderRadius = '5px';
        popup.style.fontSize = '16px';
        popup.style.zIndex = '9999';
        popup.innerText = message;

        // 将弹窗添加到页面中
        document.body.appendChild(popup);

        // 在指定的时间后移除弹窗
        setTimeout(() => {
            popup.style.transition = 'opacity 0.5s ease-out'; // 淡出效果
            popup.style.opacity = '0'; // 设置为透明
            setTimeout(() => {
                document.body.removeChild(popup); // 从DOM中移除
            }, 500); // 等待过渡动画完成
        }, duration); // 默认 3秒后消失，可以传递自定义的消失时间
    }
});
