const form = document.querySelector("#access");
const logout = document.querySelector("#logout");
const status = document.querySelector("#status");
const secondFactor = document.querySelector("#second-factor");
const api = "/api/v1/auth/";
const sessionHeaders = { "X-Siryaxis-Request": "session" };
let challenge;
const phoneForm = document.querySelector("#request-phone");
let linking;
function resetPhone() {
  linking = undefined;
  phoneForm.reset();
  phoneForm.hidden = true;
}
document.querySelector("#cancel-phone").onclick = () => {
  resetPhone();
  show(false, "Podés volver a ingresar.");
};
phoneForm.onsubmit = async (event) => {
  event.preventDefault();
  const pending = linking;
  if (!pending) return;
  const code = phoneForm.elements.otp.value;
  phoneForm.reset();
  try {
    const verified = await identityRequest(
      "v1/accounts:signInWithPhoneNumber",
      { idToken: pending.idToken, sessionInfo: pending.sessionInfo, code },
    );
    if (linking !== pending) return;
    if (verified.localId !== pending.localId) throw new Error();
    resetPhone();
    await finishLogin(verified.idToken, pending.accept);
  } catch {
    if (!linking) show(false, "Volvé a ingresar para continuar.");
    else
      status.textContent =
        "No se pudo vincular el teléfono. Revisá el código del emulador.";
  }
};
window.addEventListener("pagehide", resetPhone);

async function identityRequest(route, body) {
  const response = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/" +
      route +
      "?key=demo",
    {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) throw new Error();
  return response.json();
}

async function finishLogin(idToken, accept) {
  if (typeof idToken !== "string") throw new Error();
  const headers = { Authorization: "Bearer " + idToken };
  if (accept) {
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
  secondFactor.reset();
  secondFactor.hidden = true;
  challenge = undefined;
  await refresh();
}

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
    const result = await identityRequest("v1/accounts:" + action, {
      email,
      password,
      returnSecureToken: true,
    });
    if (event.submitter?.value === "verify-email" && result.idToken) {
      await identityRequest("v1/accounts:sendOobCode", {
        requestType: "VERIFY_EMAIL",
        idToken: result.idToken,
      });
      status.textContent =
        "Abrí el enlace de verificación del Firebase Emulator local y volvé a ingresar.";
      return;
    }
    const accept = register || form.elements.terms.checked;
    if (result.mfaPendingCredential) {
      const enrollment = result.mfaInfo?.find((item) => item.phoneInfo);
      if (!enrollment) throw new Error();
      const pending = {
        mfaPendingCredential: result.mfaPendingCredential,
        mfaEnrollmentId: enrollment.mfaEnrollmentId,
      };
      const started = await identityRequest("v2/accounts/mfaSignIn:start", {
        ...pending,
        phoneSignInInfo: {},
      });
      challenge = {
        ...pending,
        sessionInfo: started.phoneResponseInfo.sessionInfo,
        accept,
      };
      form.hidden = true;
      secondFactor.hidden = false;
      status.textContent =
        "Introduce el código de segundo factor del emulador.";
    } else if (form.elements.requestPhone.value.trim()) {
      const phoneNumber = form.elements.requestPhone.value.trim();
      const { sessionInfo } = await identityRequest(
        "v1/accounts:sendVerificationCode",
        { phoneNumber },
      );
      linking = {
        sessionInfo,
        idToken: result.idToken,
        localId: result.localId,
        accept,
      };
      form.hidden = true;
      phoneForm.hidden = false;
      status.textContent =
        "Ingresá el código sintético del emulador para habilitar publicaciones.";
    } else {
      await finishLogin(result.idToken, accept);
    }
  } catch {
    status.textContent =
      "No se pudo iniciar la sesión. Si el alta quedó incompleta, acepta los términos y usa Iniciar sesión.";
  }
});

secondFactor.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!challenge) return;
  const { accept, sessionInfo, ...pending } = challenge;
  const code = secondFactor.elements.code.value;
  secondFactor.reset();
  try {
    const result = await identityRequest("v2/accounts/mfaSignIn:finalize", {
      ...pending,
      phoneVerificationInfo: { sessionInfo, code },
    });
    await finishLogin(result.idToken, accept);
  } catch {
    status.textContent = "No se pudo confirmar el segundo factor.";
  }
});
document.querySelector("#cancel-factor").addEventListener("click", () => {
  challenge = undefined;
  secondFactor.reset();
  secondFactor.hidden = true;
  show(false, "Puedes iniciar sesión.");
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
