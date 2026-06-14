var audio = document.getElementsByClassName('hidden')[0]
const HEADER_TEXT = "Dice Roller"
const rollStats = {
    totalRolls: 0,
    lastResult: "-",
    rolledSum: 0,
    sideSum: 0,
};
let rollEffectsEnabled = false;
let localStatsEnabled = false;
let ws;
let reconnectTimer;
let reconnectDelay = 1000;
let pendingMessages = [];

audio.volume = 0.4; 

function getWebSocketUrl() {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return protocol + "//" + window.location.host + "/ws";
}

function connectWebSocket(forceReconnect = false) {
    if (!forceReconnect && ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
    }

    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
    }

    if (forceReconnect && ws) {
        ws.onclose = null;
        ws.close();
    }

    rollEffectsEnabled = false;
    localStatsEnabled = false;
    ws = new WebSocket(getWebSocketUrl());

    ws.onopen = function() {
        reconnectDelay = 1000;
        sendMessage("/connect");
        flushPendingMessages();
    };

    ws.onclose = (event) => {
        console.log('WebSocket disconnected:', event);
        scheduleReconnect();
    };

    ws.onerror = (event) => {
        console.error('WebSocket error:', event);
        ws.close();
    };

    ws.onmessage = handleSocketMessage;
}

function scheduleReconnect() {
    if (reconnectTimer) {
        return;
    }

    reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        connectWebSocket();
        reconnectDelay = Math.min(reconnectDelay * 2, 10000);
    }, reconnectDelay);
}

function flushPendingMessages() {
    while (pendingMessages.length > 0 && ws?.readyState === WebSocket.OPEN) {
        ws.send(pendingMessages.shift());
    }
}

function reconnectIfSocketClosed() {
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        connectWebSocket();
    }
}

window.addEventListener("pageshow", reconnectIfSocketClosed);
window.addEventListener("online", reconnectIfSocketClosed);
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        reconnectIfSocketClosed();
    }
});

function handleSocketMessage(event) {
    const msg = JSON.parse(event.data);
    const formattedText = msg.text.replace(/\n/g, "<br>");
    const now = new Date()
    const currentTime = now.toLocaleTimeString();

    var className = msg.username === "System" ? "entry warn entry-slide-in" : "entry entry-slide-in"
    // console.log(msg.text);
    if(msg.text && msg.text.substring(0, 5) == "Error"){
        className = "entry error";
    }

    const chat = document.getElementById("chat");
    const emptyLog = document.getElementById("empty-log");
    if (emptyLog) {
        emptyLog.remove();
    }

    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = 
    `<div class="${className}">
        <div class="name">${msg.username}</div>
        <div class="message">${formattedText}</div>
        <div class="time">${currentTime}</div>
    </div>`;

    const newEntry = tempDiv.firstElementChild;

    chat.classList.add("chat-slide-down");

    chat.insertBefore(newEntry, chat.firstChild);
    newEntry.addEventListener("animationend", () => {
        newEntry.classList.remove("entry-slide-in");
    });
    chat.addEventListener("animationend", () => {
        chat.classList.remove("chat-slide-down");
    });

    const parsedRolls = extractRolls(msg.text);
    if (msg.username === "System" && msg.text === document.getElementById("username").value + " has connected!") {
        rollEffectsEnabled = true;
        localStatsEnabled = true;
    }

    if (rollEffectsEnabled && parsedRolls.length === 1) {
        const dNum = String(parsedRolls[0].sides);
        const result = String(parsedRolls[0].result);

        if (result === dNum){
            var str = "Max Roll!"
            
            if (msg.username.toLowerCase().includes("evil")) {
                if (dNum == "20"){
                    audio.src = 'assets/fahh.mp3'
                    str = "Critical Hit!"
                }
                else{
                    audio.src = 'assets/evil-max-roll.mp3';
                }
            }
            else if (dNum == "20"){
                audio.src = 'assets/smash.mp3'
                str = "Critical Hit!"
            }
            else {
                audio.src = 'assets/confetti-pop-sound.mp3';
            }
            
            safePlay(audio);
            scrollHeader(str);
        } 
    }

    updateRollStatsFromMessage(msg, parsedRolls);
}

document.getElementById("username").addEventListener("change", function() {
    localStorage.setItem("username", this.value);
    resetRollStats();
});

document.getElementById("volume-range").addEventListener("input", function() {
    localStorage.setItem("volume", (this.value / 100));
    audio.volume = (this.value/100);

    let volumeText = (this.value == 0) ? "volume_off" : (this.value < 33) ? "volume_mute" : (this.value < 66) ? "volume_down": "volume_up";
    document.getElementById("volume-label").innerText = volumeText
});

// On Load
window.addEventListener("DOMContentLoaded", function() {
    const savedUsername = localStorage.getItem("username");
    const savedVolume = localStorage.getItem("volume");

    if (savedUsername) {
        document.getElementById("username").value = savedUsername;
    }

    if (savedVolume) {
        audio.volume = savedVolume
        document.getElementById("volume-range").value = savedVolume * 100;

        let volumeText = ((savedVolume * 100) == 0) ? "volume_off" : ((savedVolume * 100) < 33) ? "volume_mute" : ((savedVolume * 100) < 66) ? "volume_down": "volume_up";
        document.getElementById("volume-label").innerText = volumeText;
    }

    connectWebSocket();

});


function sendMessage(textParam) {
    const username = document.getElementById("username").value;
    const text = textParam !== undefined ? textParam: "undefined text"
    const payload = JSON.stringify({ username, text });

    if (ws?.readyState === WebSocket.OPEN) {
        ws.send(payload);
    }
    else {
        pendingMessages.push(payload);
        connectWebSocket(true);
    }

    if (text.includes("/roll")){
        if (getRandomInteger(0, 1) == 0){
            audio.src = 'assets/die1.mp3';
        }
        else {
            audio.src = 'assets/die2.mp3';
        }
        safePlay(audio);
    }
}


function addDie(num) {
    var value = parseInt(num, 10);
    if (isNaN(value)) {
        return
    }
    const selectBox = document.getElementById("select-box");
    const emptyTray = selectBox.querySelector(".empty-tray");
    if (emptyTray) {
        emptyTray.remove();
    }

    const die = document.createElement("button");
    die.type = "button";
    die.className = "selected-die";
    die.textContent = "d" + value;
    die.addEventListener("click", () => {
        die.remove();
        renderEmptyTrayState();
    });
    selectBox.appendChild(die);
}


function rollSelectedDie() {
    if (document.getElementById('select-box').querySelectorAll(".selected-die").length == 0) {
        return;
    }
    var msg = "/roll"
    const selectBox = document.getElementById("select-box");
    const children = selectBox.querySelectorAll(".selected-die");
    for (let i = 0; i < children.length; i++) {
        var value = parseInt(children[i].textContent.replace("d", ""), 10);
        if (isNaN(value)) {
            value = 20
        }
        msg = msg + " " + value
    }
    sendMessage(msg)
}


function clearDie(){
    document.getElementById("select-box").innerHTML = "";
    renderEmptyTrayState();
}


function hideCustomDie(){
    button = document.getElementById("show-custom")

    if (button.textContent == "keyboard_arrow_down"){
        document.getElementById("custom-die").style.display = "none";
        button.textContent = "keyboard_arrow_right"
    }
    else {
        document.getElementById("custom-die").style.display = "block";
        button.textContent = "keyboard_arrow_down"
    }
}

function renderEmptyTrayState() {
    const selectBox = document.getElementById("select-box");
    if (selectBox && selectBox.querySelectorAll(".selected-die").length === 0 && !selectBox.querySelector(".empty-tray")) {
        const emptyTray = document.createElement("span");
        emptyTray.className = "empty-tray";
        emptyTray.textContent = "Add dice to construct a roll...";
        selectBox.appendChild(emptyTray);
    }
}

function updateRollStatsFromMessage(msg, parsedRolls) {
    if (!shouldTrackLocalRoll(msg)) {
        return;
    }

    const rolls = parsedRolls ?? extractRolls(msg.text);
    if (rolls.length === 0) {
        return;
    }

    const rollTotal = rolls.reduce((sum, roll) => sum + roll.result, 0);
    const sideTotal = rolls.reduce((sum, roll) => sum + roll.sides, 0);

    rollStats.totalRolls += rolls.length;
    rollStats.lastResult = rolls.length === 1 ? String(rolls[0].result) : String(rollTotal);
    rollStats.rolledSum += rollTotal;
    rollStats.sideSum += sideTotal;

    renderRollStats();
}

function shouldTrackLocalRoll(msg) {
    if (!localStatsEnabled || !msg?.text || msg.text.startsWith("Error")) {
        return false;
    }

    return msg.username === document.getElementById("username").value;
}

function extractRolls(text) {
    if (!text) {
        return [];
    }

    const rolls = [];
    const singleMatch = text.match(/rolled a d(\d+) and got:\s*(\d+)/i);

    if (singleMatch) {
        rolls.push({
            sides: parseInt(singleMatch[1], 10),
            result: parseInt(singleMatch[2], 10),
        });
        return rolls;
    }

    const multiMatches = text.matchAll(/d(\d+):\s*(\d+)/gi);
    for (const match of multiMatches) {
        rolls.push({
            sides: parseInt(match[1], 10),
            result: parseInt(match[2], 10),
        });
    }

    return rolls.filter((roll) => roll.sides > 0 && roll.result > 0);
}

function renderRollStats() {
    const luckFactor = rollStats.sideSum > 0
        ? Math.round((rollStats.rolledSum / rollStats.sideSum) * 100)
        : 0;

    document.getElementById("total-rolls").textContent = rollStats.totalRolls;
    document.getElementById("last-result").textContent = rollStats.lastResult;
    document.getElementById("luck-factor").textContent = luckFactor + "%";
    document.getElementById("luck-factor-bar").style.width = Math.max(0, Math.min(100, luckFactor)) + "%";
}

function clearLocalRollLog() {
    const chat = document.getElementById("chat");
    chat.innerHTML = `
        <div class="empty-log" id="empty-log">
            <span class="material-symbols-outlined" aria-hidden="true">inventory_2</span>
            <p>No rolls yet. Start the campaign by casting your dice.</p>
        </div>
    `;

    resetRollStats();
}

function resetRollStats() {
    rollStats.totalRolls = 0;
    rollStats.lastResult = "-";
    rollStats.rolledSum = 0;
    rollStats.sideSum = 0;
    renderRollStats();
}

function getDropdown(){
    const menu = document.querySelector('.dropdown ul');
    if (!menu) return;
    menu.style.display = (menu.style.display === 'block') ? 'none' : 'block';
}

function getRandomInteger(min, max) {
  min = Math.ceil(min);
  max = Math.floor(max); 
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function safePlay(audioElement) {
    const playPromise = audioElement.play();
    if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
    }
}

function scrollHeader(str) {
    const header = document.querySelector('.header h1');
    header.classList.add("scroll-animate");
    header.addEventListener("animationend", () => {
        header.classList.remove("scroll-animate");

        header.innerHTML = str
        header.classList.add("scroll-bot-animate");
        header.addEventListener("animationend", () => {
            header.classList.remove("scroll-bot-animate");

            setTimeout(() => {
                header.classList.add("scroll-animate");
                header.addEventListener("animationend", () => {
                    header.classList.remove("scroll-animate");

                    header.innerHTML = HEADER_TEXT
                    header.classList.add("scroll-bot-animate");
                    header.addEventListener("animationend", () => {
                        header.classList.remove("scroll-bot-animate");
                    }, { once: true });
                }, { once: true });
            }, 2000);
        }, { once: true });
    }, { once: true });
}

