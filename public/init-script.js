const ws = new WebSocket("ws://" + window.location.host + "/ws");
// ws.onopen = function() {
//     sendMessage("/connect");
// };

const NUM_START_ROWS = 4;

var queue = [];

document.addEventListener('DOMContentLoaded', function(){
    var table = document.getElementById("init-table");
    if (table.tBodies[0].length == undefined){
        for (let i = 0; i < NUM_START_ROWS; i++) {
            addRow();
        }
    }
});


const tableBody = document.querySelector('#init-table tbody');
let draggingRow = null;

tableBody.addEventListener('dragstart', (e) => {
    draggingRow = e.target.closest('tr');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggingRow.id); // Store row ID
    draggingRow.classList.add('dragging');
});

tableBody.addEventListener('dragover', (e) => {
    e.preventDefault(); // Allow drop
    const targetRow = e.target.closest('tr');
    if (targetRow && targetRow !== draggingRow) {
        const boundingBox = targetRow.getBoundingClientRect();
        const offset = e.clientY - boundingBox.top;

        if (offset > boundingBox.height / 2) {
            // Dragging below the target row
            tableBody.insertBefore(draggingRow, targetRow.nextSibling);
        } else {
            // Dragging above the target row
            tableBody.insertBefore(draggingRow, targetRow);
        }
    }
});

tableBody.addEventListener('dragleave', (e) => {
    // Optional: Remove highlight or visual cues if needed
});

tableBody.addEventListener('drop', (e) => {
    e.preventDefault();
    // The row is already reordered in dragover, so nothing specific to do here.
});

tableBody.addEventListener('dragend', (e) => { 
    draggingRow.classList.remove('dragging');
    draggingRow = null;
});


function addRow() {
    // var table = document.getElementById("init-table");
    // var tableBody = table.tBodies[0];

    const newRow = tableBody.insertRow();
    newRow.setAttribute('draggable', 'false');

    const handleCell = newRow.insertCell();
    handleCell.className = 'drag-handle-cell';
    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.textContent = '\u2630'; // hamburger icon
    handle.setAttribute('draggable', 'true');
    handleCell.appendChild(handle);

    const rollInput = document.createElement('input');
    rollInput.classList.add("init-roll");
    const nameInput = document.createElement('input');
    nameInput.classList.add("init-name");
    const hpInput = document.createElement('input');
    hpInput.classList.add("init-HP");
    const acInput = document.createElement('input');
    acInput.classList.add("init-AC");

    var rollCell = newRow.insertCell();
    rollInput.type = 'number';
    rollInput.value = 0;
    rollCell.appendChild(rollInput);

    const rollButton = document.createElement('button');
    rollButton.classList.add("init-button");
    rollButton.innerText = "Roll!";
    rollButton.addEventListener('click', () => {
        sendMessage('/init 20');
        queue.push(newRow);
    });
    rollCell.appendChild(rollButton);

    var nameCell = newRow.insertCell();
    nameInput.type = 'text';
    nameInput.value = '';
    nameInput.placeholder = 'Enter a name.'; 
    nameCell.appendChild(nameInput);
    
    var hpCell = newRow.insertCell();
    hpInput.type = 'number';
    hpInput.value = 0;
    hpCell.appendChild(hpInput);

    var acCell = newRow.insertCell();
    acInput.type = 'number';
    acInput.value = 0;
    acCell.appendChild(acInput);
}

function clearRows() {
    tableBody.innerHTML = "";
}

function sendMessage(textParam) {
    // const username = document.getElementById("username").value;
    const username = "Initiative Table"
    const text = textParam !== undefined ? textParam: "undefined text"
    ws.send(JSON.stringify({ username, text }));

    // if (textParam.includes("/init")){
    //     if (getRandomInteger(0, 1) == 0){
    //         audio.src = 'assets/die1.mp3';
    //     }
    //     else {
    //         audio.src = 'assets/die2.mp3';
    //     }
    //     audio.play();
    // }
}


ws.onmessage = function(event) {
    const msg = JSON.parse(event.data);
    console.log(msg.username);
    console.log(msg.text);

    if (msg.username === "init-response") {
        const num = parseInt(msg?.text ?? msg, 10) || 0;

        let insertRow = queue.shift();
        if(insertRow) {
            const rollInput = insertRow.querySelector('.init-roll');
            if (rollInput) {
                rollInput.value = num;
            }
        }
    }
};
