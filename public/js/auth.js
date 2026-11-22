// Handles the login and register pages.
const $ = (s) => document.querySelector(s);
if (window.lucide) lucide.createIcons();

function showMsg(text, type = 'error') {
  const box = $('#msg');
  box.innerHTML = '';
  if (!text) return;
  const div = document.createElement('div');
  div.className = 'alert ' + type;
  div.textContent = text;
  box.appendChild(div);
}

async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function wire(form, url, label, build, validate) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMsg('');
    const problem = validate && validate();
    if (problem) return showMsg(problem);
    const btn = $('#submit');
    btn.disabled = true;
    btn.textContent = 'Please wait…';
    try {
      await post(url, build());
      showMsg(label.success, 'ok');
      window.location.href = '/';
    } catch (err) {
      showMsg(err.message);
      btn.disabled = false;
      btn.textContent = label.button;
    }
  });
}

const login = $('#login-form');
if (login) {
  wire(login, '/api/auth/login', { button: 'Log in', success: 'Logged in. Redirecting…' },
    () => ({ email: $('#email').value, password: $('#password').value }),
    () => (!$('#email').value.trim() || !$('#password').value ? 'Enter your email and password.' : null));
  $('#fill-demo').addEventListener('click', () => {
    $('#email').value = 'demo@spendwise.com';
    $('#password').value = 'demo1234';
  });
}

const register = $('#register-form');
if (register) {
  wire(register, '/api/auth/register', { button: 'Create account', success: 'Account created. Redirecting…' },
    () => ({ name: $('#name').value, email: $('#email').value, password: $('#password').value }),
    () => {
      if ($('#name').value.trim().length < 2) return 'Enter your full name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#email').value.trim())) return 'Enter a valid email address.';
      if ($('#password').value.length < 8) return 'Password must be at least 8 characters.';
      if ($('#password').value !== $('#confirm').value) return 'Passwords do not match.';
      return null;
    });
}
