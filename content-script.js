// content-script.js

chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
    // alert(JSON.stringify(request))
    const operateRes =  OperateConstant.operateByEventType(request.event, request)
    const res = {
        code: 0,
        data: operateRes,
        message: '操作成功'
    }
    sendResponse(res)
});
