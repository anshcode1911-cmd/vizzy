import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import "./App.css";

// Backend API URL
const API = "http://localhost:5000/api/chat";

// Starter prompts shown on the welcome screen
const HOME_STARTERS = [
  "Paint something that feels like how my last year felt.",
  "Turn this photo into a renaissance-style artwork.",
  "Create a dreamlike version of this memory.",
  "Make a vision board with my goals for the next 3 years.",
  "Generate a story for my kids, then visualize it scene by scene.",
  "Show me my inner emotional landscape right now.",
];

const BIZ_STARTERS = [
  "Create premium-looking visuals for this product without making it feel expensive.",
  "Design a seasonal ambiance for evenings.",
  "Generate signage for a slow-moving item.",
  "Create an Apple-esque product video loop.",
  "Generate a brand-themed artwork using our values and colors.",
  "Create a sale poster that doesn't feel cheap.",
];

function App() {
  // --- State ---
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mode, setMode] = useState("Home");           // "Home" or "Business"
  const [conversations, setConversations] = useState([]); // sidebar list
  const [activeId, setActiveId] = useState(null);      // current conversation ID
  const [messages, setMessages] = useState([]);        // current chat messages
  const [input, setInput] = useState("");              // textarea value
  const [loading, setLoading] = useState(false);       // is AI thinking?
  const [lightboxSrc, setLightboxSrc] = useState(null); // enlarged image URL
  const [selectedImage, setSelectedImage] = useState(null); // attached image preview
  const [isListening, setIsListening] = useState(false); // is microphone active?

  // Refs for auto-scroll and textarea resize
  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // --- Load conversation list from backend ---
  const loadConversations = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/conversations`);
      setConversations(data);
    } catch { /* silently fail */ }
  }, []);

  // Load conversations on first render
  useEffect(() => { loadConversations(); }, [loadConversations]);

  // Auto-scroll when messages change
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // --- Open an existing conversation ---
  const openConversation = async (id) => {
    try {
      const { data } = await axios.get(`${API}/conversations/${id}`);
      setActiveId(data._id);
      setMessages(data.messages || []);
      setMode(data.mode || "Home");
    } catch { /* silently fail */ }
  };

  // --- Start a new chat ---
  const newChat = () => {
    setActiveId(null);
    setMessages([]);
    setInput("");
  };

  // --- Delete a conversation ---
  const deleteConversation = async (id, e) => {
    e.stopPropagation(); // don't open the conversation when clicking delete
    try {
      await axios.delete(`${API}/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeId === id) newChat();
    } catch { /* silently fail */ }
  };

  // --- Send a message to the AI ---
  const sendMessage = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;

    const attachedImages = selectedImage ? [selectedImage] : [];

    // Show user message immediately
    setMessages((prev) => [...prev, { role: "user", content: msg, images: attachedImages }]);
    setInput("");
    setSelectedImage(null);
    setLoading(true);

    // Reset textarea height
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      // Send to backend → get AI response
      const { data } = await axios.post(API, {
        conversationId: activeId,
        message: msg,
        mode,
        images: attachedImages,
      });

      setActiveId(data.conversationId);
      setMessages((prev) => [...prev, data.message]);
      loadConversations(); // refresh sidebar
    } catch (error) {
      // Show error as a chat message
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: error.response?.data?.error || "Something went wrong.",
          images: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // --- Textarea handlers ---
  const handleInput = (e) => {
    setInput(e.target.value);
    // Auto-grow textarea as user types
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px";
  };

  const handleKeyDown = (e) => {
    // Enter sends, Shift+Enter adds new line
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // --- Derived values ---
  const starters = mode === "Home" ? HOME_STARTERS : BIZ_STARTERS;
  const activeConv = conversations.find((c) => c._id === activeId);

  // --- Voice Input (MediaRecorder + Backend Transcription) ---
  const toggleListening = async () => {
    if (isListening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        setIsListening(false);
        // Stop all tracks to release microphone
        stream.getTracks().forEach((track) => track.stop());

        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size === 0) return;

        // Set loading state if you want, but for now we'll just wait for the transcription
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = reader.result;
          try {
            const { data } = await axios.post(`${API}/transcribe`, { audio: base64Audio });
            if (data.text) {
               setInput((prev) => prev + (prev && !prev.endsWith(" ") ? " " : "") + data.text.trim());
            }
          } catch (err) {
            console.error("Transcription error:", err);
            alert("Error transcribing audio.");
          }
        };
      };

      mediaRecorder.start();
      setIsListening(true);

      // Stop after 10 seconds automatically
      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      }, 10000);

    } catch (err) {
      console.error("Microphone access denied or error:", err);
      alert("Microphone access was denied or is not supported in this environment.");
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    if (file.type.startsWith("image/")) {
      reader.onload = (evt) => {
        setSelectedImage(evt.target.result);
      };
      reader.onerror = () => alert("Error reading image.");
      reader.readAsDataURL(file);
    } else {
      reader.onload = (evt) => {
        const text = evt.target.result;
        setInput((prev) => prev + (prev ? "\n\n" : "") + `--- Content of ${file.name} ---\n${text}\n---`);
      };
      reader.onerror = () => alert("Error reading file.");
      reader.readAsText(file);
    }
    // Reset input so the same file can be selected again
    e.target.value = null;
  };

  // --- Render ---
  return (
    <div className="app-shell">

      {/* ==================== SIDEBAR ==================== */}
      <aside className={`sidebar ${sidebarOpen ? "" : "collapsed"}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <div className="logo-icon">V</div>
            <h1>Vizzy Chat</h1>
          </div>
          <button className="sidebar-toggle" onClick={() => setSidebarOpen(false)}>✕</button>
        </div>

        <button className="new-chat-btn" onClick={newChat}>
          <span className="plus-icon">+</span> New chat
        </button>

        {/* Home / Business toggle */}
        <div className="mode-toggle">
          <button className={mode === "Home" ? "active" : ""} onClick={() => setMode("Home")}>
            🏠 Home
          </button>
          <button className={mode === "Business" ? "active" : ""} onClick={() => setMode("Business")}>
            💼 Business
          </button>
        </div>

        {/* Conversation list */}
        <div className="conversation-list">
          {conversations.length > 0 && <div className="conversation-list-label">Recent</div>}
          {conversations.map((conv) => (
            <button
              key={conv._id}
              className={`conv-item ${conv._id === activeId ? "active" : ""}`}
              onClick={() => openConversation(conv._id)}
            >
              <span className="conv-item-title">{conv.title}</span>
              <button className="delete-btn" onClick={(e) => deleteConversation(conv._id, e)}>
                🗑
              </button>
            </button>
          ))}
        </div>

        <div className="sidebar-footer">
          <p>Vizzy Chat — AI creative co-pilot</p>
        </div>
      </aside>

      {/* ==================== MAIN AREA ==================== */}
      <div className="main-area">

        {/* Top bar */}
        <div className="top-bar">
          {!sidebarOpen && (
            <button className="sidebar-open-btn" onClick={() => setSidebarOpen(true)}>☰</button>
          )}
          <span className="current-title">{activeConv ? activeConv.title : "New chat"}</span>
        </div>

        {/* Chat messages */}
        <div className="chat-area">
          <div className="chat-container">

            {/* Welcome screen (shown when no messages) */}
            {messages.length === 0 && !loading ? (
              <div className="welcome-screen">
                <div className="welcome-logo">V</div>
                <h2>What can I create for you?</h2>
                <p>
                  I'm Vizzy Chat, your AI creative co-pilot. I can generate artwork,
                  illustrations, marketing visuals, stories, and more.
                </p>
                <div className="starter-grid">
                  {starters.map((s) => (
                    <button key={s} className="starter-card" onClick={() => sendMessage(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Message list */}
                {messages.map((msg, idx) => (
                  <div key={msg._id || idx} className={`message ${msg.role}`}>
                    <div className="message-inner">
                      <div className="message-avatar">
                        {msg.role === "user" ? "Y" : "V"}
                      </div>
                      <div className="message-body">
                        <div className="message-role">
                          {msg.role === "user" ? "You" : "Vizzy Chat"}
                        </div>
                        <div className="message-content">{msg.content}</div>

                        {/* AI-generated images */}
                        {msg.images?.length > 0 && (
                          <div className={`message-images ${msg.images.length === 1 ? "single" : ""}`}>
                            {msg.images.map((src, i) => (
                              <div key={i} className="message-image-wrapper" onClick={() => setLightboxSrc(src)}>
                                <img src={src} alt={`Generated visual ${i + 1}`} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Typing indicator (shown while AI is thinking) */}
                {loading && (
                  <div className="typing-indicator">
                    <div className="typing-inner">
                      <div className="message-avatar assistant">V</div>
                      <div className="typing-dots">
                        <span /><span /><span />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Invisible div to scroll to */}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Input bar (fixed at bottom) */}
        <div className="input-area">
          <div className="input-container">
            {selectedImage && (
              <div className="image-preview-container">
                <img src={selectedImage} alt="Preview" className="image-preview" />
                <button className="remove-image-btn" onClick={() => setSelectedImage(null)}>✕</button>
              </div>
            )}
            <div className="input-box">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleInput}
                onKeyDown={handleKeyDown}
                placeholder="Ask Vizzy to create something..."
                rows={1}
              />
              <input 
                type="file" 
                ref={fileInputRef} 
                style={{ display: "none" }} 
                accept=".txt,.md,.csv,.json,.log,.js,.py,.html,.css,image/*"
                onChange={handleFileUpload} 
              />
              <button
                className={`mic-btn ${isListening ? "listening" : ""}`}
                onClick={toggleListening}
                title={isListening ? "Stop listening" : "Start voice input"}
              >
                🎤
              </button>
              <button
                className="upload-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Attach text file"
              >
                📎
              </button>
              <button
                className="send-btn"
                onClick={() => sendMessage()}
                disabled={!input.trim() || loading}
              >
                ➤
              </button>
            </div>
            <div className="input-hint">
              Vizzy Chat can make mistakes. Verify important visuals.
            </div>
          </div>
        </div>
      </div>

      {/* Image lightbox (click image to enlarge) */}
      {lightboxSrc && (
        <div className="lightbox-overlay" onClick={() => setLightboxSrc(null)}>
          <img src={lightboxSrc} alt="Full-size visual" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}

export default App;
