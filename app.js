const profiles = {
  "香阁丽苑": {
    block: "黄兴公园",
    build: "2004",
    homes: "1069户",
    address: "双阳北路395弄",
    property: "阳顺房地产",
    green: "45%",
    far: "1.7",
    schools: "杨浦小、复旦实验",
    sample: "2026年板块成交样本校准",
    summary: "黄兴公园核心改善社区，双阳北路395弄，2004年建成，总户数1069户，绿化率45%，容积率1.7。"
  },
  "佳龙花园": {
    block: "黄兴公园",
    build: "2004-2005",
    homes: "1850户",
    address: "营口路600弄",
    property: "杨房物业",
    green: "55%",
    far: "1.0",
    schools: "回民小、复旦实验",
    sample: "样本议价率约16.6%",
    summary: "营口路600弄，社区规模大、绿化率高，适合关注居住氛围与流动性的客户。"
  },
  "公园3000": {
    block: "黄兴公园",
    build: "2002-2003",
    homes: "1969户",
    address: "双阳北路288弄",
    property: "延吉物业",
    green: "45%",
    far: "1.5",
    schools: "杨浦小、复旦实验",
    sample: "多套成交样本可对比",
    summary: "双阳北路288弄，体量接近2000户，可用不同楼层、面积和装修样本做价格交叉验证。"
  },
  "文化佳园": {
    block: "黄兴公园",
    build: "2002",
    homes: "1152户",
    address: "国权东路99弄",
    property: "科瑞物业（绿地集团）",
    green: "51%",
    far: "0.95",
    schools: "育鹰学校、控江初级中学",
    sample: "113.3m²成交样本参考",
    summary: "国权东路99弄，低容积率、较高绿化，是板块内适合改善客户重点比较的社区。"
  }
};

const header = document.querySelector(".site-header");
const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#siteNav");
const chips = document.querySelectorAll(".chip");
const leadEntry = document.querySelector("#leadForms");
const leadModeButtons = document.querySelectorAll("[data-lead-mode]");
const leadTabButtons = document.querySelectorAll(".lead-mode-button");
const leadForms = document.querySelectorAll(".lead-form");

function syncHeader() {
  header.classList.toggle("is-scrolled", window.scrollY > 24);
}

function closeNav() {
  document.body.classList.remove("nav-open");
  header.classList.remove("nav-active");
  menuToggle.setAttribute("aria-expanded", "false");
}

function renderProfile(name) {
  const profile = profiles[name];
  if (!profile) return;

  document.querySelector("#profileBlock").textContent = profile.block;
  document.querySelector("#profileName").textContent = name;
  document.querySelector("#profileSummary").textContent = profile.summary;
  document.querySelector("#profileBuild").textContent = profile.build;
  document.querySelector("#profileHomes").textContent = profile.homes;
  document.querySelector("#profileGreen").textContent = profile.green;
  document.querySelector("#profileFar").textContent = profile.far;
  document.querySelector("#profileSchools").textContent = profile.schools;
  document.querySelector("#profileSample").textContent = profile.sample;
}

window.addEventListener("scroll", syncHeader, { passive: true });

menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  document.body.classList.toggle("nav-open", !expanded);
  header.classList.toggle("nav-active", !expanded);
  menuToggle.setAttribute("aria-expanded", String(!expanded));
});

nav.addEventListener("click", event => {
  if (event.target.closest("a")) {
    closeNav();
  }
});

chips.forEach(chip => {
  chip.addEventListener("click", () => {
    chips.forEach(item => item.classList.toggle("is-active", item === chip));
    renderProfile(chip.dataset.profile);
  });
});

function setLeadMode(mode, shouldScroll = false) {
  if (!["buy", "sell"].includes(mode)) return;

  leadTabButtons.forEach(button => {
    const isActive = button.dataset.leadMode === mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  leadForms.forEach(form => {
    form.hidden = form.dataset.leadType !== mode;
  });

  if (shouldScroll) {
    leadEntry.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

leadModeButtons.forEach(button => {
  button.addEventListener("click", event => {
    const mode = button.dataset.leadMode;
    const isHeroAction = button.matches(".primary-action, .secondary-action");
    if (isHeroAction) {
      event.preventDefault();
    }
    setLeadMode(mode, isHeroAction);
  });
});

async function submitLead(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector("button[type='submit']");
  const formNote = form.querySelector(".form-note");
  const payload = Object.fromEntries(new FormData(form).entries());
  const defaultButtonText = submitButton.dataset.defaultText || submitButton.textContent;
  submitButton.dataset.defaultText = defaultButtonText;

  submitButton.disabled = true;
  submitButton.textContent = "提交中...";
  if (formNote) {
    formNote.textContent = "正在写入线索后台，请稍候。";
  }

  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "提交失败");

    form.reset();
    if (formNote) {
      formNote.textContent = payload.type === "sell"
        ? "提交成功，卖房业主信息已进入后台。"
        : "提交成功，买房客户需求已进入后台。";
    }
  } catch (error) {
    if (formNote) {
      formNote.textContent = `提交失败：${error.message}。请确认已通过 server.py 启动官网。`;
    } else {
      window.alert(`提交失败：${error.message}`);
    }
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = defaultButtonText;
  }
}

leadForms.forEach(form => {
  form.addEventListener("submit", submitLead);
});

syncHeader();
renderProfile("香阁丽苑");
setLeadMode("buy");
