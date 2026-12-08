
import { useEffect, useRef, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

const INITIAL_MESSAGES = [
  {
    sender: "KRISHIMITRA AI",
    text: "Namaste! I am KrishiMitra AI, your smart farming assistant. Ask me about crops, soil, irrigation, pests, or farming practices.",
  },
];

const NAV_ITEMS = [
  ["overview", "Overview", "▦"],
  ["recommendations", "Crop recommendations", "🌾"],
  ["soil", "Soil health", "🌱"],
  ["disease", "Disease detection", "📷"],
  ["weather", "Weather", "☀️"],
  ["market", "Market prices", "₹"],
  ["profit", "Profit calculator", "📈"],
  ["assistant", "AI assistant", "✦"],
];

const formatCurrency = (value) => {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(Number(value))
  ) {
    return "Not reported";
  }

  return `₹${Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
};

function App() {
  const [activeSection, setActiveSection] = useState("overview");

  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("jarvis-chat-history") || "null"
      );

      return Array.isArray(saved) && saved.length
        ? saved
        : INITIAL_MESSAGES;
    } catch {
      return INITIAL_MESSAGES;
    }
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // MEMORY STATES

  const [showMemoryDashboard, setShowMemoryDashboard] = useState(false);
  const [memories, setMemories] = useState([]);
  const [memoryContent, setMemoryContent] = useState("");
  const [editingMemoryId, setEditingMemoryId] = useState(null);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memorySaving, setMemorySaving] = useState(false);
  const [memoryError, setMemoryError] = useState("");
  const [memoryNotice, setMemoryNotice] = useState("");

  // FARM PROFILE STATES

  const [farmLocation, setFarmLocation] = useState(
    "Kanpur, Uttar Pradesh"
  );
  const [farmSize, setFarmSize] = useState("3 acres");
  const [soilType, setSoilType] = useState("Black (Regur) soil");
  const [mainCrop, setMainCrop] = useState("Wheat");
  const [profileSaved, setProfileSaved] = useState(false);

  // IMAGE UPLOAD STATES

  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  // WEATHER STATES

  const [weatherData, setWeatherData] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");

  // MARKET PRICE STATES

  const [marketData, setMarketData] = useState([]);
  const [marketCommodities, setMarketCommodities] = useState([]);
  const [selectedCommodity, setSelectedCommodity] = useState("Wheat");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [appliedDistrict, setAppliedDistrict] = useState("");
  const [marketLoading, setMarketLoading] = useState(false);
  const [commodityLoading, setCommodityLoading] = useState(false);
  const [marketError, setMarketError] = useState("");
  const [marketMeta, setMarketMeta] = useState(null);

  // BREAK-EVEN CALCULATOR STATES

  const [calculatorCrop, setCalculatorCrop] = useState("Wheat");
  const [farmArea, setFarmArea] = useState(3);
  const [yieldPerAcre, setYieldPerAcre] = useState(18);
  const [sellingPrice, setSellingPrice] = useState(2500);

  // Expenses per acre (illustrative starting values)

  const [seedCost, setSeedCost] = useState(2500);
  const [fertilizerCost, setFertilizerCost] = useState(5000);
  const [pesticideCost, setPesticideCost] = useState(1500);
  const [irrigationCost, setIrrigationCost] = useState(2500);
  const [labourCost, setLabourCost] = useState(6000);
  const [machineryCost, setMachineryCost] = useState(3000);
  const [transportCost, setTransportCost] = useState(1500);
  const [otherCost, setOtherCost] = useState(1000);

  // BREAK-EVEN CALCULATIONS

  const totalProduction = farmArea * yieldPerAcre;

  const totalCostPerAcre =
    seedCost +
    fertilizerCost +
    pesticideCost +
    irrigationCost +
    labourCost +
    machineryCost +
    transportCost +
    otherCost;

  const totalCost = farmArea * totalCostPerAcre;
  const totalRevenue = totalProduction * sellingPrice;
  const netProfit = totalRevenue - totalCost;

  const breakEvenPrice =
    totalProduction > 0 ? totalCost / totalProduction : 0;

  const costPerQuintal =
    totalProduction > 0 ? totalCost / totalProduction : 0;

  const profitMargin =
    totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const profitPerAcre =
    farmArea > 0 ? netProfit / farmArea : 0;

  const isProfit = netProfit > 0;
  const isLoss = netProfit < 0;

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  // SAVE CHAT HISTORY AND AUTO SCROLL

  useEffect(() => {
    localStorage.setItem(
      "jarvis-chat-history",
      JSON.stringify(messages)
    );

    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // CLEANUP

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();

      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // ADD MESSAGE

  const addMessage = (sender, text) => {
    setMessages((current) => [
      ...current,
      { sender, text },
    ]);
  };

  // STOP SPEECH

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  };

  // TEXT TO SPEECH
  
const speak = (text) => {
  if (!voiceEnabled || !("speechSynthesis" in window)) {
    return;
  }

  stopSpeaking();

  let cleanText = String(text ?? "");

  // Decode common HTML entities
  cleanText = cleanText
    .replace(/&mdash;|&#8212;|&#x2014;/gi, " ")
    .replace(/&ndash;|&#8211;|&#x2013;/gi, " ")
    .replace(/&minus;|&#8722;/gi, " ");

  // Remove Markdown horizontal separator lines
  cleanText = cleanText.replace(
    /^[ \t]*[-—–_=*─━]{2,}[ \t]*$/gm,
    " "
  );

  // Remove all dash and horizontal-line characters
  cleanText = cleanText.replace(
    /[-\u00AD\u058A\u05BE\u1400\u1806\u2010-\u2015\u2E17\u2E1A\u2E3A-\u2E3B\u2E40\u301C\u3030\u30A0\uFE31-\uFE32\uFE58\uFE63\uFF0D\u2212\u2500-\u257F]/g,
    " "
  );

  // Remove Markdown formatting characters
  cleanText = cleanText.replace(/[*#`_~|]/g, " ");

  // Remove bullet and numbered-list markers
  cleanText = cleanText.replace(/^[ \t]*[+•]\s+/gm, "");
  cleanText = cleanText.replace(/^[ \t]*\d+[.)]\s+/gm, "");

  // Normalize spaces
  cleanText = cleanText.replace(/\s+/g, " ").trim();

  console.log("Original speech text:", text);
  console.log("Cleaned speech text:", cleanText);

  if (!cleanText) return;

  const utterance = new SpeechSynthesisUtterance(cleanText);

  utterance.lang = "en-IN";
  utterance.rate = 1;

  utterance.onstart = () => setIsSpeaking(true);
  utterance.onend = () => setIsSpeaking(false);
  utterance.onerror = () => setIsSpeaking(false);

  window.speechSynthesis.speak(utterance);
};



  // SEND MESSAGE TO BACKEND

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? message).trim();

    if (!text || loading) return;

    setMessage("");
    stopSpeaking();

    const nextMessages = [
      ...messages,
      { sender: "USER", text },
    ];

    setMessages(nextMessages);
    setLoading(true);

    try {
      const history = nextMessages.slice(-12).map((item) => ({
        role: item.sender === "USER" ? "user" : "assistant",
        content: item.text,
      }));

      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
          history,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "The server could not process your request."
        );
      }

      const reply =
        data.reply ||
        data.response ||
        data.message ||
        "I couldn't generate a response. Please try again.";

      addMessage("KRISHIMITRA AI", reply);
      speak(reply);
    } catch (error) {
      addMessage(
        "KRISHIMITRA AI",
        `Connection error: ${error.message}. Please check that the KrishiMitra backend is running at ${API_URL}.`
      );
    } finally {
      setLoading(false);
    }
  };

  // CLEAR CHAT

  const clearChat = () => {
    stopSpeaking();
    setMessages(INITIAL_MESSAGES);

    localStorage.setItem(
      "jarvis-chat-history",
      JSON.stringify(INITIAL_MESSAGES)
    );
  };

  // VOICE RECOGNITION

  const startListening = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      addMessage(
        "KRISHIMITRA AI",
        "Voice recognition is not supported in this browser. Please try Chrome or Edge."
      );
      return;
    }

    recognitionRef.current?.stop();

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      sendMessage(transcript);
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  // FETCH MEMORIES

  const fetchMemories = async () => {
    setMemoryLoading(true);
    setMemoryError("");

    try {
      const response = await fetch(`${API_URL}/api/memories`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load memories.");
      }

      setMemories(
        Array.isArray(data) ? data : data.memories || []
      );
    } catch (error) {
      setMemoryError(
        `${error.message} Check that the backend is running.`
      );
    } finally {
      setMemoryLoading(false);
    }
  };

  useEffect(() => {
    if (showMemoryDashboard) {
      fetchMemories();
    }
  }, [showMemoryDashboard]);

  // SAVE OR UPDATE MEMORY

  const saveMemory = async () => {
    if (!memoryContent.trim()) return;

    setMemorySaving(true);
    setMemoryError("");
    setMemoryNotice("");

    try {
      const editing = editingMemoryId !== null;

      const response = await fetch(
        `${API_URL}/api/memories${editing ? `/${editingMemoryId}` : ""
        }`,
        {
          method: editing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            content: memoryContent.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not save memory.");
      }

      setMemoryContent("");
      setEditingMemoryId(null);

      setMemoryNotice(
        editing ? "Memory updated." : "Memory saved."
      );

      fetchMemories();
    } catch (error) {
      setMemoryError(error.message);
    } finally {
      setMemorySaving(false);
    }
  };

  // DELETE MEMORY

  const deleteMemory = async (id) => {
    if (!window.confirm("Delete this memory?")) return;

    try {
      const response = await fetch(
        `${API_URL}/api/memories/${id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Could not delete memory.");
      }

      fetchMemories();
      setMemoryNotice("Memory deleted.");
    } catch (error) {
      setMemoryError(error.message);
    }
  };

  // CLEAR ALL MEMORIES

  const clearAllMemories = async () => {
    if (
      !window.confirm(
        "Delete all saved memories? This cannot be undone."
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/api/memories`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Could not clear memories.");
      }

      fetchMemories();
      setMemoryNotice("All memories cleared.");
    } catch (error) {
      setMemoryError(error.message);
    }
  };

  // FETCH WEATHER DATA

  const fetchWeather = async () => {
    const city = farmLocation.split(",")[0].trim();

    if (!city) {
      setWeatherError("Please enter a valid farm location.");
      return;
    }

    setWeatherLoading(true);
    setWeatherError("");

    try {
      const response = await fetch(
        `${API_URL}/api/weather?city=${encodeURIComponent(city)}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to fetch weather information."
        );
      }

      setWeatherData(data);
    } catch (error) {
      setWeatherError(error.message);
    } finally {
      setWeatherLoading(false);
    }
  };

  // FETCH WEATHER WHEN WEATHER SECTION OPENS

  useEffect(() => {
    if (activeSection === "weather") {
      fetchWeather();
    }
  }, [activeSection, farmLocation]);

  // FETCH AVAILABLE MANDI COMMODITIES

  const fetchMarketCommodities = async () => {
    setCommodityLoading(true);
    setMarketError("");

    try {
      const response = await fetch(
        `${API_URL}/api/mandi/commodities`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to fetch available crops."
        );
      }

      const commodities = (result.data || [])
        .map((item) =>
          typeof item === "string"
            ? item
            : item.commodity
        )
        .filter(Boolean);

      setMarketCommodities(commodities);
    } catch (error) {
      setMarketError(error.message);
    } finally {
      setCommodityLoading(false);
    }
  };

  // FETCH MANDI PRICES WITH DISTRICT FILTER

  const fetchMarketPrices = async (
    commodity = selectedCommodity,
    district = appliedDistrict
  ) => {
    setMarketLoading(true);
    setMarketError("");

    try {
      const params = new URLSearchParams({
        state: "Uttar Pradesh",
        commodity,
        limit: "100",
      });

      if (district.trim()) {
        params.set("district", district.trim());
      }

      const response = await fetch(
        `${API_URL}/api/mandi?${params.toString()}`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to fetch mandi prices."
        );
      }

      setMarketData(
        Array.isArray(result.data) ? result.data : []
      );

      setMarketMeta(result.meta || null);
    } catch (error) {
      setMarketError(error.message);
      setMarketData([]);
      setMarketMeta(null);
    } finally {
      setMarketLoading(false);
    }
  };
  // ADD THIS BELOW THE COMPLETE FUNCTION

  const showAllUttarPradeshPrices = () => {
    setSelectedDistrict("");
    setAppliedDistrict("");
  };

  // FETCH MARKET DATA WHEN MARKET SECTION OPENS
  // ALSO REFRESH WHEN COMMODITY OR APPLIED DISTRICT CHANGES

  useEffect(() => {
    if (activeSection === "market") {
      if (marketCommodities.length === 0) {
        fetchMarketCommodities();
      }

      fetchMarketPrices(selectedCommodity, appliedDistrict);
    }
  }, [activeSection, selectedCommodity, appliedDistrict]);

  // WEATHER CONDITION DESCRIPTION

  const getWeatherDescription = (code) => {
    const conditions = {
      0: "Clear sky",
      1: "Mainly clear",
      2: "Partly cloudy",
      3: "Overcast",
      45: "Fog",
      48: "Depositing rime fog",
      51: "Light drizzle",
      53: "Moderate drizzle",
      55: "Dense drizzle",
      61: "Slight rain",
      63: "Moderate rain",
      65: "Heavy rain",
      71: "Slight snowfall",
      73: "Moderate snowfall",
      75: "Heavy snowfall",
      80: "Rain showers",
      81: "Moderate rain showers",
      82: "Heavy rain showers",
      95: "Thunderstorm",
      96: "Thunderstorm with hail",
      99: "Thunderstorm with heavy hail",
    };

    return conditions[code] || "Weather information";
  };

  // IMAGE UPLOAD

  const handleImage = (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMemoryError("Please select an image file.");
      return;
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  // RESET PROFIT CALCULATOR

  const resetCalculator = () => {
    setCalculatorCrop("Wheat");
    setFarmArea(3);
    setYieldPerAcre(18);
    setSellingPrice(2500);

    setSeedCost(2500);
    setFertilizerCost(5000);
    setPesticideCost(1500);
    setIrrigationCost(2500);
    setLabourCost(6000);
    setMachineryCost(3000);
    setTransportCost(1500);
    setOtherCost(1000);
  };

  // REUSABLE NUMBER INPUT

  const renderNumberInput = (
    label,
    value,
    setter,
    suffix = ""
  ) => (
    <label>
      {label}

      <div className="calculator-input-wrap">
        <input
          type="number"
          min="0"
          step="any"
          value={value}
          onChange={(event) =>
            setter(Math.max(0, Number(event.target.value) || 0))
          }
        />

        {suffix && <span>{suffix}</span>}
      </div>
    </label>
  );

  // AI CHAT UI

  const renderChat = () => (
    <section className="chat-panel">
      <div className="section-heading chat-heading">
        <div>
          <span className="eyebrow">
            YOUR FARMING COMPANION
          </span>

          <h2>Ask KrishiMitra AI</h2>

          <p>
            Get practical guidance for everyday farming questions.
          </p>
        </div>

        <button className="btn btn-light" onClick={clearChat}>
          Clear chat
        </button>
      </div>

      <div className="chat-messages">
        {messages.map((item, index) => (
          <div
            className={`message ${item.sender === "USER" ? "user" : "assistant"
              }`}
            key={`${index}-${item.sender}`}
          >
            <div className="message-avatar">
              {item.sender === "USER" ? "You" : "🌱"}
            </div>

            <div className="message-content">
              <span className="message-name">
                {item.sender === "USER"
                  ? "YOU"
                  : "KRISHIMITRA AI"}
              </span>

              <p>{item.text}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="typing">
            KrishiMitra is thinking
            <span>•••</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-composer">
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Ask about crops, soil, pests, irrigation..."
          rows={2}
        />

        <div className="composer-actions">
          <div className="voice-actions">
            <button
              className={`icon-btn ${isListening ? "active" : ""
                }`}
              onClick={startListening}
              title="Speak your question"
              aria-label="Speak your question"
            >
              🎙️
            </button>

            <button
              className={`icon-btn ${voiceEnabled ? "active-soft" : ""
                }`}
              onClick={() => {
                setVoiceEnabled((value) => !value);
                stopSpeaking();
              }}
              title="Toggle spoken replies"
              aria-label="Toggle spoken replies"
            >
              {voiceEnabled ? "🔊" : "🔇"}
            </button>

            {isSpeaking && (
              <button
                className="icon-btn"
                onClick={stopSpeaking}
                title="Stop speaking"
              >
                ⏹
              </button>
            )}
          </div>

          <button
            className="btn btn-primary"
            onClick={() => sendMessage()}
            disabled={loading || !message.trim()}
          >
            Send <span>➜</span>
          </button>
        </div>

        <small>
          Voice input works in supported browsers such as Chrome and Edge.
        </small>
      </div>
    </section>
  );

  // DASHBOARD SECTIONS

  const renderSection = () => {
    if (activeSection === "assistant") {
      return renderChat();
    }

    // CROP RECOMMENDATIONS

    if (activeSection === "recommendations") {
      return (
        <div className="page-content">
          <div className="section-heading">
            <div>
              <span className="eyebrow">PLAN YOUR NEXT CROP</span>
              <h2>Crop recommendations</h2>
              <p>
                Use your farm details to start exploring suitable options.
              </p>
            </div>
          </div>

          <div className="notice">
            <strong>Guidance status:</strong> These are general
            educational suggestions, not a live AI-generated soil report.
            Confirm suitability with local agricultural experts and a
            soil test.
          </div>

          <div className="recommend-grid">
            <article className="recommend-card">
              <div className="crop-icon">🌾</div>
              <span className="tag">Rabi crop</span>
              <h3>Wheat</h3>
              <p>
                A major regional crop. Suitability depends on irrigation,
                sowing window, variety, and soil condition.
              </p>
              <button
                className="text-btn"
                onClick={() => {
                  setActiveSection("assistant");
                  setMessage(
                    "Help me plan wheat cultivation for my farm in Kanpur."
                  );
                }}
              >
                Ask AI about wheat →
              </button>
            </article>

            <article className="recommend-card">
              <div className="crop-icon">🌼</div>
              <span className="tag">Rabi crop</span>
              <h3>Mustard</h3>
              <p>
                Can be considered as an oilseed option where local
                climate, moisture, and field conditions are suitable.
              </p>
              <button
                className="text-btn"
                onClick={() => {
                  setActiveSection("assistant");
                  setMessage(
                    "What should I consider before growing mustard in Kanpur?"
                  );
                }}
              >
                Ask AI about mustard →
              </button>
            </article>

            <article className="recommend-card">
              <div className="crop-icon">🫘</div>
              <span className="tag">Pulse crop</span>
              <h3>Chickpea</h3>
              <p>
                A pulse option to evaluate based on drainage, soil
                moisture, disease pressure, and local recommendations.
              </p>
              <button
                className="text-btn"
                onClick={() => {
                  setActiveSection("assistant");
                  setMessage(
                    "Is chickpea suitable for my soil and farm conditions?"
                  );
                }}
              >
                Ask AI about chickpea →
              </button>
            </article>
          </div>
        </div>
      );
    }

    // SOIL HEALTH

    if (activeSection === "soil") {
      return (
        <div className="page-content">
          <div className="section-heading">
            <div>
              <span className="eyebrow">UNDERSTAND YOUR LAND</span>
              <h2>Soil health</h2>
              <p>Keep your soil test results in one place.</p>
            </div>
          </div>

          <div className="soil-summary">
            <div>
              <span className="eyebrow">CURRENT SOIL PROFILE</span>
              <h3>{soilType}</h3>
              <p>{farmLocation}</p>
            </div>

            <div className="soil-symbol">🌱</div>
          </div>

          <div className="metric-grid">
            {["Soil pH", "Nitrogen (N)", "Phosphorus (P)", "Potassium (K)"].map(
              (item) => (
                <div className="metric-card" key={item}>
                  <span>{item}</span>
                  <strong>Not added</strong>
                  <small>Enter your laboratory result</small>
                </div>
              )
            )}
          </div>

          <div className="notice">
            No laboratory values have been entered. KrishiMitra will not
            estimate or invent soil readings. Add a verified soil test
            report when available.
          </div>

          <button
            className="btn btn-primary"
            onClick={() => setActiveSection("assistant")}
          >
            Ask about soil health
          </button>
        </div>
      );
    }

    // DISEASE DETECTION

    if (activeSection === "disease") {
      return (
        <div className="page-content">
          <div className="section-heading">
            <div>
              <span className="eyebrow">IMAGE-BASED PLANT CHECK</span>
              <h2>Plant disease detection</h2>
              <p>
                Choose a clear photo of the affected leaf or plant.
              </p>
            </div>
          </div>

          <div className="upload-card">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) =>
                handleImage(event.target.files?.[0])
              }
            />

            {imagePreview ? (
              <img
                className="plant-preview"
                src={imagePreview}
                alt="Selected plant"
              />
            ) : (
              <div className="upload-placeholder">
                <span>📷</span>
                <h3>Upload a plant image</h3>
                <p>
                  Use a clear, well-lit photo showing the affected area.
                </p>
              </div>
            )}

            {selectedImage && (
              <p className="file-name">{selectedImage.name}</p>
            )}

            <button
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose image
            </button>

            {selectedImage && (
              <button
                className="btn btn-light"
                onClick={() => {
                  setSelectedImage(null);
                  setImagePreview("");
                }}
              >
                Remove image
              </button>
            )}

            <div className="notice warning">
              <strong>Model integration pending:</strong> Image upload
              and preview are ready, but a trained disease-detection
              model is not connected. This page does not diagnose the
              plant yet.
            </div>
          </div>
        </div>
      );
    }

    // WEATHER

    if (activeSection === "weather") {
      const current = weatherData?.current;
      const daily = weatherData?.daily;

      return (
        <div className="page-content">
          <div className="section-heading">
            <div>
              <span className="eyebrow">LIVE FARM CONDITIONS</span>
              <h2>Weather dashboard</h2>
              <p>
                Current weather and seven-day forecast for your farm.
              </p>
            </div>

            <button
              className="btn btn-primary"
              onClick={fetchWeather}
              disabled={weatherLoading}
            >
              {weatherLoading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          {weatherLoading && !weatherData && (
            <div className="empty-feature">
              <span>☀️</span>
              <h3>Fetching weather information...</h3>
              <p>
                Connecting to the KrishiMitra weather service.
              </p>
            </div>
          )}

          {weatherError && (
            <div className="notice warning">
              <strong>Weather error:</strong> {weatherError}
              <p>
                Please check your backend connection and try again.
              </p>
              <button
                className="btn btn-light"
                onClick={fetchWeather}
              >
                Try again
              </button>
            </div>
          )}

          {current && weatherData && (
            <>
              <div className="soil-summary">
                <div>
                  <span className="eyebrow">CURRENT WEATHER</span>
                  <h3>
                    {weatherData.location.name},{" "}
                    {weatherData.location.state}
                  </h3>
                  <p>
                    {getWeatherDescription(current.weather_code)}
                  </p>
                </div>

                <div className="soil-symbol">☀️</div>
              </div>

              <div className="metric-grid">
                <div className="metric-card">
                  <span>Temperature</span>
                  <strong>{current.temperature_2m}°C</strong>
                  <small>Current temperature</small>
                </div>

                <div className="metric-card">
                  <span>Feels like</span>
                  <strong>{current.apparent_temperature}°C</strong>
                  <small>Apparent temperature</small>
                </div>

                <div className="metric-card">
                  <span>Humidity</span>
                  <strong>{current.relative_humidity_2m}%</strong>
                  <small>Relative humidity</small>
                </div>

                <div className="metric-card">
                  <span>Wind speed</span>
                  <strong>{current.wind_speed_10m} km/h</strong>
                  <small>
                    Direction: {current.wind_direction_10m}°
                  </small>
                </div>

                <div className="metric-card">
                  <span>Precipitation</span>
                  <strong>{current.precipitation} mm</strong>
                  <small>Current precipitation</small>
                </div>

                <div className="metric-card">
                  <span>Weather condition</span>
                  <strong>
                    {getWeatherDescription(current.weather_code)}
                  </strong>
                  <small>Current conditions</small>
                </div>
              </div>

              <div className="section-heading compact">
                <div>
                  <h2>7-day forecast</h2>
                  <p>
                    Daily temperature, rainfall and wind information.
                  </p>
                </div>
              </div>

              <div className="metric-grid">
                {daily.time.map((date, index) => (
                  <div className="metric-card" key={date}>
                    <span>
                      {new Date(
                        `${date}T12:00:00`
                      ).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </span>

                    <strong>
                      {daily.temperature_2m_max[index]}°C
                    </strong>

                    <small>
                      Low: {daily.temperature_2m_min[index]}°C
                    </small>

                    <small>
                      {getWeatherDescription(
                        daily.weather_code[index]
                      )}
                    </small>

                    <small>
                      Rain chance:{" "}
                      {daily.precipitation_probability_max[index]}%
                    </small>

                    <small>
                      Rainfall: {daily.precipitation_sum[index]} mm
                    </small>

                    <small>
                      Max wind: {daily.wind_speed_10m_max[index]} km/h
                    </small>
                  </div>
                ))}
              </div>

              <div className="notice">
                <strong>Farming note:</strong> Use this forecast as
                general planning information. Check local agricultural
                advisories before irrigation, spraying, or other
                weather-sensitive farm activities.
              </div>

              <small>
                Weather data provided by Open-Meteo. Last data timestamp:{" "}
                {current.time.replace("T", " ")}
              </small>
            </>
          )}
        </div>
      );
    }

    // MARKET PRICES WITH DISTRICT FILTER

    if (activeSection === "market") {
      return (
        <div className="page-content">
          <div className="section-heading">
            <div>
              <span className="eyebrow">SELL WITH BETTER INFORMATION</span>
              <h2>Market prices</h2>
              <p>
                Explore the latest reported mandi prices
                {appliedDistrict
                  ? ` in ${appliedDistrict}, Uttar Pradesh.`
                  : " across Uttar Pradesh."}
              </p>
            </div>

            <button
              className="btn btn-primary"
              onClick={() =>
                fetchMarketPrices(selectedCommodity, appliedDistrict)
              }
              disabled={marketLoading}
            >
              {marketLoading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          <div className="profile-editor">
            <div className="editor-title">
              <div>
                <h3>Filter mandi prices</h3>
                <p>
                  Select a crop and optionally enter your district.
                </p>
              </div>
            </div>

            <div className="profile-fields">
              <label>
                Commodity

                <select
                  value={selectedCommodity}
                  onChange={(event) =>
                    setSelectedCommodity(event.target.value)
                  }
                  disabled={commodityLoading}
                >
                  {marketCommodities.length === 0 && (
                    <option value="Wheat">Wheat</option>
                  )}

                  {marketCommodities.map((commodity) => (
                    <option key={commodity} value={commodity}>
                      {commodity}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                District

                <input
                  type="text"
                  value={selectedDistrict}
                  onChange={(event) =>
                    setSelectedDistrict(event.target.value)
                  }
                  placeholder="Example: Kanpur Nagar"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      setAppliedDistrict(selectedDistrict.trim());
                    }
                  }}
                />
              </label>
            </div>

            <div className="market-filter-actions">
              <button
                className="btn btn-primary"
                onClick={() =>
                  setAppliedDistrict(selectedDistrict.trim())
                }
                disabled={marketLoading}
              >
                Apply district filter
              </button>

              <button
                className="btn btn-light"
                onClick={() => {
                  setSelectedDistrict("");
                  setAppliedDistrict("");
                }}
                disabled={marketLoading}
              >
                All Uttar Pradesh
              </button>
            </div>

            {commodityLoading && (
              <small>Loading available commodities...</small>
            )}

            {appliedDistrict && (
              <small className="district-status">
                Showing results for: {appliedDistrict}, Uttar Pradesh
              </small>
            )}

            {!appliedDistrict && (
              <small className="district-status">
                Showing markets across all of Uttar Pradesh.
              </small>
            )}
          </div>

          {marketError && (
            <div className="notice warning">
              <strong>Market data error:</strong> {marketError}
              <p>
                Check that your backend is running and try again.
              </p>
              <button
                className="btn btn-light"
                onClick={() => {
                  fetchMarketCommodities();
                  fetchMarketPrices(selectedCommodity, appliedDistrict);
                }}
              >
                Try again
              </button>
            </div>
          )}

          {marketLoading && (
            <div className="empty-feature">
              <span>₹</span>
              <h3>Fetching mandi prices...</h3>
              <p>
                Connecting to the KrishiMitra market data service.
              </p>
            </div>
          )}

          {!marketLoading && !marketError && marketData.length > 0 && (
            <>
              <div className="section-heading compact">
                <div>
                  <h2>
                    {selectedCommodity} mandi prices
                    {appliedDistrict ? ` — ${appliedDistrict}` : ""}
                  </h2>
                  <p>
                    {marketData.length} reported market records found.
                  </p>
                </div>
              </div>

              <div className="metric-grid">
                {marketData.map((item, index) => (
                  <article
                    className="metric-card"
                    key={`${item.market}-${item.district}-${index}`}
                  >
                    <span>{item.market || "Mandi market"}</span>

                    <strong>
                      {formatCurrency(item.modal_price)}
                    </strong>

                    <small>Modal price per quintal</small>

                    <div className="market-details">
                      <p>
                        <strong>District:</strong>{" "}
                        {item.district || "Not available"}
                      </p>

                      <p>
                        <strong>Minimum:</strong>{" "}
                        {formatCurrency(item.min_price)}
                      </p>

                      <p>
                        <strong>Maximum:</strong>{" "}
                        {formatCurrency(item.max_price)}
                      </p>

                      <p>
                        <strong>Variety:</strong>{" "}
                        {item.variety || "Not specified"}
                      </p>

                      <p>
                        <strong>Grade:</strong>{" "}
                        {item.grade || "Not specified"}
                      </p>

                      <p>
                        <strong>Date:</strong>{" "}
                        {item.date || "Not available"}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
              <div className="market-source-notice">
                <p>
                  <strong>Data Source:</strong> AGMARKNET
                </p>

                <p>
                  Prices are based on reported mandi data from the
                  Government of India's open data platform.
                </p>

                <p>
                  <strong>Price Unit:</strong> Indian Rupees (₹) per
                  quintal (100 kg).
                </p>

                <p>
                  <strong>Note:</strong> Prices reflect the latest
                  available reported data and may not be real-time.
                  Not all markets report prices every day.
                </p>
              </div>

              <div className="notice">
                <strong>Price information:</strong> Prices are shown in
                Indian rupees per quintal (100 kg). Modal price is the
                reported price at which the most trading occurred.
                These are latest reported records, not guaranteed
                real-time quotes.
              </div>
            </>
          )}

          {!marketLoading && !marketError && marketData.length === 0 && (
            <div className="empty-feature">
              <span>📊</span>
              <h3>No reported prices found</h3>
              <p>
                {appliedDistrict
                  ? `No reported ${selectedCommodity} mandi records were returned for ${appliedDistrict}, Uttar Pradesh, in the available reporting data. Try another district or view all Uttar Pradesh markets.`
                  : `No mandi records were returned for ${selectedCommodity} in Uttar Pradesh for the available reporting data. Try another crop or refresh later.`}
              </p>

              {appliedDistrict && (
                <button
                  className="btn btn-primary"
                  onClick={showAllUttarPradeshPrices}
                >
                  View All Uttar Pradesh Prices
                </button>
              )}

              {!appliedDistrict && (
                <button
                  className="btn btn-primary"
                  onClick={() =>
                    fetchMarketPrices(selectedCommodity, appliedDistrict)
                  }
                >
                  Check again
                </button>
              )}
            </div>
          )}

          <div className="notice">
            <strong>Data source:</strong> AGMARKNET mandi price data,
            accessed through the mandi data API. Prices may vary by
            market and reporting date. Confirm the latest rate with
            your local mandi before selling.
          </div>

          <button
            className="btn btn-light"
            onClick={() => {
              setActiveSection("assistant");
              setMessage(
                `Help me understand the current ${selectedCommodity} mandi prices ${appliedDistrict
                  ? `in ${appliedDistrict}, Uttar Pradesh`
                  : "in Uttar Pradesh"
                } and how to decide when to sell.`
              );
            }}
          >
            Ask AI about {selectedCommodity} prices
          </button>
        </div>
      );
    }

    // BREAK-EVEN AND PROFIT CALCULATOR

    if (activeSection === "profit") {
      return (
        <div className="page-content">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                SMART FARMING FINANCIAL TOOLS
              </span>

              <h2>Break-Even & Profit Calculator</h2>

              <p>
                Calculate your farming expenses, production cost,
                break-even price and estimated profit.
              </p>
            </div>

            <button
              className="btn btn-light"
              onClick={resetCalculator}
            >
              ↻ Reset calculator
            </button>
          </div>

          <div className="notice">
            <strong>Important:</strong> The starting numbers are
            illustrative examples, not verified farm data. Enter your
            actual expenses and expected production for a more useful
            estimate. All expense inputs below are per acre.
          </div>

          <div className="profile-editor">
            <div className="editor-title">
              <div>
                <h3>1. Crop and production details</h3>
                <p>
                  Enter the area you are cultivating and your expected yield.
                </p>
              </div>
            </div>

            <div className="profile-fields">
              <label>
                Crop name

                <select
                  value={calculatorCrop}
                  onChange={(event) =>
                    setCalculatorCrop(event.target.value)
                  }
                >
                  <option value="Wheat">Wheat</option>
                  <option value="Rice">Rice</option>
                  <option value="Mustard">Mustard</option>
                  <option value="Maize">Maize</option>
                  <option value="Potato">Potato</option>
                  <option value="Chickpea">Chickpea</option>
                  <option value="Sugarcane">Sugarcane</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              {renderNumberInput(
                "Farm area",
                farmArea,
                setFarmArea,
                "Acres"
              )}

              {renderNumberInput(
                "Expected yield per acre",
                yieldPerAcre,
                setYieldPerAcre,
                "Quintals"
              )}

              {renderNumberInput(
                "Expected selling price",
                sellingPrice,
                setSellingPrice,
                "₹ / Quintal"
              )}
            </div>
          </div>

          <div className="profile-editor">
            <div className="editor-title">
              <div>
                <h3>2. Farming expenses per acre</h3>
                <p>
                  Enter the amount you expect to spend on each activity.
                </p>
              </div>
            </div>

            <div className="profile-fields">
              {renderNumberInput(
                "Seeds",
                seedCost,
                setSeedCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Fertilizers",
                fertilizerCost,
                setFertilizerCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Pesticides",
                pesticideCost,
                setPesticideCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Irrigation",
                irrigationCost,
                setIrrigationCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Labour",
                labourCost,
                setLabourCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Machinery and equipment",
                machineryCost,
                setMachineryCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Transport and storage",
                transportCost,
                setTransportCost,
                "₹ / Acre"
              )}

              {renderNumberInput(
                "Other expenses",
                otherCost,
                setOtherCost,
                "₹ / Acre"
              )}
            </div>

            <div className="calculator-total">
              <span>Total expenses per acre</span>
              <strong>{formatCurrency(totalCostPerAcre)}</strong>
            </div>
          </div>

          <div className="section-heading compact">
            <div>
              <span className="eyebrow">YOUR FARMING ESTIMATE</span>
              <h2>3. Calculated results</h2>
              <p>
                Results automatically update when you change an input.
              </p>
            </div>
          </div>

          <div className="metric-grid">
            <div className="metric-card">
              <span>Total production</span>
              <strong>{totalProduction.toFixed(2)} Q</strong>
              <small>
                {farmArea} acres × {yieldPerAcre} quintals
              </small>
            </div>

            <div className="metric-card">
              <span>Total farming cost</span>
              <strong>{formatCurrency(totalCost)}</strong>
              <small>
                Total expenses for {farmArea} acres
              </small>
            </div>

            <div className="metric-card">
              <span>Expected revenue</span>
              <strong>{formatCurrency(totalRevenue)}</strong>
              <small>
                Before subtracting expenses
              </small>
            </div>

            <div className="metric-card">
              <span>Cost per quintal</span>
              <strong>{formatCurrency(costPerQuintal)}</strong>
              <small>
                Your production cost for one quintal
              </small>
            </div>

            <div className="metric-card">
              <span>Break-even selling price</span>
              <strong>{formatCurrency(breakEvenPrice)}</strong>
              <small>
                Minimum price per quintal to cover costs
              </small>
            </div>

            <div className="metric-card">
              <span>Profit per acre</span>
              <strong>{formatCurrency(profitPerAcre)}</strong>
              <small>
                Estimated profit or loss per acre
              </small>
            </div>
          </div>

          <div className="metric-card profit-result">
            <span>Estimated net profit / loss</span>

            <h1
              style={{
                color: isProfit
                  ? "#22c55e"
                  : isLoss
                    ? "#ef4444"
                    : "inherit",
                margin: "12px 0",
              }}
            >
              {formatCurrency(netProfit)}
            </h1>

            <strong>
              {isProfit
                ? "Your estimated revenue is higher than your farming cost."
                : isLoss
                  ? "Your estimated revenue is lower than your farming cost."
                  : "Your revenue and farming costs are equal."}
            </strong>

            <p>
              Estimated profit margin: {profitMargin.toFixed(2)}%
            </p>
          </div>

          <div className="profile-editor">
            <div className="editor-title">
              <div>
                <h3>4. Break-even price analysis</h3>
                <p>
                  Compare your expected selling price with the price
                  needed to recover your costs.
                </p>
              </div>
            </div>

            <div className="metric-grid">
              <div className="metric-card">
                <span>Your expected selling price</span>
                <strong>{formatCurrency(sellingPrice)}</strong>
                <small>Per quintal</small>
              </div>

              <div className="metric-card">
                <span>Break-even price</span>
                <strong>{formatCurrency(breakEvenPrice)}</strong>
                <small>Per quintal</small>
              </div>

              <div className="metric-card">
                <span>Difference</span>
                <strong>
                  {formatCurrency(sellingPrice - breakEvenPrice)}
                </strong>
                <small>
                  {sellingPrice >= breakEvenPrice
                    ? "Above break-even price"
                    : "Below break-even price"}
                </small>
              </div>
            </div>

            {totalProduction === 0 ? (
              <div className="notice warning">
                Enter a farm area and expected yield greater than zero
                to calculate the break-even price.
              </div>
            ) : (
              <div className="notice">
                {sellingPrice > breakEvenPrice ? (
                  <strong>
                    Your expected selling price is above the break-even
                    price. Your estimate shows a profit.
                  </strong>
                ) : sellingPrice < breakEvenPrice ? (
                  <strong>
                    Your expected selling price is below the break-even
                    price. Your estimate shows a loss.
                  </strong>
                ) : (
                  <strong>
                    Your expected selling price equals your break-even
                    price. You are covering your estimated costs.
                  </strong>
                )}
              </div>
            )}
          </div>

          <div className="notice">
            <strong>How the calculator works:</strong>

            <p>
              Total production = Farm area × Yield per acre
            </p>

            <p>
              Total cost = Total farm area × Total expenses per acre
            </p>

            <p>
              Expected revenue = Total production × Selling price
            </p>

            <p>
              Cost per quintal = Total cost ÷ Total production
            </p>

            <p>
              Break-even price = Total cost ÷ Total production
            </p>

            <p>
              Net profit / loss = Expected revenue − Total cost
            </p>

            <p>
              Profit margin = (Net profit ÷ Expected revenue) × 100
            </p>
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setActiveSection("assistant");

              setMessage(
                `Please explain my ${calculatorCrop} farming break-even and profit calculation. My farm area is ${farmArea} acres, expected yield is ${yieldPerAcre} quintals per acre, and selling price is ${sellingPrice} rupees per quintal. My expenses per acre are: seeds ${seedCost}, fertilizers ${fertilizerCost}, pesticides ${pesticideCost}, irrigation ${irrigationCost}, labour ${labourCost}, machinery ${machineryCost}, transport and storage ${transportCost}, and other expenses ${otherCost} rupees. My total production is ${totalProduction} quintals, total cost is ${totalCost} rupees, expected revenue is ${totalRevenue} rupees, break-even price is ${breakEvenPrice} rupees per quintal, and estimated net profit or loss is ${netProfit} rupees. Explain these results in simple language and suggest ways to manage costs.`
              );
            }}
          >
            Ask KrishiMitra AI to explain my results
          </button>
        </div>
      );
    }

    // MAIN OVERVIEW

    return (
      <div className="page-content">
        <div className="welcome-banner">
          <div>
            <span className="eyebrow">SMART FARMING, SIMPLIFIED</span>

            <h1>
              Namaste, Farmer! <span>🌿</span>
            </h1>

            <p>
              Your digital companion for smarter agricultural decisions.
            </p>

            <button
              className="btn btn-white"
              onClick={() => setActiveSection("assistant")}
            >
              Talk to KrishiMitra →
            </button>
          </div>

          <div className="banner-art">🌾</div>
        </div>

        <div className="section-heading compact">
          <div>
            <h2>Farm overview</h2>
            <p>Your editable farm profile and available tools.</p>
          </div>

          <button
            className="btn btn-light"
            onClick={() => setProfileSaved(false)}
          >
            Edit profile
          </button>
        </div>

        <div className="metric-grid profile-grid">
          <div className="metric-card">
            <span>Farm location</span>
            <strong>{farmLocation}</strong>
            <small>Current profile</small>
          </div>

          <div className="metric-card">
            <span>Farm size</span>
            <strong>{farmSize}</strong>
            <small>Total area</small>
          </div>

          <div className="metric-card">
            <span>Soil type</span>
            <strong>{soilType}</strong>
            <small>Soil profile</small>
          </div>

          <div className="metric-card">
            <span>Main crop</span>
            <strong>{mainCrop}</strong>
            <small>Crop profile</small>
          </div>
        </div>

        <div className="profile-editor">
          <div className="editor-title">
            <div>
              <h3>Farm profile</h3>
              <p>
                Update these details to make your AI conversations
                more relevant.
              </p>
            </div>

            {profileSaved && (
              <span className="saved-label">✓ Updated</span>
            )}
          </div>

          <div className="profile-fields">
            <label>
              Farm location
              <input
                value={farmLocation}
                onChange={(event) => {
                  setFarmLocation(event.target.value);
                  setProfileSaved(false);
                }}
              />
            </label>

            <label>
              Farm size
              <input
                value={farmSize}
                onChange={(event) => {
                  setFarmSize(event.target.value);
                  setProfileSaved(false);
                }}
              />
            </label>

            <label>
              Soil type
              <input
                value={soilType}
                onChange={(event) => {
                  setSoilType(event.target.value);
                  setProfileSaved(false);
                }}
              />
            </label>

            <label>
              Main crop
              <input
                value={mainCrop}
                onChange={(event) => {
                  setMainCrop(event.target.value);
                  setProfileSaved(false);
                }}
              />
            </label>
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setProfileSaved(true);

              addMessage(
                "KRISHIMITRA AI",
                `Your profile on this page is updated: ${farmLocation}, ${farmSize}, ${soilType}, main crop ${mainCrop}. Tell me if you would like me to use these details in a farming discussion.`
              );
            }}
          >
            Save profile on this page
          </button>

          <small>
            These profile fields are currently kept in this page session;
            they are not yet synced to the backend memory database.
          </small>
        </div>

        <div className="section-heading compact">
          <div>
            <h2>Farming tools</h2>
            <p>Choose a section to explore.</p>
          </div>
        </div>

        <div className="tool-grid">
          {NAV_ITEMS.filter(
            ([id]) => id !== "overview"
          ).map(([id, label, icon]) => (
            <button
              className="tool-card"
              key={id}
              onClick={() => setActiveSection(id)}
            >
              <span>{icon}</span>
              <strong>{label}</strong>
              <small>Open section →</small>
            </button>
          ))}
        </div>

        <div className="notice">
          <strong>Project status:</strong> AI chat, farming memory,
          live weather, reported mandi market prices, and the break-even
          calculator are connected. Trained plant-disease analysis
          is still pending.
        </div>
      </div>
    );
  };

  // MEMORY DASHBOARD

  if (showMemoryDashboard) {
    return (
      <div className="app-shell memory-screen">
        <header className="topbar">
          <button
            className="brand"
            onClick={() => setShowMemoryDashboard(false)}
          >
            <span className="brand-mark">🌱</span>

            <span>
              KrishiMitra <b>AI</b>
            </span>
          </button>

          <button
            className="btn btn-light"
            onClick={() => setShowMemoryDashboard(false)}
          >
            ← Back to dashboard
          </button>
        </header>

        <main className="memory-page">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                PERSONAL FARMING CONTEXT
              </span>

              <h1>Memory dashboard</h1>

              <p>
                Review and manage facts saved by your assistant.
              </p>
            </div>

            <button
              className="btn btn-light"
              onClick={fetchMemories}
            >
              ↻ Refresh
            </button>
          </div>

          <div className="memory-editor">
            <h3>
              {editingMemoryId !== null
                ? "Edit memory"
                : "Add a memory"}
            </h3>

            <textarea
              rows={3}
              value={memoryContent}
              onChange={(event) =>
                setMemoryContent(event.target.value)
              }
              placeholder="Example: My farm is in Kanpur and I grow wheat on black soil."
            />

            <div className="memory-buttons">
              <button
                className="btn btn-primary"
                onClick={saveMemory}
                disabled={
                  memorySaving || !memoryContent.trim()
                }
              >
                {memorySaving
                  ? "Saving..."
                  : editingMemoryId !== null
                    ? "Update memory"
                    : "Save memory"}
              </button>

              <button
                className="btn btn-light"
                onClick={() => {
                  setMemoryContent("");
                  setEditingMemoryId(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>

          {memoryError && (
            <p className="error-text">{memoryError}</p>
          )}

          {memoryNotice && (
            <p className="success-text">{memoryNotice}</p>
          )}

          <div className="memory-list-header">
            <h2>Saved memories ({memories.length})</h2>

            <button
              className="text-btn danger-text"
              onClick={clearAllMemories}
            >
              Clear all memories
            </button>
          </div>

          {memoryLoading ? (
            <p>Loading memories...</p>
          ) : memories.length === 0 ? (
            <div className="empty-feature">
              <span>🧠</span>
              <h3>No saved memories yet</h3>
              <p>
                As you discuss your farm with KrishiMitra, useful
                details may be saved here.
              </p>
            </div>
          ) : (
            <div className="memory-list">
              {memories.map((item) => (
                <article
                  className="memory-item"
                  key={item.id}
                >
                  <p>{item.content}</p>

                  <div>
                    <button
                      className="text-btn"
                      onClick={() => {
                        setEditingMemoryId(item.id);
                        setMemoryContent(item.content);

                        window.scrollTo({
                          top: 0,
                          behavior: "smooth",
                        });
                      }}
                    >
                      Edit
                    </button>

                    <button
                      className="text-btn danger-text"
                      onClick={() => deleteMemory(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  // MAIN APPLICATION LAYOUT

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => setActiveSection("overview")}
        >
          <span className="brand-mark">🌱</span>

          <span>
            KrishiMitra <b>AI</b>
          </span>
        </button>

        <div className="sidebar-label">WORKSPACE</div>

        <nav>
          {NAV_ITEMS.map(([id, label, icon]) => (
            <button
              key={id}
              className={`nav-item ${activeSection === id ? "selected" : ""
                }`}
              onClick={() => setActiveSection(id)}
            >
              <span className="nav-icon">{icon}</span>
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="online-indicator">
            <span />
            AI backend connection
          </div>

          <button
            className="nav-item memory-link"
            onClick={() => setShowMemoryDashboard(true)}
          >
            <span className="nav-icon">🧠</span>
            Memory dashboard
          </button>

          <div className="sidebar-version">
            KRISHIMITRA AI · COLLEGE PROJECT
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand">
            <span>🌱</span> KrishiMitra AI
          </div>

          <div className="topbar-context">
            <span className="status-dot" />
            Smart farming assistant
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-light memory-top"
              onClick={() => setShowMemoryDashboard(true)}
            >
              🧠 Memories
            </button>

            <div className="user-avatar">F</div>
          </div>
        </header>

        {renderSection()}

        <footer className="app-footer">
          KrishiMitra AI
          <span>·</span>
          Supporting informed farming decisions
        </footer>
      </main>
    </div>
  );
}

export default App;
