
const input = document.getElementById("userInput");
const chatForm = document.getElementById("chatForm");
const sendBtn = document.getElementById("sendBtn");
const messagesEl = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const chatArea = document.getElementById("chatArea");
const historyEl = document.getElementById("history");

const imageInput = document.getElementById("imageInput");
const uploadBtn = document.getElementById("uploadBtn");
const imagePreview = document.getElementById("imagePreview");
const previewImage = document.getElementById("previewImage");
const removeImageBtn = document.getElementById("removeImage");
const micBtn = document.getElementById("micBtn");

let chats = loadChats();
let currentChatId = null;
let selectedImage = null;
let busy = false;
let recognition = null;

/* STORAGE */

function loadChats() {
  try {
    return JSON.parse(localStorage.getItem("nexa_chats")) || [];
  } catch {
    return [];
  }
}

function saveChats() {
  try {
    localStorage.setItem("nexa_chats", JSON.stringify(chats));
  } catch (error) {
    console.warn("Suhbatlarni saqlashda xatolik:", error);
  }
}

function getCurrentChat() {
  return chats.find((chat) => chat.id === currentChatId);
}

function createChat() {
  const chat = {
    id: crypto.randomUUID(),
    title: "Yangi suhbat",
    messages: []
  };

  chats.unshift(chat);
  currentChatId = chat.id;

  saveChats();
  renderHistory();
  renderChat();

  return chat;
}

/* HISTORY */

function renderHistory() {
  historyEl.innerHTML = "";

  chats.forEach((chat) => {
    const button = document.createElement("button");
    button.className = "history-item";

    if (chat.id === currentChatId) {
      button.classList.add("active");
    }

    const icon = document.createElement("span");
    icon.textContent = "💬";

    const title = document.createElement("span");
    title.textContent = chat.title || "Yangi suhbat";

    button.append(icon, title);

    button.addEventListener("click", () => {
      if (busy) return;

      currentChatId = chat.id;
      renderChat();
      renderHistory();

      document.getElementById("sidebar").classList.remove("open");
    });

    historyEl.appendChild(button);
  });
}

/* MESSAGE UI */

function addMessage(role, content, image = null) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;

  const body = document.createElement("div");
  body.className = "message-body";

  const contentEl = document.createElement("div");
  contentEl.className = "message-content";

  if (image?.data) {
    const img = document.createElement("img");
    img.className = "message-image";
    img.alt = "Suhbat rasmi";
    img.src = `data:${image.mimeType || "image/jpeg"};base64,${image.data}`;

    contentEl.appendChild(img);
  }

  if (content) {
    const textEl = document.createElement("div");
    textEl.textContent = content;
    contentEl.appendChild(textEl);
  }

  body.appendChild(contentEl);
  wrapper.appendChild(body);
  messagesEl.appendChild(wrapper);

  return contentEl;
}

function renderChat() {
  messagesEl.innerHTML = "";

  const chat = getCurrentChat();

  if (!chat || !chat.messages.length) {
    welcome.style.display = "block";
    return;
  }

  welcome.style.display = "none";

  chat.messages.forEach((message) => {
    const element = addMessage(
      message.role,
      message.content,
      message.image || null
    );

    if (message.role === "assistant" && !message.image) {
      renderMarkdown(element, message.content);
    }
  });

  scrollBottom();
}

function scrollBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

/* MARKDOWN */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[char];
  });
}

function renderMarkdown(element, markdown) {
  if (!markdown) {
    element.innerHTML = "";
    return;
  }

  let text = escapeHTML(markdown);

  const codeBlocks = [];

  text = text.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (match, lang, code) => {
    const index = codeBlocks.length;

    codeBlocks.push({
      language: lang || "code",
      code: code.replace(/\n$/, "")
    });

    return `%%CODE_BLOCK_${index}%%`;
  });

  text = text
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");

  const lines = text.split("\n");
  const output = [];
  let listType = null;

  function closeList() {
    if (listType) {
      output.push(`</${listType}>`);
      listType = null;
    }
  }

  for (const line of lines) {
    const unordered = line.match(/^\s*[-*]\s+(.+)/);
    const ordered = line.match(/^\s*\d+\.\s+(.+)/);

    if (unordered) {
      if (listType !== "ul") {
        closeList();
        output.push("<ul>");
        listType = "ul";
      }

      output.push(`<li>${unordered[1]}</li>`);
      continue;
    }

    if (ordered) {
      if (listType !== "ol") {
        closeList();
        output.push("<ol>");
        listType = "ol";
      }

      output.push(`<li>${ordered[1]}</li>`);
      continue;
    }

    closeList();

    if (!line.trim()) {
      output.push("");
    } else if (
      /^<h[1-3]>/.test(line) ||
      /^<blockquote>/.test(line) ||
      /^%%CODE_BLOCK_\d+%%$/.test(line)
    ) {
      output.push(line);
    } else {
      output.push(`<p>${line}</p>`);
    }
  }

  closeList();

  let html = output.join("\n");

  html = html.replace(/%%CODE_BLOCK_(\d+)%%/g, (match, index) => {
    const block = codeBlocks[Number(index)];

    return `
      <div class="code-wrapper">
        <button class="code-copy" type="button">Copy</button>
        <pre><code>${escapeHTML(block.code)}</code></pre>
      </div>
    `;
  });

  element.innerHTML = html;

  element.querySelectorAll(".code-copy").forEach((button) => {
    button.addEventListener("click", async () => {
      const code = button.nextElementSibling?.innerText || "";

      try {
        await navigator.clipboard.writeText(code);
        button.textContent = "Copied!";
      } catch {
        button.textContent = "Xatolik";
      }

      setTimeout(() => {
        button.textContent = "Copy";
      }, 1500);
    });
  });
}

/* IMAGE UPLOAD */

uploadBtn.addEventListener("click", () => {
  imageInput.click();
});

imageInput.addEventListener("change", async () => {
  const file = imageInput.files?.[0];

  if (!file) return;

  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    alert("Faqat PNG, JPG yoki WEBP rasm tanlang.");
    imageInput.value = "";
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    alert("Rasm hajmi 10 MB dan kichik bo‘lishi kerak.");
    imageInput.value = "";
    return;
  }

  try {
    selectedImage = await compressImage(file);

    previewImage.src =
      `data:${selectedImage.mimeType};base64,${selectedImage.data}`;

    imagePreview.hidden = false;
  } catch (error) {
    alert("Rasmni ochishda xatolik: " + error.message);
  }
});

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 1200;

        let width = image.width;
        let height = image.height;

        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);

          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, width, height);

        const dataURL = canvas.toDataURL("image/jpeg", 0.82);

        resolve({
          mimeType: "image/jpeg",
          data: dataURL.split(",")[1]
        });
      };

      image.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
      image.src = reader.result;
    };

    reader.onerror = () => reject(new Error("Faylni o‘qib bo‘lmadi."));
    reader.readAsDataURL(file);
  });
}

removeImageBtn.addEventListener("click", () => {
  selectedImage = null;
  imageInput.value = "";
  imagePreview.hidden = true;
  previewImage.src = "";
});

/* SEND MESSAGE */

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const text = input.value.trim();

  if ((!text && !selectedImage) || busy) return;

  await sendMessage(text, selectedImage);
});

async function sendMessage(text, image = null) {
  if (busy) return;

  if (!currentChatId) {
    createChat();
  }

  const chat = getCurrentChat();

  const userMessage = {
    role: "user",
    content: text,
    ...(image ? { image } : {})
  };

  chat.messages.push(userMessage);

  if (chat.messages.length === 1) {
    chat.title = text ? text.slice(0, 35) : "Rasm tahlili";
  }

  welcome.style.display = "none";

  addMessage("user", text, image);

  input.value = "";
  input.style.height = "auto";

  selectedImage = null;
  imageInput.value = "";
  imagePreview.hidden = true;
  previewImage.src = "";

  busy = true;
  sendBtn.disabled = true;
  uploadBtn.disabled = true;

  const assistantElement = addMessage("assistant", "...");
  scrollBottom();

  let assistantText = "";

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        history: chat.messages
      })
    });

    if (!response.ok) {
      let errorMessage = "Server bilan bog‘lanishda xatolik.";

      try {
        const data = await response.json();
        errorMessage = data.error || errorMessage;
      } catch {}

      throw new Error(errorMessage);
    }

    if (!response.body) {
      throw new Error("Server javob oqimini qaytarmadi.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";

    assistantElement.textContent = "";

    while (true) {
      const { value, done } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split("\n\n");
      buffer = events.pop() || "";

      for (const eventText of events) {
        const line = eventText
          .split("\n")
          .find((item) => item.startsWith("data: "));

        if (!line) continue;

        const data = line.slice(6);

        if (data === "[DONE]") continue;

        let parsed;

        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }

        if (parsed.error) {
          throw new Error(parsed.error);
        }

        if (parsed.text) {
          assistantText += parsed.text;
          renderMarkdown(assistantElement, assistantText);
          scrollBottom();
        }
      }
    }

    if (!assistantText.trim()) {
      assistantText = "AI javob qaytarmadi.";
      assistantElement.textContent = assistantText;
    }

    chat.messages.push({
      role: "assistant",
      content: assistantText
    });

  } catch (error) {
    assistantText = "Xatolik: " + error.message;
    assistantElement.textContent = assistantText;

    chat.messages.push({
      role: "assistant",
      content: assistantText
    });

  } finally {
    busy = false;
    sendBtn.disabled = false;
    uploadBtn.disabled = false;

    saveChats();
    renderHistory();
    scrollBottom();
    input.focus();
  }
}

/* MICROPHONE */

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "uz-UZ";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    micBtn.classList.add("recording");
    micBtn.textContent = "⏺";
  };

  recognition.onend = () => {
    micBtn.classList.remove("recording");
    micBtn.textContent = "🎤";
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;

    input.value += (input.value ? " " : "") + transcript;
    input.dispatchEvent(new Event("input"));
  };

  recognition.onerror = (event) => {
    console.error("MICROPHONE ERROR:", event.error);
    micBtn.classList.remove("recording");
    micBtn.textContent = "🎤";
  };

  micBtn.addEventListener("click", () => {
    try {
      recognition.start();
    } catch {
      recognition.stop();
    }
  });

} else {
  micBtn.addEventListener("click", () => {
    alert("Brauzeringiz ovoz orqali yozishni qo‘llab-quvvatlamaydi.");
  });
}

/* INPUT RESIZE */

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 180) + "px";
});

/* ENTER TO SEND */

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();

    if (!busy) {
      chatForm.requestSubmit();
    }
  }
});

/* SUGGESTIONS */

document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.textContent
      .replace(/^[^\wА-Яа-яЁё]+/u, "")
      .trim();

    input.focus();
    input.dispatchEvent(new Event("input"));
  });
});

/* NEW CHAT */

document.getElementById("newChat").addEventListener("click", () => {
  if (busy) return;

  createChat();
  document.getElementById("sidebar").classList.remove("open");
  input.focus();
});

/* CLEAR CHAT */

document.getElementById("clearChat").addEventListener("click", () => {
  if (busy) return;

  const chat = getCurrentChat();

  if (!chat) {
    messagesEl.innerHTML = "";
    welcome.style.display = "block";
    return;
  }

  chat.messages = [];
  chat.title = "Yangi suhbat";

  saveChats();
  renderChat();
  renderHistory();
});

/* MOBILE SIDEBAR */

document.getElementById("menuBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

/* START */

if (chats.length > 0) {
  currentChatId = chats[0].id;
}

renderHistory();
renderChat();
