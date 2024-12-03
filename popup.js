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
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
        const tabId = tabs[0].id;

        // 向 content-script 发送消息
        chrome.tabs.sendMessage(tabId, {action: 'reloadCsrfAndCurrency'}, (response) => {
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
                chrome.tabs.sendMessage(tab.id, {'action': 'updateProfitRate', value: profitRate});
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
                chrome.tabs.sendMessage(tab.id, {'action': 'updateMinAddCartPrice', value: minAddCartPrice});
            });
        });
    });

    document.getElementById('reloadOrder').addEventListener('click', () => {
        loadOrderData()
    })

    document.getElementById('exportOrderData').addEventListener('click', () => {
        exportAlertData()
    })

    // 绑定按钮事件
    document.getElementById('importOrderData').addEventListener('click', function () {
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

    function getStorageData(keys) {
        return new Promise((resolve, reject) => {
            chrome.storage.local.get(keys, (result) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(result);
                }
            });
        });
    }

    function setStorageData(dataObj) {
        // 为每个要存储的对象创建一个 Promise
        const promises = Object.keys(dataObj).map((key) => {
            return new Promise((resolve, reject) => {
                chrome.storage.local.set({[key]: dataObj[key]}, function () {
                    if (chrome.runtime.lastError) {
                        reject(chrome.runtime.lastError);  // 错误处理
                    } else {
                        resolve();  // 成功
                    }
                });
            });
        });

        // 返回 Promise.all，确保所有存储操作完成后执行
        return Promise.all(promises);
    }

    function exportAlertData() {
        Promise.all([
            getStorageData('savedData'),            // { name1: price1 , name2:...}
            getStorageData('paintWearSavedData'),   // { name1:{minPaintWear:0,maxPaintWear:0.03,price:11}, name2:... }
            getStorageData('paintIndexSavedData')   // { name1:{paintIndexArr:[879,888],price:25} }
        ]).then(([savedData, paintWearSavedData, paintIndexSavedData]) => {
            // 确保我们获取到了两个数据
            if (savedData && paintWearSavedData && paintIndexSavedData) {
                const generalRules = savedData.savedData || {};  // 默认空对象以防数据为空
                const paintWearRules = paintWearSavedData.paintWearSavedData || {};  // 默认空对象
                const paintIndexRules = paintIndexSavedData.paintIndexSavedData || {};  // 默认空对象

                // 转换为适合 Excel 的格式
                const generalData = Object.entries(generalRules).map(([name, price]) => ([name, price]));  // 生成数组而不是对象

                // 处理第二个 sheet (磨损规则)
                const paintWearData = Object.entries(paintWearRules).map(([name, {
                    minPaintWear,
                    maxPaintWear,
                    price
                }]) => {
                    return [name, minPaintWear, maxPaintWear, price];
                });

                // 处理第三个 sheet (模板规则)，将 paintIndexArr 中的每个索引与 name 和 price 配对
                const paintIndexData = Object.entries(paintIndexRules).map(([name, { paintIndexArr, price }]) => {
                    // 将 paintIndexArr 转换为逗号分隔的字符串
                    const paintIndexStr = paintIndexArr.join(',');
                    return [name, paintIndexStr, price];
                });


                // 创建工作表并转化为 Excel 格式，设置 header: false 以避免列头
                const wsGeneral = XLSX.utils.aoa_to_sheet(generalData);
                const wsPtWear = XLSX.utils.aoa_to_sheet(paintWearData);
                const wsPtIndex = XLSX.utils.aoa_to_sheet(paintIndexData);

                // 设置列宽 (第一列宽度为 20，第二列宽度为 10)
                wsGeneral['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 20
                    {wch: 10}   // 第二列宽度设置为 10
                ];
                wsPtWear['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 20
                    {wch: 10}   // 第二列宽度设置为 10
                ];
                wsPtIndex['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 20
                    {wch: 10}   // 第二列宽度设置为 10
                ];

                // 创建工作簿并添加工作表
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, wsGeneral, "通用规则");
                XLSX.utils.book_append_sheet(wb, wsPtWear, "磨损规则");
                XLSX.utils.book_append_sheet(wb, wsPtIndex, "模板规则");

                // 将工作簿导出为二进制 Excel 数据
                const wbout = XLSX.write(wb, {bookType: "xlsx", type: "binary"});

                // 创建一个 Blob 对象，并使用 chrome.downloads.download API 下载文件
                const blob = new Blob([s2ab(wbout)], {type: "application/octet-stream"});
                const url = URL.createObjectURL(blob);
                chrome.downloads.download({
                    url: url,
                    filename: "export.xlsx", // 设置下载的文件名
                    saveAs: true
                });
            } else {
                alert('未能从本地存储获取数据');
            }
        }).catch((error) => {
            console.error('获取数据失败:', error);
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

            reader.onload = function (e) {
                const data = e.target.result;
                const workbook = XLSX.read(data, {type: 'binary'});

                // 获取工作表
                const wsGeneral = workbook.Sheets['通用规则'];
                const wsPtWear = workbook.Sheets['磨损规则'];
                const wsPtIndex = workbook.Sheets['模板规则'];

                // 解析工作表数据
                const generalData = XLSX.utils.sheet_to_json(wsGeneral, {header: 1, defval: ''});  // 使用 header: 1 解析为二维数组
                const paintWearData = XLSX.utils.sheet_to_json(wsPtWear, {header: 1, defval: ''});
                const paintIndexData = XLSX.utils.sheet_to_json(wsPtIndex, {header: 1, defval: ''});

                // 解析并重构数据
                const generalRules = generalData.reduce((acc, row) => {
                    const [name, price] = row;
                    if (name && price) {
                        acc[name] = price;  // 将 name 作为键，price 作为值
                    }
                    return acc;
                }, {});

                const paintWearRules = paintWearData.reduce((acc, row) => {
                    const [name, minPaintWear, maxPaintWear, price] = row;
                    if (name && minPaintWear && maxPaintWear && price) {
                        acc[name] = {minPaintWear, maxPaintWear, price};
                    }
                    return acc;
                }, {});

                const paintIndexRules = paintIndexData.reduce((acc, row) => {
                    const [name, paintIndexStr, price] = row;

                    // 确保 name、paintIndex 和 price 都存在
                    if (name && paintIndexStr && price) {
                        const paintIndexArr = paintIndexStr.split(',').map(index => parseInt(index.trim()));  // 将逗号分隔的字符串转为数组

                        acc[name] = { paintIndexArr, price };
                    }
                    return acc;
                }, {});

                chrome.storage.local.set({
                    'savedData': generalRules ,
                    'paintWearSavedData': paintWearRules ,
                    'paintIndexSavedData': paintIndexRules
                }, function() {
                    alert('数据已成功导入!');
                });
            };

            reader.onerror = function (error) {
                console.error('文件读取错误:', error);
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
