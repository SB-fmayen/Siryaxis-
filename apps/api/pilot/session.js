const form = document.querySelector("#access");
const logout = document.querySelector("#logout");
const status = document.querySelector("#status");
const api = "/api/v1/auth/";
const sessionHeaders = { "X-Siryaxis-Request": "session" };

function show(active, message) {
  form.hidden = active;
  logout.hidden = !active;
  status.textContent = message;
}

async function refresh() {
  const response = await fetch(api + "me", { cache: "no-store" });
  show(
    response.ok,
    response.ok ? "Sesión de cliente activa." : "Puedes iniciar sesión.",
  );
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const register = event.submitter?.value === "register";
  const email = form.elements.email.value.trim();
  if (
    !email.endsWith("@example.invalid") ||
    (register && !form.elements.terms.checked)
  ) {
    status.textContent =
      "Comprueba el dominio del correo y acepta los términos para crear una cuenta.";
    return;
  }
  const password = form.elements.password.value;
  form.elements.password.value = "";
  try {
    const action = register ? "signUp" : "signInWithPassword";
    const signIn = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:" +
        action +
        "?key=demo",
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
    );
    if (!signIn.ok) throw new Error();
    const { idToken } = await signIn.json();
    const headers = { Authorization: "Bearer " + idToken };
    if (register || form.elements.terms.checked) {
      const account = await fetch(api + "register", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ termsVersion: "demo-v1" }),
      });
      if (!account.ok) throw new Error();
    }
    const session = await fetch(api + "session", {
      method: "POST",
      headers: { ...headers, ...sessionHeaders },
    });
    if (!session.ok) throw new Error();
    form.reset();
    await refresh();
  } catch {
    status.textContent =
      "No se pudo iniciar la sesión. Si el alta quedó incompleta, acepta los términos y usa Iniciar sesión.";
  }
});

logout.addEventListener("click", async () => {
  try {
    const response = await fetch(api + "logout", {
      method: "POST",
      headers: sessionHeaders,
    });
    if (!response.ok) throw new Error();
    show(false, "Sesiones cerradas en todos tus dispositivos.");
  } catch {
    status.textContent =
      "No se pudo confirmar el cierre global. Vuelve a intentarlo.";
  }
});
refresh().catch(() => show(false, "El piloto local no está disponible."));
