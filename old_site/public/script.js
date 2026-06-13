const ws = new WebSocket("ws://" + window.location.host + "/ws");

var audio = document.getElementsByClassName('hidden')[0]
const HEADER_TEXT = "Welcome to Dice Roller"

audio.volume = 0.4; 

ws.onopen = function() {
    sendMessage("/connect");
};

ws.onclose = (event) => {
    console.log('WebSocket disconnected:', event);
    setTimeout(connectWebSocket, 1000); // Reconnect after 3 seconds
};

ws.onerror = (event) => {
    console.error('WebSocket error:', event);
};

ws.onmessage = function(event) {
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

    if (msg.text && msg.text.includes("rolled a d")){
        var parts = msg.text.split(" ");
        console.log(parts)
        var dNum = parts[3].replace("d", "");
        console.log(dNum)

        if (msg.text.includes(": " + dNum)){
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
            
            audio.play();
            scrollHeader(str);
        } 
    }
};

document.getElementById("username").addEventListener("change", function() {
    localStorage.setItem("username", this.value);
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


});


function sendMessage(textParam) {
    const username = document.getElementById("username").value;
    const text = textParam !== undefined ? textParam: "undefined text"
    ws.send(JSON.stringify({ username, text }));

    if (textParam.includes("/roll")){
        if (getRandomInteger(0, 1) == 0){
            audio.src = 'assets/die1.mp3';
        }
        else {
            audio.src = 'assets/die2.mp3';
        }
        audio.play();
    }
}


function addDie(num) {
    var value = parseInt(num, 10);
    if (isNaN(value)) {
        return
    }
    document.getElementById("select-box").innerHTML += `<div onclick="this.remove()">${num}</div>`;
}


function rollSelectedDie() {
    if (document.getElementById('select-box').childElementCount == 0) {
        return;
    }
    var msg = "/roll"
    const selectBox = document.getElementById("select-box");
    const children = selectBox.children;
    for (let i = 0; i < children.length; i++) {
        var value = parseInt(children[i].textContent, 10);
        if (isNaN(value)) {
            value = 20
        }
        msg = msg + " " + value
    }
    sendMessage(msg)
}


function clearDie(){
    document.getElementById("select-box").innerHTML = "";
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

