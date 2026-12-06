const API = "https://doce-encanto-api.site-marketing-ads2026.workers.dev";
const WHATSAPP_NUMBER = "5544999999999";
const INSTAGRAM_URL = "https://www.instagram.com/SEU_PERFIL/";
const CONTACT_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
const CLIENT_TOKEN_KEY = "doce_encanto_client_token";
const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

let products = [], cart = [], currentClient = null;

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function getProducts() { return products.filter(p => p.active !== false); }
function priceHtml(p) {
  return p.offer && p.offerPrice > 0
    ? `<div><span class="old-price">${money(p.price)}</span><strong class="price">${money(p.offerPrice)}</strong></div>`
    : `<strong class="price">${money(p.price)}</strong>`;
}
function productCard(p) {
  return `<article class="product-card"><div class="product-image">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}">` : "🍰"}</div><div class="product-info">${p.offer ? '<span class="sale-tag">OFERTA</span>' : ""}<h3>${esc(p.name)}</h3><p>${esc(p.description || "")}</p><div class="row" style="justify-content:space-between">${priceHtml(p)}<button class="btn" data-add="${esc(p.id)}">Adicionar +</button></div></div></article>`;
}
function render() {
  const live = getProducts();
  const by = cat => live.filter(p => (p.category || "").toLowerCase() === cat.toLowerCase()).map(productCard).join("") || '<p class="muted">Em breve teremos novidades nesta categoria.</p>';
  $("bolosList").innerHTML = by("Bolos");
  $("docesList").innerHTML = by("Doces");
  $("sobremesasList").innerHTML = by("Sobremesas");
  $("ofertasList").innerHTML = live.filter(p => p.offer && p.offerPrice > 0).map(productCard).join("") || '<p class="muted">Novas ofertas em breve.</p>';
  $("cartCount").textContent = cart.reduce((s, x) => s + x.qty, 0);
}
async function loadCatalog() {
  const response = await fetch(`${API}/api/catalog`, { headers: { Accept: "application/json" } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Falha ao carregar catálogo (${response.status}).`);
  products = (data.products || []).map(p => ({ ...p, price: Number(p.price), offerPrice: p.offerPrice == null ? null : Number(p.offerPrice) }));
  render();
}
function showPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const target = $("page-" + page);
  if (target) target.classList.add("active");
  document.querySelectorAll("[data-page]").forEach(a => a.classList.toggle("active", a.dataset.page === page));
  $("mainNav").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-page]").forEach(a => a.addEventListener("click", e => {
  e.preventDefault();
  showPage(a.dataset.page);
}));
$("menuToggle").onclick = () => $("mainNav").classList.toggle("open");

document.addEventListener("click", e => {
  const b = e.target.closest("[data-add]");
  if (!b) return;
  const p = getProducts().find(x => String(x.id) === b.dataset.add);
  if (!p) return;
  const found = cart.find(x => String(x.id) === String(p.id));
  found ? found.qty++ : cart.push({ ...p, qty: 1 });
  render();
});

$("accountBtn").onclick = () => {
  $("accountDialog").showModal();
  refreshAccountView();
};
$("cartBtn").onclick = () => { renderCart(); $("cartDialog").showModal(); };
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).close());

function renderCart() {
  $("cartItems").innerHTML = cart.length
    ? cart.map(x => `<div class="between"><p>${x.qty} × ${esc(x.name)}</p><b>${money((x.offer && x.offerPrice ? x.offerPrice : x.price) * x.qty)}</b><button class="x" data-remove="${esc(x.id)}">×</button></div>`).join("")
    : "<p class='muted'>Sua sacola está vazia.</p>";
  $("cartTotal").textContent = money(cart.reduce((s, x) => s + (x.offer && x.offerPrice ? x.offerPrice : x.price) * x.qty, 0));
}
$("cartItems").addEventListener("click", e => {
  const b = e.target.closest("[data-remove]");
  if (b) {
    cart = cart.filter(x => String(x.id) !== b.dataset.remove);
    render();
    renderCart();
  }
});

// ========================================
// CONTA DO CLIENTE
// Rotas previstas no Worker:
// POST /api/clients/register
// POST /api/clients/login
// GET  /api/clients/me
// ========================================
function clientToken() { return localStorage.getItem(CLIENT_TOKEN_KEY) || ""; }

async function clientRequest(path, options = {}) {
  const headers = { Accept: "application/json", ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (clientToken()) headers.Authorization = `Bearer ${clientToken()}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || `Não foi possível concluir a operação (${response.status}).`);
  return data;
}

function setMessage(id, message, type = "") {
  const el = $(id);
  el.textContent = message;
  el.className = `form-message${type ? ` ${type}` : ""}`;
}
function switchAuthMode(mode) {
  $("loginForm").hidden = mode !== "login";
  $("registerForm").hidden = mode !== "register";
  document.querySelectorAll("[data-auth-mode]").forEach(btn => btn.classList.toggle("active", btn.dataset.authMode === mode));
  $("accountTitle").textContent = mode === "login" ? "Acesse sua conta" : "Crie sua conta";
  setMessage("loginMsg", "");
  setMessage("registerMsg", "");
}
document.querySelectorAll("[data-auth-mode]").forEach(btn => {
  btn.addEventListener("click", () => switchAuthMode(btn.dataset.authMode));
});

// Normaliza o nome de usuário enquanto a pessoa digita.
// Ex.: "Site Teste" vira "site_teste".
const usernameInput = $("registerForm").querySelector('[name="username"]');
if (usernameInput) {
  // Substitui o pattern antigo do HTML por uma expressão compatível
  // com navegadores atuais (o hífen fica fora da classe de caracteres).
  usernameInput.setAttribute("pattern", "(?:[a-z0-9._]|-){3,32}");
  usernameInput.setAttribute("title", "Use de 3 a 32 caracteres: letras sem acento, números, ponto, hífen ou sublinhado. Espaços viram sublinhados automaticamente.");
  usernameInput.setAttribute("minlength", "3");
  usernameInput.setAttribute("maxlength", "32");
  usernameInput.addEventListener("input", () => {
    const start = usernameInput.selectionStart;
    const end = usernameInput.selectionEnd;
    const normalized = usernameInput.value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, "_");
    if (usernameInput.value !== normalized) {
      usernameInput.value = normalized;
      try { usernameInput.setSelectionRange(start, end); } catch {}
    }
  });
}

function refreshAccountView() {
  const logged = Boolean(currentClient);
  $("accountLogged").hidden = !logged;
  $("accountAuth").hidden = logged;

  if (logged) {
    // Prioriza o nome de usuário, que é o identificador escolhido no cadastro.
    const displayName = currentClient.username || currentClient.name || currentClient.fullName || "cliente";
    const greeting = `Olá, ${displayName}!`;
    $("accountBtn").textContent = greeting;
    $("accountTitle").textContent = "Minha conta";
    $("accountWelcome").textContent = greeting;
  } else {
    $("accountBtn").textContent = "Minha conta";
    switchAuthMode("login");
  }
}

$("registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const fd = new FormData(form);
  const password = String(fd.get("password") || "");
  const passwordConfirm = String(fd.get("passwordConfirm") || "");
  if (password.length < 8) {
    setMessage("registerMsg", "A senha precisa ter pelo menos 8 caracteres.", "error");
    return;
  }
  if (password !== passwordConfirm) {
    setMessage("registerMsg", "As senhas não coincidem.", "error");
    return;
  }
  const state = String(fd.get("state") || "").trim().toUpperCase();
  if (state && !/^[A-Z]{2}$/.test(state)) {
    setMessage("registerMsg", "Informe a sigla do estado com 2 letras (ex.: PR).", "error");
    return;
  }

  // Normaliza o nome de usuário antes de enviá-lo à API.
  const username = String(fd.get("username") || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_");
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    setMessage(
      "registerMsg",
      "O nome de usuário deve ter de 3 a 32 caracteres e usar apenas letras sem acento, números, ponto (.), hífen (-) ou sublinhado (_).",
      "error"
    );
    return;
  }

  if (password.length < 10) {
    setMessage("registerMsg", "A senha precisa ter pelo menos 10 caracteres.", "error");
    return;
  }

  const address = {
    cep: String(fd.get("zipCode") || "").trim(),
    street: String(fd.get("street") || "").trim(),
    number: String(fd.get("number") || "").trim(),
    complement: String(fd.get("complement") || "").trim(),
    neighborhood: String(fd.get("neighborhood") || "").trim(),
    city: String(fd.get("city") || "").trim(),
    state
  };
  const addressRequired = [
    address.cep, address.street, address.number,
    address.neighborhood, address.city, address.state
  ];
  if (addressRequired.some(Boolean) && addressRequired.some(value => !value)) {
    setMessage("registerMsg", "Para cadastrar o endereço, preencha CEP, rua, número, bairro, cidade e estado. Ou deixe todos esses campos vazios para preencher depois.", "error");
    return;
  }

  // O Worker espera os campos do endereço e o consentimento no nível principal.
  const payload = {
    name: String(fd.get("name") || "").trim(),
    username,
    email: String(fd.get("email") || "").trim().toLowerCase(),
    phone: String(fd.get("phone") || "").trim(),
    ...address,
    data_consent: fd.get("data_consent") === "true",
    password,
    confirmPassword: passwordConfirm
  };
  const submit = form.querySelector('button[type="submit"], button:not([type])');
  submit.disabled = true;
  submit.textContent = "Criando conta...";
  setMessage("registerMsg", "Enviando seus dados com segurança...");
  try {
    const data = await clientRequest("/api/clients/register", { method: "POST", body: JSON.stringify(payload) });

    // O endpoint de cadastro não cria token. Faz login em seguida para abrir uma sessão real.
    try {
      const loginData = await clientRequest("/api/clients/login", {
        method: "POST",
        body: JSON.stringify({ identifier: payload.username, password })
      });
      if (!loginData.token) throw new Error("A API não retornou o token de acesso.");
      localStorage.setItem(CLIENT_TOKEN_KEY, loginData.token);
      currentClient = loginData.client || data.client || null;
      form.reset();
      refreshAccountView();
      setMessage("registerMsg", "Conta criada e acesso realizado com sucesso!", "success");
    } catch (loginError) {
      currentClient = null;
      refreshAccountView();
      switchAuthMode("login");
      setMessage("loginMsg", "Sua conta foi criada. Entre agora usando seu nome de usuário e senha.", "success");
    }
  } catch (err) {
    setMessage("registerMsg", `${err.message} Se as rotas de clientes ainda não foram instaladas no Worker, esta etapa ficará disponível após a atualização da API.`, "error");
  } finally {
    submit.disabled = false;
    submit.textContent = "Criar minha conta";
  }
});

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const fd = new FormData(form);
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Entrando...";
  setMessage("loginMsg", "Verificando seus dados...");
  try {
    const data = await clientRequest("/api/clients/login", {
      method: "POST",
      body: JSON.stringify({
        identifier: String(fd.get("identifier") || "").trim(),
        password: String(fd.get("password") || "")
      })
    });
    if (!data.token) throw new Error("A API não retornou o token de acesso.");
    localStorage.setItem(CLIENT_TOKEN_KEY, data.token);
    currentClient = data.client || data.user || null;
    if (!currentClient) {
      const me = await clientRequest("/api/clients/me");
      currentClient = me.client || me.user || me;
    }
    form.reset();
    refreshAccountView();
  } catch (err) {
    setMessage("loginMsg", `${err.message} Se as rotas de clientes ainda não foram instaladas no Worker, esta etapa ficará disponível após a atualização da API.`, "error");
  } finally {
    submit.disabled = false;
    submit.textContent = "Entrar";
  }
});

$("logoutBtn").addEventListener("click", async () => {
  const token = clientToken();
  try {
    if (token) {
      await clientRequest("/api/clients/logout", { method: "POST" });
    }
  } catch (err) {
    console.warn("Não foi possível encerrar a sessão no servidor:", err);
  } finally {
    localStorage.removeItem(CLIENT_TOKEN_KEY);
    currentClient = null;
    refreshAccountView();
    switchAuthMode("login");
  }
});

async function restoreClientSession() {
  if (!clientToken()) return;
  try {
    const data = await clientRequest("/api/clients/me");
    currentClient = data.client || data.user || data;
  } catch {
    localStorage.removeItem(CLIENT_TOKEN_KEY);
    currentClient = null;
  }
  refreshAccountView();
}

$("checkoutBtn").onclick = () => {
  if (!cart.length) {
    $("checkoutMsg").textContent = "Adicione produtos à sacola primeiro.";
    return;
  }
  const total = cart.reduce((s, x) => s + (x.offer && x.offerPrice ? x.offerPrice : x.price) * x.qty, 0);
  const msg = encodeURIComponent(`Olá! Gostaria de confirmar este pedido:\n${cart.map(x => `${x.qty}x ${x.name}`).join("\n")}\nTotal: ${money(total)}\nAguardo confirmação e instruções para pagamento.`);
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
  $("checkoutMsg").textContent = "Pedido encaminhado para confirmação pelo WhatsApp. O pagamento ainda não foi processado.";
};

["contactHome", "contactPage"].forEach(id => { if ($(id)) $(id).href = CONTACT_URL; });
["instagramHome", "instagramPage"].forEach(id => { if ($(id)) $(id).href = INSTAGRAM_URL; });

loadCatalog().catch(err => {
  const message = document.createElement("p");
  message.className = "catalog-error";
  message.textContent = `Não foi possível carregar o catálogo: ${err.message}`;
  document.querySelector("main")?.prepend(message);
});
restoreClientSession();
