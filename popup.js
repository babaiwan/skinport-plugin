document.addEventListener('DOMContentLoaded', () => {
    const settingsTable = document.getElementById('settingsTable').getElementsByTagName('tbody')[0];
    const pageContainer = document.getElementById("pageContainer");

    const overlay = document.getElementById('overlay');
    const content = document.getElementById('content');
    const activateBtn = document.getElementById('activateBtn');
    const activationCodeInput = document.getElementById('activationCode');

    const enableFeatureCheckbox = document.getElementById('enableFeature');
    const ignoreChallengeCheckbox = document.getElementById('ignoreChallenge');
    const delayTimeInput = document.getElementById('delayTime');

    let currentPage = 1;
    const pageSize = 3;
    const maxPageButtons = 5;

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

    // 初始化加载页面
    Promise.all([
        getStorageData('savedData'),            // { name1: price1 , name2:...}
        getStorageData('paintWearSavedData'),   // { name1:{minPaintWear:0,maxPaintWear:0.03,price:11}, name2:... }
        getStorageData('paintIndexSavedData'),   // { name1:{paintIndexArr:[879,888],price:25} }
        getStorageData('paintFinishSavedData')
    ]).then(([savedData, paintWearSavedData, paintIndexSavedData, paintFinishSavedData]) => {
        if (savedData && paintWearSavedData && paintIndexSavedData && paintFinishSavedData) {
            displayPage(savedData || {}, paintWearSavedData || {}, paintIndexSavedData || {}, paintFinishSavedData || {}, currentPage);
            addPaginationControls(savedData || {}, paintWearSavedData || {}, paintIndexSavedData || {}, paintFinishSavedData || {});
        }
    })

    chrome.storage.local.get('connectedWebSocket', (result) => {
        const connectedWebSocket = result.connectedWebSocket;
        const websocketText = connectedWebSocket ? '已连接' : '未连接';
        const webSocketStatusElement = document.getElementById('webSocketStatus');
        webSocketStatusElement.textContent = `WebSocket 状态: ${websocketText}`;
    });

    chrome.storage.local.get('email', (data) => {
        const emailInput = document.getElementById('emailInput');
        emailInput.value = data.email || '';
    });

    chrome.storage.local.get('profitRate', (result) => {
        const profitRateInput = document.getElementById('profitRate');
        profitRateInput.value = result.profitRate || 1;
    });

    chrome.storage.local.get('profit', (result) => {
        const profitInput = document.getElementById('profit');
        profitInput.value = result.profit || 0;
    });

    chrome.storage.local.get('minAddCartPrice', (result) => {
        const minAddCartPrice = document.getElementById('minAddCartPrice');
        minAddCartPrice.value = result.minAddCartPrice || 0;
    });

    chrome.storage.local.get('repeatCheck', (data) => {
        const repeatCheck = document.getElementById('repeatCheck');
        repeatCheck.checked = data.repeatCheck;
    });

    chrome.storage.local.get('isInCheckout', (data) => {
        const isInCheckout = document.getElementById('isInCheckout');
        isInCheckout.checked = data.isInCheckout;
    });

    chrome.storage.local.get('enableFeature', (data) => {
        const enableFeatureSwitch = document.getElementById('enableFeature');
        enableFeatureSwitch.checked = data.enableFeature;
    });

    // chrome.storage.local.get('purchaseStickerGun', (data) => {
    //     const purchaseStickerGun = document.getElementById('purchaseStickerGun');
    //     purchaseStickerGun.checked = data.purchaseStickerGun || false;
    // });

    chrome.storage.local.get('purchaseCharm', (data) => {
        const purchaseCharm = document.getElementById('purchaseCharm');
        purchaseCharm.checked = data.purchaseCharm || false;
    });

    chrome.storage.local.get('purchaseFloat', (data) => {
        const purchaseFloat = document.getElementById('purchaseFloat');
        purchaseFloat.checked = data.purchaseFloat || false;
    });

    chrome.storage.local.get('ignoreChallenge', (data) => {
        const ignoreChallenge = document.getElementById('ignoreChallenge');
        ignoreChallenge.checked = data.ignoreChallenge;
    });

    chrome.storage.local.get('delayTime', (data) => {
        delayTimeInput.value = data.delayTime;
    });

    chrome.storage.local.get('paymentMethod', (data) => {
        const paymentMethod = data.paymentMethod;

        // 默认选择支付宝（当 paymentMethod 为 0 或 undefined 时）
        if (paymentMethod === 0 || paymentMethod === undefined) {
            document.getElementById('alipayOption').checked = true;
            document.getElementById('VisaInput').disabled = true
        } else {
            document.getElementById('visaOption').checked = true;
            document.getElementById('VisaInput').disabled = false
        }
    })

    chrome.storage.local.get('visaInput', (data) => {
        document.getElementById('VisaInput').value = data.visaInput || '000'
    });

    // chrome.storage.local.get('stickerGunRate', (data) => {
    //     document.getElementById('stickerGunRate').value = data.stickerGunRate || 0.01
    // });

    chrome.storage.local.get('charmRate', (data) => {
        document.getElementById('charmRate').value = data.charmRate || 0.5
    });

    //
    enableFeatureCheckbox.addEventListener('change', (event) => {
        const enableFeature = event.target.checked;

        // 如果勾选了自动下单，取消延时下单
        if (enableFeature) {
            ignoreChallengeCheckbox.checked = false;
            chrome.storage.local.set({ignoreChallenge: false});
        }

        chrome.storage.local.set({enableFeature: enableFeature});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });

    ignoreChallengeCheckbox.addEventListener('change', (event) => {
        const ignoreChallenge = event.target.checked;

        // 如果勾选了延时下单，取消自动下单
        if (ignoreChallenge) {
            enableFeatureCheckbox.checked = false;
            chrome.storage.local.set({enableFeature: false});
        }

        chrome.storage.local.set({ignoreChallenge: ignoreChallenge});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });

    delayTimeInput.addEventListener('input', (event) => {
        const delayTime = event.target.value;
        chrome.storage.local.set({delayTime: delayTime});

        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    })

    document.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
        radio.addEventListener('change', (event) => {
            const selectedMethod = event.target.value;

            // 将选中的支付方式存储到 chrome.storage.local
            let value = selectedMethod === '支付宝' ? 0 : 1
            document.getElementById('VisaInput').disabled = (selectedMethod === '支付宝')
            chrome.storage.local.set({paymentMethod: value});

            chrome.tabs.query({}, function (tabs) {
                if (tabs.length === 0) {
                    console.log("No tabs found.");
                    return;
                }

                tabs.forEach((tab) => {
                    chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
                });
            });

        });
    });

    // document.getElementById('purchaseStickerGun').addEventListener('change', (event) => {
    //     const purchaseStickerGun = event.target.checked;
    //     chrome.storage.local.set({purchaseStickerGun: purchaseStickerGun});
    //     chrome.tabs.query({}, function (tabs) {
    //         if (tabs.length === 0) {
    //             console.log("No tabs found.");
    //             return;
    //         }
    //
    //         tabs.forEach((tab) => {
    //             chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
    //         });
    //     });
    // });

    document.getElementById('purchaseFloat').addEventListener('change', (event) => {
        const purchaseFloat = event.target.checked;
        chrome.storage.local.set({purchaseFloat: purchaseFloat});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });

    document.getElementById('purchaseCharm').addEventListener('change', (event) => {
        const purchaseCharm = event.target.checked;
        chrome.storage.local.set({purchaseCharm: purchaseCharm});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });

    // document.getElementById('stickerGunRate').addEventListener('change', (event) => {
    //     const stickerGunRate = event.target.value;
    //     chrome.storage.local.set({stickerGunRate: stickerGunRate});
    //     chrome.tabs.query({}, function (tabs) {
    //         if (tabs.length === 0) {
    //             console.log("No tabs found.");
    //             return;
    //         }
    //
    //         tabs.forEach((tab) => {
    //             chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
    //         });
    //     });
    // });

    document.getElementById('charmRate').addEventListener('change', (event) => {
        const charmRate = event.target.value;
        chrome.storage.local.set({charmRate: charmRate});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });

    document.getElementById('repeatCheck').addEventListener('change', (event) => {
        const repeatCheck = event.target.checked;
        chrome.storage.local.set({repeatCheck: repeatCheck});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });

    document.getElementById('isInCheckout').addEventListener('change', (event) => {
        const isInCheckout = event.target.checked;
        chrome.storage.local.set({isInCheckout: isInCheckout});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
    });


    document.getElementById('emailInput').addEventListener('input', (event) => {
        const email = event.target.value;
        chrome.storage.local.set({email: email});
    });

    document.getElementById('VisaInput').addEventListener('change', (event) => {
        const visaInput = event.target.value;
        chrome.storage.local.set({visaInput: visaInput});
        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateBuyConfig'});
            });
        });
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

    document.getElementById('profit').addEventListener('input', (event) => {
        const profit = event.target.value;
        chrome.storage.local.set({profit: profit});

        chrome.tabs.query({}, function (tabs) {
            if (tabs.length === 0) {
                console.log("No tabs found.");
                return;
            }

            tabs.forEach((tab) => {
                chrome.tabs.sendMessage(tab.id, {'action': 'updateProfit', value: profit});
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

        Promise.all([
            getStorageData('savedData'),            // { name1: price1 , name2:...}
            getStorageData('paintWearSavedData'),   // { name1:{minPaintWear:0,maxPaintWear:0.03,price:11}, name2:... }
            getStorageData('paintIndexSavedData'),   // { name1:{paintIndexArr:[879,888],price:25} }
            getStorageData('paintFinishSavedData')
        ]).then(([savedData, paintWearSavedData, paintIndexSavedData, paintFinishSavedData]) => {
            // 确保我们获取到了两个数据
            if (searchTerm) {
                const filteredData = Object.entries(savedData).filter(([key, value]) => {
                    return key.toLowerCase().includes(searchTerm); // 根据键进行搜索（忽略大小写）
                });
                const filteredDataMap = Object.fromEntries(filteredData); // 转回对象格式


                const filteredData1 = Object.entries(paintWearSavedData).filter(([key, value]) => {
                    return key.toLowerCase().includes(searchTerm); // 根据键进行搜索（忽略大小写）
                });
                const filteredDataMap1 = Object.fromEntries(filteredData1); // 转回对象格式

                const filteredData2 = Object.entries(paintIndexSavedData).filter(([key, value]) => {
                    return key.toLowerCase().includes(searchTerm); // 根据键进行搜索（忽略大小写）
                });
                const filteredDataMap2 = Object.fromEntries(filteredData2); // 转回对象格式

                const filteredData3 = Object.entries(paintFinishSavedData).filter(([key, value]) => {
                    return key.toLowerCase().includes(searchTerm); // 根据键进行搜索（忽略大小写）
                });
                const filteredDataMap3 = Object.fromEntries(filteredData3); // 转回对象格式

                displayPage(filteredDataMap, filteredDataMap1, filteredDataMap2, filteredDataMap3, 1); // 显示第一页的结果
                addPaginationControls(filteredDataMap, filteredDataMap1, filteredDataMap2, filteredDataMap3); // 更新分页
            } else {
                displayPage(savedData, paintWearSavedData || {}, paintIndexSavedData || {}, paintFinishSavedData || {}, 1); // 如果搜索框为空，则显示所有数据
                addPaginationControls(savedData, paintWearSavedData || {}, paintIndexSavedData || {}, paintFinishSavedData || {});
            }
        })
    });

    document.getElementById("exportLogs").addEventListener("click", () => {
        // 获取存储的日志
        chrome.storage.local.get({logs: []}, (data) => {
            try {
                let logs = data.logs;
                if (logs.length === 0) {
                    alert("没有日志可导出！");
                    return;
                }

                // 将数组转换为字符串，每个元素一行
                const logText = logs.join("\n");

                // 创建日志的 TXT 文件
                const blob = new Blob([logText], {type: "text/plain"});
                const url = URL.createObjectURL(blob);

                // 创建一个隐藏的链接用于触发下载
                const a = document.createElement("a");
                a.href = url;
                a.download = `logs_${Date.now()}.txt`; // 下载文件名
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                // 释放 URL 对象
                URL.revokeObjectURL(url);

                alert("日志已导出！");
            } catch (error) {
                console.error("导出日志失败：", error);
                alert("导出日志时发生错误，请检查控制台。");
            }
        });
    });

    document.getElementById("clearLogs").addEventListener("click", () => {
        // 询问用户是否确认清空，防止误操作
        if (!confirm("确定要清空所有日志吗？此操作不可恢复。")) {
            return;
        }

        // 清空本地存储中的日志
        chrome.storage.local.set({logs: []}, () => {
            try {
                // 检查操作是否成功
                if (chrome.runtime.lastError) {
                    throw new Error(chrome.runtime.lastError.message);
                }

                alert("日志已成功清空！");

                // 可以在这里添加更新UI的代码，例如刷新日志列表
                // 比如调用一个显示日志的函数，让界面同步更新
                // displayLogs([]);
            } catch (error) {
                console.error("清空日志失败：", error);
                alert("清空日志时发生错误，请检查控制台。");
            }
        });
    });

    async function loadOrderData() {
        // 获取select的值
        const staffGame = document.getElementById('staffGame').value;
        let url = 'https://www.hangknife.com/api/base/orderPrice/v2'
        if (staffGame !== 'all'){
            url += '?staffGame='+staffGame;
        }

        fetch(url).then(function (response) {
            return response.json();
        }).then(function (res) {
            if (res.flag == 'T') {
                let nameData = res.data.nameData || {}
                let orderData = res.data.orderData || {}
                let stickerData = res.data.stickerData || {}
                let charmData = res.data.charmData || {}
                let paintWearSavedData = res.data.paintWearSavedData || {}
                let paintIndexSavedData = res.data.paintIndexSavedData || {}
                let paintFinishSavedData = res.data.paintFinishSavedData || {}

                chrome.storage.local.set({
                    savedData: orderData,
                    cnNameDic: nameData,
                    paintWearSavedData: paintWearSavedData,
                    paintIndexSavedData: paintIndexSavedData,
                    paintFinishSavedData: paintFinishSavedData,
                    stickerIndexData: stickerData,
                    charmIndexData: charmData
                });

                displayPage(orderData, paintWearSavedData, paintIndexSavedData, paintFinishSavedData, currentPage);
                addPaginationControls(orderData, {}, {}, {});

                chrome.tabs.query({}, (tabs) => {
                    const targetUrl = 'https://skinport.com/zh/market?sort=date&order=desc';  // 设置重定向的目标 URL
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

    function displayPage(generalData, paintWearData, paintIndexData, paintFinishData, page) {
        settingsTable.innerHTML = ''; // 清空当前表格
        const entries = new Set([
            ...Object.keys(generalData),
            ...Object.keys(paintWearData),
            ...Object.keys(paintIndexData),
            ...Object.keys(paintFinishData)
        ]); // 获取所有 unique 的 key

        const start = (page - 1) * pageSize;
        const end = start + pageSize;
        const pageEntries = [...entries].slice(start, end); // 分页数据

        pageEntries.forEach((name) => {
            const row = document.createElement('tr');

            // 获取 name 对应的通用规则、磨损规则和模板规则
            const generalRule = generalData[name] != null ? generalData[name].toFixed(2) : '无';
            // 修改磨损规则的展示方式，逐行展示
            let paintWearRule = '无';
            if (paintWearData[name] && paintWearData[name].length > 0) {
                paintWearRule = paintWearData[name]
                    .map(({minPaintWear, maxPaintWear, price}) => `${minPaintWear} - ${maxPaintWear} (￥${price})`)
                    .join('<br>'); // 使用换行展示多条规则
            }

            // 处理模板规则
            let paintIndexRule = '无';
            if (paintIndexData[name] && paintIndexData[name].length > 0) {
                paintIndexRule = paintIndexData[name]
                    .map(({paintIndexArr, price}) => `${paintIndexArr} (￥${price})`)
                    .join('<br>'); // 使用换行展示多条规则
            }

            let paintFinishRule = '无';
            if (paintFinishData[name] && paintFinishData[name].length > 0) {
                paintFinishRule = paintFinishData[name]
                    .map(({paintFinishArr, price}) => `${paintFinishArr} (￥${price})`)
                    .join('<br>'); // 使用换行展示多条规则
            }

            // 填充行数据
            row.innerHTML = `
            <td class="name">${name}</td>
            <td class="generalRule">${generalRule}</td>
            <td class="paintWearRule">${paintWearRule}</td>
            <td class="paintIndexRule">${paintIndexRule}</td>
            <td class="paintFinishRule">${paintFinishRule}</td>
        `;

            settingsTable.appendChild(row);
        });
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

    function exportAlertData() {
        Promise.all([
            getStorageData('savedData'),            // { name1: price1 , name2:...}
            getStorageData('cnNameDic'),
            getStorageData('paintWearSavedData'),   // { name1:{minPaintWear:0,maxPaintWear:0.03,price:11}, name2:... }
            getStorageData('paintIndexSavedData'),   // { name1:{paintIndexArr:[879,888],price:25} }
            getStorageData('paintFinishSavedData'),
            getStorageData('stickerIndexData'),
            getStorageData('charmIndexData')
        ]).then(([savedData, cnNameDic, paintWearSavedData, paintIndexSavedData, paintFinishSavedData, stickerIndexData, charmIndexData]) => {
            // 确保我们获取到了两个数据
            if (savedData || cnNameDic || paintWearSavedData || paintIndexSavedData || stickerIndexData) {
                const generalRules = savedData || {};  // 默认空对象以防数据为空
                const engMappingRules = cnNameDic || {}
                const paintWearRules = paintWearSavedData || {};  // 默认空对象
                const paintIndexRules = paintIndexSavedData || {};  // 默认空对象
                const paintFinishRules = paintFinishSavedData || {};
                const stickerIndexRules = stickerIndexData || {};
                const charmIndexRules = charmIndexData || {}

                // 转换为适合 Excel 的格式
                const generalData = Object.entries(generalRules).map(([name, price]) => ([name, price, engMappingRules[name]]));  // 生成数组而不是对象

                // 处理第二个 sheet (磨损规则)
                const paintWearData = Object.entries(paintWearRules).flatMap(([name, rules]) => {
                    // 遍历规则数组，将每条规则与 name 一起导出
                    return rules.map(({
                                          minPaintWear,
                                          maxPaintWear,
                                          price
                                      }) => [name, minPaintWear, maxPaintWear, price]);
                });

                // {
                // engName1:  [
                //      {paintIndexArr:[],price},
                //      {paintIndexArr:[],price}
                //  ],
                // engName2: ...
                // }
                // 遍历数据对象
                const paintIndexData = []
                for (const engName in paintIndexRules) {
                    if (paintIndexRules.hasOwnProperty(engName)) {
                        for (const rule of paintIndexRules[engName]) {
                            const paintIndexStr = rule.paintIndexArr.join(',');
                            const price = rule.price
                            // 组合成目标格式并添加到结果数组
                            paintIndexData.push([engName, paintIndexStr, price]);
                        }
                    }
                }

                const paintFinishData = []
                for (const engName in paintFinishRules) {
                    if (paintFinishRules.hasOwnProperty(engName)) {
                        for (const rule of paintFinishRules[engName]) {
                            const paintFinishStr = rule.paintFinishArr.join(',');
                            const price = rule.price
                            // 组合成目标格式并添加到结果数组
                            paintFinishData.push([engName, paintFinishStr, price]);
                        }
                    }
                }

                const stickerData = Object.entries(stickerIndexRules).map(([name, price]) => ([name, price, engMappingRules[name]]));  // 生成数组而不是对象

                const charmData = Object.entries(charmIndexRules).map(([name, price]) => ([name, price, engMappingRules[name]]));  // 生成数组而不是对象

                // 创建工作表并转化为 Excel 格式，设置 header: false 以避免列头
                const wsGeneral = XLSX.utils.aoa_to_sheet(generalData);
                const wsPtWear = XLSX.utils.aoa_to_sheet(paintWearData);
                const wsPtIndex = XLSX.utils.aoa_to_sheet(paintIndexData);
                const wsPtFinish = XLSX.utils.aoa_to_sheet(paintFinishData)
                const wsStickerPrice = XLSX.utils.aoa_to_sheet(stickerData);
                const wsCharmPrice = XLSX.utils.aoa_to_sheet(charmData);

                // 设置列宽 (第一列宽度为 20，第二列宽度为 10)
                wsGeneral['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 50
                    {wch: 10},  // 第二列宽度设置为 10
                    {wch: 50},  // 第三列宽度设置为 50
                ];
                wsPtWear['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 50
                    {wch: 10}   // 第二列宽度设置为 10
                ];
                wsPtIndex['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 50
                    {wch: 10}   // 第二列宽度设置为 10
                ];
                wsPtFinish['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 50
                    {wch: 10}   // 第二列宽度设置为 10
                ];
                wsStickerPrice['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 50
                    {wch: 10}   // 第二列宽度设置为 10
                ];
                wsCharmPrice['!cols'] = [
                    {wch: 50},  // 第一列宽度设置为 50
                    {wch: 10}   // 第二列宽度设置为 10
                ];

                // 创建工作簿并添加工作表
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, wsGeneral, "设置求购价格");
                XLSX.utils.book_append_sheet(wb, wsPtWear, "特殊磨损");
                XLSX.utils.book_append_sheet(wb, wsPtIndex, "特殊模板");
                XLSX.utils.book_append_sheet(wb, wsPtFinish, "宝石刀");
                XLSX.utils.book_append_sheet(wb, wsStickerPrice, "贴纸价格");
                XLSX.utils.book_append_sheet(wb, wsCharmPrice, "挂件价格");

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

                // 获取所有表名数组
                const sheetNames = workbook.SheetNames;

                // 根据索引获取工作表
                const wsGeneral = workbook.Sheets[sheetNames[0]];
                const wsPtWear = workbook.Sheets[sheetNames[1]];
                const wsPtIndex = workbook.Sheets[sheetNames[2]];
                const wsPtFinish = workbook.Sheets[sheetNames[3]];
                const wsStickerIndex = workbook.Sheets[sheetNames[4]]
                const wsCharmIndex = workbook.Sheets[sheetNames[5]]

                // 解析工作表数据
                const generalData = XLSX.utils.sheet_to_json(wsGeneral, {header: 1, defval: ''});  // 使用 header: 1 解析为二维数组
                const paintWearData = XLSX.utils.sheet_to_json(wsPtWear, {header: 1, defval: ''});
                const paintIndexData = XLSX.utils.sheet_to_json(wsPtIndex, {header: 1, defval: ''});
                const paintFinishData = XLSX.utils.sheet_to_json(wsPtIndex, {header: 1, defval: ''});
                const stickerIndexData = XLSX.utils.sheet_to_json(wsStickerIndex, {header: 1, defval: ''});
                const charmIndexData = XLSX.utils.sheet_to_json(wsCharmIndex, {header: 1, defval: ''});

                // 解析并重构数据
                const generalRules = generalData.reduce((acc, row) => {
                    const [name, price] = row;
                    if (name) {
                        let finalPrice = price === null ? 0 : price;
                        acc[name] = finalPrice;  // 将 name 作为键，price 作为值
                    }
                    return acc;
                }, {});

                const paintWearRules = paintWearData.reduce((acc, row) => {
                    const [name, minPaintWear, maxPaintWear, price] = row;
                    if (name && maxPaintWear !== undefined) {
                        const finalPrice = price === null ? 0 : price;
                        if (!acc[name]) {
                            acc[name] = [];
                        }
                        acc[name].push({minPaintWear, maxPaintWear, price: finalPrice});
                    }
                    return acc;
                }, {});

                const paintIndexRules = paintIndexData.reduce((acc, row) => {
                    const [name, paintIndexStr, price] = row;
                    if (name && paintIndexStr !== undefined) {
                        const finalPrice = price === null ? 0 : price;
                        let paintIndexArr;
                        paintIndexArr = String(paintIndexStr)
                            .split(',')
                            .map(index => parseInt(index.trim(), 10));
                        acc[name] = {paintIndexArr, price: finalPrice};
                    }
                    return acc;
                }, {});

                const paintFinishRules = paintFinishData.reduce((acc, row) => {
                    const [name, paintFinishStr, price] = row;
                    if (name && paintFinishStr !== undefined) {
                        const finalPrice = price === null ? 0 : price;
                        let paintFinishArr;
                        paintFinishArr = String(paintFinishStr)
                            .split(',')
                            .map(index => parseInt(index.trim(), 10));
                        acc[name] = {paintFinishArr, price: finalPrice};
                    }
                    return acc;
                }, {});

                const stickerPriceRules = stickerIndexData.reduce((acc, row) => {
                    const [name, price] = row;
                    if (name) {
                        let finalPrice = price === null ? 0 : price;
                        acc[name] = finalPrice;
                    }
                    return acc;
                }, {});

                const charmPriceRules = charmIndexData.reduce((acc, row) => {
                    const [name, price] = row;
                    if (name) {
                        let finalPrice = price === null ? 0 : price;
                        acc[name] = finalPrice;
                    }
                    return acc;
                }, {});

                chrome.storage.local.set({
                    'savedData': generalRules,
                    'paintWearSavedData': paintWearRules,
                    'paintIndexSavedData': paintIndexRules,
                    'paintFinishSavedData': paintFinishRules,
                    'stickerIndexData': stickerPriceRules,
                    'charmIndexData': charmPriceRules
                }, function () {
                    displayPage(generalRules, paintWearRules, paintIndexRules, paintFinishRules, currentPage);
                    alert('数据已成功导入!');
                    // 重新加载页面
                    chrome.tabs.query({}, (tabs) => {
                        const targetUrl = 'https://skinport.com/zh/market?sort=date&order=desc';  // 设置重定向的目标 URL
                        chrome.tabs.update(tabs[0].id, {url: targetUrl})
                    });
                });
            };

            reader.onerror = function (error) {
                console.error('文件读取错误:', error);
            };

            reader.readAsBinaryString(file);  // 读取文件为二进制格式
        });

        input.click();  // 模拟点击 input 让用户选择文件
    }

    function addPaginationControls(generalData, paintWearData, paintIndexData, paintFinishData) {
        const entries = new Set([
            ...Object.keys(generalData),
            ...Object.keys(paintWearData),
            ...Object.keys(paintIndexData),
            ...Object.keys(paintFinishData)
        ]);
        const totalPages = Math.ceil([...entries].length / pageSize); // 基于通用规则的数量

        const paginationContainer = document.createElement('div');
        paginationContainer.className = 'pagination';
        paginationContainer.innerHTML = '';

        const prevButton = document.createElement('button');
        prevButton.textContent = '上一页';
        prevButton.disabled = currentPage === 1;
        prevButton.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                displayPage(generalData, paintWearData, paintIndexData, paintFinishData, currentPage);
                updatePaginationControls(generalData, paintWearData, paintIndexData, paintFinishData);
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
                displayPage(generalData, paintWearData, paintIndexData, paintFinishData, currentPage);
                updatePaginationControls(generalData, paintWearData, paintIndexData, paintFinishData);
            });
            paginationContainer.appendChild(button);
        }

        const nextButton = document.createElement('button');
        nextButton.textContent = '下一页';
        nextButton.disabled = currentPage === totalPages;
        nextButton.addEventListener('click', () => {
            if (currentPage < totalPages) {
                currentPage++;
                displayPage(generalData, paintWearData, paintIndexData, paintFinishData, currentPage);
                updatePaginationControls(generalData, paintWearData, paintIndexData, paintFinishData);
            }
        });
        paginationContainer.appendChild(nextButton);

        pageContainer.innerHTML = '';
        pageContainer.appendChild(paginationContainer);
    }

    function updatePaginationControls(generalData, paintWearData, paintIndexData, paintFinishData) {
        addPaginationControls(generalData, paintWearData, paintIndexData, paintFinishData);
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
