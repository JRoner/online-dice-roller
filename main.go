package main

import (
	"log"
	"strconv"
	"strings"
	"sync"

	"math/rand"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/websocket/v2"
)

type Message struct {
	Username string `json:"username"`
	Text     string `json:"text"`
}

type Room struct {
	ID  string
	Log []Message
}

// type RoomStorage struct {
// 	mu sync.RWMutex
// 	Rooms map[string] *Room
// }

const DEFAULT_ROLL = 20

// For now init one main room
var room = Room{
	ID:  "main",
	Log: []Message{},
}
var mu sync.RWMutex

var clients = make(map[*websocket.Conn]bool)
var clientUserMap = make(map[*websocket.Conn]string)
var broadcast = make(chan Message)

var errorMsg = "Error: "

func main() {
	app := fiber.New()

	// serve static
	app.Static("/", "./public")

	// initiate
	app.Get("/initiative", func(c *fiber.Ctx) error {
		return c.SendFile("./public/initiative.html")
	})

	// WebSocket endpoint
	app.Get("/ws", websocket.New(func(c *websocket.Conn) {
		// Add client
		clients[c] = true
		clientUserMap[c] = "Unknown Roller"

		log.Println("Client connected:", c.RemoteAddr())
		defer func() {
			delete(clients, c)
			log.Println("Client disconnected:", c.RemoteAddr())

			exitMsg := Message{
				Username: "System",
				Text:     clientUserMap[c] + " has disconnected!",
			}

			broadcast <- exitMsg

			delete(clientUserMap, c)
			c.Close()
		}()

		// Get messages from session
		updateLog(c)

		// Read messages
		for {
			var msg Message
			if err := c.ReadJSON(&msg); err != nil {
				log.Println("read:", err)
				break
			}
			log.Println("Received Message from " + msg.Username + ": " + msg.Text)

			if msg.Username != "Initiative Table" {
				if msg.Username != clientUserMap[c] {
					clientUserMap[c] = msg.Username
				}

				// Send message to broadcast
				parseMessage(msg)
			} else {
				initHandleMsg(msg, c)
			}

		}

	}))

	go handleMessages()

	log.Fatal(app.Listen("0.0.0.0:3000"))
}

func handleMessages() {
	for {
		msg := <-broadcast
		mu.Lock()
		room.Log = append(room.Log, msg)
		mu.Unlock()
		for client := range clients {
			if err := client.WriteJSON(msg); err != nil {
				log.Println("write:", err)
				client.Close()
				delete(clients, client)
			}
		}
	}
}

func updateLog(client *websocket.Conn) {
	log.Println("Updating Logs")
	// log.Println(room.Log)
	mu.Lock()
	for _, msg := range room.Log {
		if err := client.WriteJSON(msg); err != nil {
			log.Println("update write:", err)
			client.Close()
			delete(clients, client)
			break
		}
	}
	mu.Unlock()
}

func rollDice(sides int) int {
	if sides < 1 {
		log.Println("Invalid integer input.")
		return -1
	}
	return rand.Intn(sides) + 1
}

func parseMessage(msg Message) {
	parts := strings.Fields(msg.Text)
	if len(parts) > 0 && parts[0] == "/connect" {

		msg.Text = msg.Username + " has connected!"
		msg.Username = "System"

		broadcast <- msg
		return
	}

	if len(parts) > 0 && parts[0] == "/roll" {
		if len(parts) == 2 {
			num, err := strconv.Atoi(parts[1])
			if err != nil || num < 1 {
				msg.Text = errorMsg + "Invalid roll command. Use X where X is a positive integer."
				broadcast <- msg
				return
			}
			roll := rollDice(num)
			msg.Text = " rolled a d" + strconv.Itoa(num) + " and got: " + strconv.Itoa(roll)
		} else if len(parts) > 2 {
			msg.Text = "rolled multiple die:\n"
			tempText := ""
			sum := 0
			for i := 1; i < len(parts); i++ {
				num, err := strconv.Atoi(parts[i])
				if err != nil || num < 1 {
					msg.Text = errorMsg + "Invalid roll command. Use X where X is a positive integer."
					broadcast <- msg
					return
				}
				roll := rollDice(num)
				sum += roll
				tempText = tempText + "d" + strconv.Itoa(num) + ": " + strconv.Itoa(roll) + "\n"
			}
			msg.Text = msg.Text + "Total: " + strconv.Itoa(sum) + "\n" + tempText

		} else {
			roll := rollDice(DEFAULT_ROLL)
			msg.Text = msg.Username + " rolled a d" + strconv.Itoa(DEFAULT_ROLL) + " and got: " + strconv.Itoa(roll)
		}
		broadcast <- msg
	}
}

func initHandleMsg(msg Message, c *websocket.Conn) {
	parts := strings.Fields(msg.Text)

	if len(parts) == 2 && parts[0] == "/init" {
		num, err := strconv.Atoi(parts[1])
		if err != nil || num < 1 {
			return
		}
		roll := rollDice(num)
		msg.Text = strconv.Itoa(roll)
		msg.Username = "init-response"

		if err := c.WriteJSON(msg); err != nil {
			log.Println("write:", err)
			c.Close()
			delete(clients, c)
		}
	}

}
