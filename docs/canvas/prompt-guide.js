"use strict";

const promptNav = document.getElementById("promptNav");
const promptCount = document.getElementById("promptCount");
const promptList = document.getElementById("promptList");
const loadStatus = document.getElementById("loadStatus");
const copyStatus = document.getElementById("copyStatus");
const retryButton = document.getElementById("retryButton");
let activeObserver = null;

function setActiveNavItem(index) {
  promptNav.querySelectorAll(".prompt-nav-item").forEach((item) => {
    item.classList.toggle("active", Number(item.dataset.index) === index);
  });
}

function createNodesFromPrompt(item) {
  if (window.parent === window) return;
  window.parent.postMessage({
    type: "prompt-guide:create-nodes",
    content: item.content,
    images: item.images || [],
  }, location.origin);
}

function buildActionButtons(item, { copyLabel, createLabel, buttonClass = "" }) {
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  if (buttonClass) copyButton.className = buttonClass;
  copyButton.textContent = copyLabel;
  copyButton.title = `复制「${item.title}」的内容`;
  copyButton.setAttribute("aria-label", `复制 ${item.title} 的内容`);
  copyButton.addEventListener("click", () => copyPrompt(item.content, copyButton, item.title));

  const createButton = document.createElement("button");
  createButton.type = "button";
  if (buttonClass) createButton.className = `${buttonClass} primary`;
  createButton.textContent = createLabel;
  createButton.title = window.parent === window
    ? "请从画布中的提示词指南打开此页面，以创建节点。"
    : `使用「${item.title}」创建节点`;
  createButton.setAttribute("aria-label", `使用 ${item.title} 创建节点`);
  createButton.disabled = window.parent === window;
  createButton.addEventListener("click", () => createNodesFromPrompt(item));

  return [copyButton, createButton];
}

async function copyPrompt(content, button, title) {
  button.disabled = true;
  copyStatus.textContent = "";
  try {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(content);
        copied = true;
      } catch { /* Fall back when clipboard permission is unavailable. */ }
    }
    if (!copied) {
      const input = document.createElement("textarea");
      input.value = content;
      input.className = "copy-fallback";
      document.body.appendChild(input);
      try {
        input.focus();
        input.select();
        copied = document.execCommand("copy");
      } finally {
        input.remove();
        button.focus();
      }
    }
    if (!copied) throw new Error("Clipboard unavailable");
    copyStatus.textContent = `已复制「${title}」的内容。`;
    if (window.parent !== window) {
      window.parent.postMessage({ type: "prompt-guide:close" }, location.origin);
    }
  } catch {
    copyStatus.textContent = "复制失败，请选中提示词正文后手动复制。";
  } finally {
    button.disabled = false;
  }
}

async function loadPrompts() {
  if (retryButton.disabled) return;
  retryButton.disabled = true;
  activeObserver?.disconnect();
  activeObserver = null;
  promptNav.replaceChildren();
  promptList.replaceChildren();
  promptCount.textContent = "0";
  copyStatus.textContent = "";
  loadStatus.textContent = "正在读取提示词…";
  try {
    const response = await fetch("prompt-guide.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const config = await response.json();
    if (config?.version !== 1 || !Array.isArray(config.prompts)
        || config.prompts.some((item) => !item || typeof item.title !== "string" || !item.title.trim()
          || typeof item.content !== "string" || !item.content.trim())) {
      throw new Error("需要 version: 1 和 prompts 数组，每项必须含非空 title、content。");
    }
    if (config.prompts.some((item) => item.images !== undefined
        && (!Array.isArray(item.images) || item.images.some((name) => typeof name !== "string"
          || !name.trim() || /[/\\]/.test(name) || name === "." || name === "..")))) {
      throw new Error("images 必须是图片文件名数组（含扩展名），无需填写 img/ 路径。");
    }
    const cards = [];
    config.prompts.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "prompt-card";
      card.id = `prompt-card-${index}`;
      card.dataset.index = String(index);

      const navItem = document.createElement("div");
      navItem.className = "prompt-nav-item";
      navItem.dataset.index = String(index);
      const jumpButton = document.createElement("button");
      jumpButton.type = "button";
      jumpButton.className = "prompt-nav-jump";
      jumpButton.title = item.title;
      const indexSpan = document.createElement("span");
      indexSpan.className = "prompt-nav-index";
      indexSpan.textContent = String(index + 1).padStart(2, "0");
      const titleSpan = document.createElement("span");
      titleSpan.className = "prompt-nav-title";
      titleSpan.textContent = item.title;
      jumpButton.append(indexSpan, titleSpan);
      jumpButton.addEventListener("click", () => {
        setActiveNavItem(index);
        card.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const navActions = document.createElement("div");
      navActions.className = "prompt-nav-actions";
      navActions.append(...buildActionButtons(item, {
        copyLabel: "复制",
        createLabel: "创建",
        buttonClass: "nav-action-btn",
      }));
      navItem.append(jumpButton, navActions);
      promptNav.appendChild(navItem);

      const header = document.createElement("header");
      const title = document.createElement("h2");
      title.textContent = item.title;
      const actions = document.createElement("div");
      actions.className = "prompt-actions";
      actions.append(...buildActionButtons(item, {
        copyLabel: "复制内容",
        createLabel: "创建节点",
      }));
      const content = document.createElement("p");
      content.className = "prompt-content";
      content.textContent = item.content;
      header.append(title, actions);
      card.append(header, content);
      if (item.images?.length) {
        const gallery = document.createElement("div");
        gallery.className = "prompt-images";
        item.images.forEach((name, imageIndex) => {
          const figure = document.createElement("figure");
          const image = document.createElement("img");
          image.alt = `图片${imageIndex + 1}：${name}`;
          image.loading = "lazy";
          const caption = document.createElement("figcaption");
          caption.textContent = `图片${imageIndex + 1} · ${name}`;
          image.addEventListener("error", () => {
            image.hidden = true;
            caption.textContent = `图片${imageIndex + 1} · ${name}（加载失败，请检查文件名）`;
          });
          image.src = `img/${encodeURIComponent(name)}`;
          figure.append(image, caption);
          gallery.appendChild(figure);
        });
        card.appendChild(gallery);
      }
      promptList.appendChild(card);
      cards.push(card);
    });

    promptCount.textContent = String(config.prompts.length);
    if (config.prompts.length) {
      setActiveNavItem(0);
      if ("IntersectionObserver" in window) {
        activeObserver = new IntersectionObserver((entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          if (visible) setActiveNavItem(Number(visible.target.dataset.index));
        }, { rootMargin: "-10% 0px -65% 0px", threshold: 0 });
        cards.forEach((card) => activeObserver.observe(card));
      }
      loadStatus.textContent = `共 ${config.prompts.length} 组提示词`;
    } else {
      const emptyNav = document.createElement("p");
      emptyNav.className = "prompt-nav-empty";
      emptyNav.textContent = "暂无可用提示词";
      promptNav.appendChild(emptyNav);
      loadStatus.textContent = "暂无提示词，请在 canvas/prompt-guide.json 中添加。";
    }
  } catch (error) {
    const emptyNav = document.createElement("p");
    emptyNav.className = "prompt-nav-empty";
    emptyNav.textContent = "提示词加载失败";
    promptNav.appendChild(emptyNav);
    loadStatus.textContent = `提示词加载失败：${error.message} 请检查 canvas/prompt-guide.json。`;
  } finally {
    retryButton.disabled = false;
  }
}

window.addEventListener("message", (event) => {
  if (event.origin === location.origin && event.source === window.parent && event.data?.type === "prompt-guide:open") {
    copyStatus.textContent = "";
  }
});
retryButton.addEventListener("click", loadPrompts);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && window.parent !== window) {
    window.parent.postMessage({ type: "prompt-guide:close" }, location.origin);
  }
});
loadPrompts();
