// popup.js
console.log('popup.js')
// const extensionId = chrome.runtime.id
// const backgroundURL = `chrome-extension://${extensionId}/background.html`
// window.open(backgroundURL)

document.getElementById('pingButton').addEventListener('click', function() {
    chrome.runtime.sendMessage({message: "ping"}, function(response) {
        console.log('Ping sent to background script');
    });
});
