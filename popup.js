const $ = id => document.getElementById(id);
let tab;

init();
async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isWeb = /^https?:/.test(tab?.url || "");
  const enhancedPdfReader = isEnhancedPdfReader(tab?.url || "");
  $("translate").disabled = !isWeb;
  $("pdf").disabled = !isWeb;
  if (enhancedPdfReader) {
    $("translate").disabled = true;
    $("translate").textContent = "此页面是论文 PDF 阅读器";
    $("original").disabled = true;
    $("translated").disabled = true;
    $("pdf").textContent = "解析 PDF 并在科研译镜中打开";
    $("pdf").classList.remove("secondary");
    $("pdf").classList.add("primary");
    setStatus("检测到增强型 PDF。请使用绿色按钮，不要翻译阅读器网页。", false, true);
    return;
  }
  try {
    const s = await chrome.tabs.sendMessage(tab.id, { type: "GET_STATUS" });
    if (s?.running) setStatus("翻译正在进行中…");
    else if (s?.count) setStatus(s.translated ? `正在显示译文（${s.count} 段）` : `已缓存译文（${s.count} 段）`);
  } catch {}
}

function isEnhancedPdfReader(value) {
  try {
    const url = new URL(value);
    const path = url.pathname.toLowerCase();
    return /\/doi\/epdf\//.test(path)
      || /\/stamp\/stamp\.jsp$/.test(path)
      || /\/enhanced-reader\//.test(path)
      || /\/pdf-reader\//.test(path);
  } catch { return false; }
}

$("translate").onclick = async () => {
  setStatus("已开始翻译，可关闭此窗口");
  try {
    const result = await chrome.tabs.sendMessage(tab.id, { type: "TRANSLATE_PAGE" });
    setStatus(result?.ok ? `完成：${result.count} 段` : result?.error || "翻译失败", !result?.ok);
  } catch { setStatus("此页面无法注入翻译器，请刷新页面后重试", true); }
};
$("original").onclick = () => send("SHOW_ORIGINAL", "已切换为原文");
$("translated").onclick = () => send("SHOW_TRANSLATION", "已切换为译文");
$("settings").onclick = () => chrome.runtime.openOptionsPage();
$("pdf").onclick = () => {
  setStatus("正在识别论文阅读器并寻找 PDF…");
  chrome.tabs.create({ url: chrome.runtime.getURL(`pdf-viewer.html?url=${encodeURIComponent(tab.url)}`) });
};

async function send(type, message) { try { await chrome.tabs.sendMessage(tab.id, { type }); setStatus(message); } catch { setStatus("当前页面不可用", true); } }
function setStatus(text, error = false, hint = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", error);
  $("status").classList.toggle("hint", hint);
}
