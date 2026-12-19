(() => {
  const VALID_USER = 'nextvisonaiandsolution';
  const VALID_PASS = 'Sourav123Ayan456@';
  const DB_NAME = 'nv_auth_db';
  const STORE_NAME = 'session';
  const SESSION_KEY = 'auth';

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function isLoggedIn() {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(SESSION_KEY);
        req.onsuccess = () => resolve(Boolean(req.result && req.result.loggedIn));
        req.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function saveSession() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(
        { loggedIn: true, user: VALID_USER, ts: Date.now() },
        SESSION_KEY
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function showLoginOverlay() {
    if (document.getElementById('nvAuthOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'nvAuthOverlay';
    overlay.className = 'auth-overlay';
    overlay.innerHTML = `
      <form class="auth-card" id="nvAuthForm" autocomplete="off">
        <div class="auth-badge">Confidential Access</div>
        <h2>Next Vision AI</h2>
        <p class="auth-sub">Sign in to continue</p>
        <label for="nvUser">User ID</label>
        <input id="nvUser" type="text" required autofocus placeholder="Enter User ID">
        <label for="nvPass">Password</label>
        <div class="auth-pass-wrap">
          <input id="nvPass" type="password" required placeholder="Enter Password">
          <button type="button" id="nvTogglePass" class="auth-eye" aria-label="Show password">Show</button>
        </div>
        <p id="nvAuthErr" class="err" aria-live="polite"></p>
        <button type="submit" class="primary auth-submit">Sign In</button>
      </form>
    `;

    document.body.appendChild(overlay);
    document.body.classList.add('auth-locked');

    const form = document.getElementById('nvAuthForm');
    const userInput = document.getElementById('nvUser');
    const passInput = document.getElementById('nvPass');
    const toggleBtn = document.getElementById('nvTogglePass');
    const errEl = document.getElementById('nvAuthErr');

    toggleBtn.addEventListener('click', () => {
      const isPass = passInput.type === 'password';
      passInput.type = isPass ? 'text' : 'password';
      toggleBtn.textContent = isPass ? 'Hide' : 'Show';
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      const u = userInput.value.trim();
      const p = passInput.value;

      if (u === VALID_USER && p === VALID_PASS) {
        try {
          await saveSession();
        } catch {
          // Proceed even if IndexedDB write fails
        }
        overlay.classList.add('auth-hide');
        document.body.classList.remove('auth-locked');
        setTimeout(() => overlay.remove(), 300);
      } else {
        errEl.textContent = 'Invalid User ID or Password.';
        passInput.value = '';
        passInput.focus();
      }
    });
  }

  async function clearSession() {
    try {
      const db = await openDB();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(SESSION_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore IndexedDB errors on logout
    }
  }

  window.nvLogout = async () => {
    await clearSession();
    showLoginOverlay();
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', window.nvLogout);
    }
    const ok = await isLoggedIn();
    if (!ok) {
      showLoginOverlay();
    }
  });
})();
