import React, { useEffect, useState } from "react";
import "./App.css";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { GoogleGenAI } from "@google/genai";

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey });

const normalModel = "gemini-3.5-flash-lite";

function App() {
  const [chats, setChats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("zayg-chats")) || [];
    } catch {
      return [];
    }
  });

  const [currentChatId, setCurrentChatId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const activeChat = chats.find(
    (chat) => chat.id === currentChatId
  );

  const messages = activeChat?.messages || [];

  useEffect(() => {
    try {
      localStorage.setItem("zayg-chats", JSON.stringify(chats));
    } catch (error) {
      console.error("Chat storage error:", error);
    }
  }, [chats]);

  const updateMessages = (chatId, newMessages) => {
    setChats((oldChats) =>
      oldChats.map((chat) =>
        chat.id === chatId
          ? { ...chat, messages: newMessages }
          : chat
      )
    );
  };

  const newChat = () => {
    setCurrentChatId(null);
    setMessage("");
  };

  const deleteChat = (id) => {
    setChats((old) => old.filter((chat) => chat.id !== id));

    if (currentChatId === id) {
      setCurrentChatId(null);
      setMessage("");
    }
  };


// COPY AI RESPONSE
const copyResponse = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    alert("Response copied successfully!");
  } catch (error) {
    console.error("Copy Error:", error);
    alert("Unable to copy response.");
  }
};

// DOWNLOAD CHAT
const downloadChat = () => {
  if (!activeChat || !activeChat.messages.length) {
    alert("No chat available to download!");
    return;
  }

  const chatText = activeChat.messages
    .map((item) => {
      const sender =
        item.role === "user" ? "You" : "ZAY-G";

      return `${sender}:\n${item.text}\n`;
    })
    .join("\n-------------------------\n\n");

  const blob = new Blob([chatText], {
    type: "text/plain;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${activeChat.title || "ZAY-G-Chat"}.txt`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
};


  // SEND MESSAGE
  const sendMessage = async (text = message) => {
    const userText = text.trim();

    if (!userText || loading) return;

    if (!apiKey) {
      alert("Gemini API key is missing. Check your .env file.");
      return;
    }

    let chatId = currentChatId;
    let oldMessages = messages;

    if (!chatId) {
      chatId = Date.now().toString();
      oldMessages = [];
      setCurrentChatId(chatId);
    }

    setLoading(true);
    setMessage("");

    const userMessage = {
      role: "user",
      text: userText,
    };

    const aiMessage = {
      role: "assistant",
      text: "",
      typing: true,
    };

    const updatedMessages = [
      ...oldMessages,
      userMessage,
      aiMessage,
    ];

    setChats((oldChats) => {
      const exists = oldChats.some(
        (chat) => chat.id === chatId
      );

      if (exists) {
        return oldChats.map((chat) =>
          chat.id === chatId
            ? { ...chat, messages: updatedMessages }
            : chat
        );
      }

      return [
        {
          id: chatId,
          title: userText.slice(0, 30) || "New Chat",
          messages: updatedMessages,
        },
        ...oldChats,
      ];
    });

    try {
      // CONVERSATION HISTORY
      const history = oldMessages
        .filter((item) => item.text && !item.error)
        .map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: item.text }],
        }));

      const contents = [
        ...history,
        {
          role: "user",
          parts: [{ text: userText }],
        },
      ];

      // NORMAL AI CHAT
      const stream = await ai.models.generateContentStream({
        model: normalModel,
        contents,
        config: {
          systemInstruction: `
You are ZAY-G, a helpful general-purpose AI assistant.

You can answer questions about:
Programming, React, JavaScript, HTML, CSS, Python,
education, science, technology, finance, business,
travel, daily life and general knowledge.

LANGUAGE:
- Understand English, Marathi and Hindi.
- Reply in the same language as the user.

FORMATTING:
- Use meaningful headings.
- Use bullet points and numbered steps when useful.
- Give complete code when requested.
- Explain things in simple language.
- Remember the conversation context.
- Be honest if you do not know something.
          `,
        },
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        fullResponse += chunk.text || "";

        const nextMessages = [
          ...updatedMessages.slice(0, -1),
          {
            role: "assistant",
            text: fullResponse,
            typing: false,
          },
        ];

        updateMessages(chatId, nextMessages);
      }

      if (!fullResponse) {
        throw new Error("No response received.");
      }

    } catch (error) {
      console.error("Gemini Error:", error);

      const errorMessages = [
        ...updatedMessages.slice(0, -1),
        {
          role: "assistant",
          text: `Sorry! ${
            error.message || "Something went wrong. Please try again."
          }`,
          error: true,
        },
      ];

      updateMessages(chatId, errorMessages);

    } finally {
      setLoading(false);
    }
  };

  const suggestions = [
    "Explain Artificial Intelligence",
    "Write a JavaScript program",
    "Give me project ideas",
    "Explain science in simple words",
  ];

  return (
    <div className="app-container">

      <aside className="sidebar">
        <h2 className="logo">ZAY-G AI</h2>

        <button className="new-chat" onClick={newChat}>
          + New Chat
        </button>

        <h4>Recent Chats</h4>

        <div className="chat-history">
          {chats.map((chat) => (
            <div
              className={`history-item ${
                currentChatId === chat.id ? "active" : ""
              }`}
              key={chat.id}
            >
              <button
                onClick={() => {
                  setCurrentChatId(chat.id);
                  setMessage("");
                }}
                className="history-title"
              >
                {chat.title}
              </button>

              <button
                className="delete-chat"
                onClick={() => deleteChat(chat.id)}
                title="Delete chat"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          Powered by Gemini AI
        </div>
      </aside>

      <main className="main-content">

        
<header className="topbar">
  <h3>ZAY-G Assistant</h3>

  <div className="topbar-actions">
    <button
      className="download-chat-btn"
      onClick={downloadChat}
      disabled={!messages.length}
    >
      ⬇ Download Chat
    </button>

    <span className="online-status">● Online</span>
  </div>
</header>


        <section className="conversation">

          {messages.length === 0 ? (
            <div className="welcome-section">

              <div className="bot-icon">✦</div>

              <h1>Welcome to ZAY-G AI</h1>

              <p>
                Your smart AI assistant. Ask me anything!
              </p>

              <div className="suggestions">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    onClick={() => sendMessage(item)}
                    disabled={loading}
                  >
                    {item}
                  </button>
                ))}
              </div>

            </div>
          ) : (
            <div className="message-list">

             
{messages.map((item, index) => (
  <div
    className={`message-row ${item.role}`}
    key={index}
  >
    <div className="message-avatar">
      {item.role === "user" ? "👤" : "✦"}
    </div>

    <div className="message-content">
      <strong>
        {item.role === "user" ? "You" : "ZAY-G"}
      </strong>

      {item.typing && !item.text ? (
        <div className="typing-animation">
          <span></span>
          <span></span>
          <span></span>
          <small>Thinking...</small>
        </div>
      ) : (
        <>
          <div className="ai-message">
            {item.role === "assistant" ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
              >
                {item.text}
              </ReactMarkdown>
            ) : (
              <p>{item.text}</p>
            )}
          </div>

          {item.role === "assistant" &&
            item.text &&
            !item.error && (
              <button
                className="copy-response-btn"
                onClick={() => copyResponse(item.text)}
              >
                📋 Copy Response
              </button>
            )}
        </>
      )}
    </div>
  </div>
))}
            </div>
          )}
        </section>

        <div className="input-area">

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >

            <input
              type="text"
              placeholder="Ask ZAY-G anything..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={loading}
            />

            <button
              type="submit"
              disabled={!message.trim() || loading}
            >
              {loading ? "..." : "➤"}
            </button>

          </form>

          <p className="disclaimer">
            ZAY-G AI can make mistakes. Verify important information.
          </p>

        </div>

      </main>
    </div>
  );
}

export default App;
