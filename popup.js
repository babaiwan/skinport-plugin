// popup.js
// const extensionId = chrome.runtime.id
// const backgroundURL = `chrome-extension://${extensionId}/background.html`
// window.open(backgroundURL)

document.getElementById('pingButton').addEventListener('click', function() {
    sendPing();
});

function sendPing() {
    chrome.runtime.sendMessage("ping", function(response) {
        console.log('Ping sent to background script');
    });
}
