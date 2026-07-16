/*
/* ──────────────────────────────────────────────────────────
   Pricing Page — Interactividad
────────────────────────────────────────────────────────── */

// ── Elements ──
const subscribeButtons = document.querySelectorAll('.btn-subscribe');
const paymentModal = document.getElementById('payment-modal');
const modalOverlay = paymentModal ? paymentModal.querySelector('.modal-overlay') : null;
const modalClose = paymentModal ? paymentModal.querySelector('.modal-close') : null;
const confirmPaymentBtn = document.getElementById('btn-confirm-payment');
const backBtn = document.getElementById('btn-back');

// ── State ──
let selectedPlan = null;
const plans = {
  professional: { name: 'FarmaStock Pro', monthly: '$24.99', annual: '$239.92' }
};

// ── Subscribe Button Click ──
subscribeButtons.forEach(btn => {
  btn.addEventListener('click', (e) => {
    selectedPlan = 'professional';
    openPaymentModal('professional');
  });
});

// ── Open Payment Modal ──
function openPaymentModal(planKey) {
  if (!paymentModal) return;
  
  const plan = plans[planKey];
  const price = plan.monthly;
  const cycle = 'Mensual';
  
  const planNameEl = document.getElementById('modal-plan-name');
  const planPriceEl = document.getElementById('modal-plan-price');
  const planCycleEl = document.getElementById('modal-plan-cycle');
  
  if (planNameEl) planNameEl.textContent = plan.name;
  if (planPriceEl) planPriceEl.textContent = price;
  if (planCycleEl) planCycleEl.textContent = cycle;
  
  paymentModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  
  // Trigger animation
  setTimeout(() => {
    const modalContent = paymentModal.querySelector('.modal-content');
    if (modalContent) {
      modalContent.style.animation = 'slideUp 0.4s ease';
    }
  }, 10);
}

// ── Close Modal ──
function closePaymentModal() {
  if (paymentModal) {
    paymentModal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    clearPaymentForm();
  }
}

if (modalClose) {
  modalClose.addEventListener('click', closePaymentModal);
}
if (modalOverlay) {
  modalOverlay.addEventListener('click', closePaymentModal);
}

// Prevent close when clicking inside modal-content
if (paymentModal) {
  const modalContent = paymentModal.querySelector('.modal-content');
  if (modalContent) {
    modalContent.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }
}

// ── Card Input Formatting ──
const cardInput = document.getElementById('payment-card');
if (cardInput) {
  cardInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\s/g, '');
    let formatted = value.match(/.{1,4}/g)?.join(' ') || value;
    e.target.value = formatted;
  });
}

const expiryInput = document.getElementById('payment-expiry');
if (expiryInput) {
  expiryInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length >= 2) {
      value = value.slice(0, 2) + '/' + value.slice(2, 4);
    }
    e.target.value = value;
  });
}

const cvvInput = document.getElementById('payment-cvv');
if (cvvInput) {
  cvvInput.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3);
  });
}

// ── Confirm Payment ──
if (confirmPaymentBtn) {
  confirmPaymentBtn.addEventListener('click', () => {
    const email = document.getElementById('payment-email')?.value || '';
    const card = document.getElementById('payment-card')?.value || '';
    const expiry = document.getElementById('payment-expiry')?.value || '';
    const cvv = document.getElementById('payment-cvv')?.value || '';
    
    if (!email || !card || !expiry || !cvv) {
      showNotification('Por favor completa todos los campos', 'error');
      return;
    }
    
    if (!validateEmail(email)) {
      showNotification('Por favor ingresa un correo válido', 'error');
      return;
    }
    
    if (card.replace(/\s/g, '').length !== 16) {
      showNotification('Por favor ingresa una tarjeta válida', 'error');
      return;
    }
    
    if (!validateExpiry(expiry)) {
      showNotification('La fecha de vencimiento es inválida', 'error');
      return;
    }
    
    if (cvv.length !== 3) {
      showNotification('El CVV debe tener 3 dígitos', 'error');
      return;
    }
    
    // Simular procesamiento
    confirmPaymentBtn.disabled = true;
    confirmPaymentBtn.textContent = 'Procesando...';
    
    setTimeout(() => {
      showNotification('¡Suscripción confirmada! Accederás pronto a tu panel', 'success');
      closePaymentModal();
      confirmPaymentBtn.disabled = false;
      confirmPaymentBtn.textContent = 'Confirmar Pago';
    }, 1500);
  });
}

// ── Validation ──
function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateExpiry(expiry) {
  const [month, year] = expiry.split('/');
  if (!month || !year) return false;
  const m = parseInt(month);
  const y = parseInt(year);
  if (m < 1 || m > 12) return false;
  const currentYear = new Date().getFullYear() % 100;
  if (y < currentYear) return false;
  return true;
}

// ── Clear Form ──
function clearPaymentForm() {
  const emailInput = document.getElementById('payment-email');
  const cardInputEl = document.getElementById('payment-card');
  const expiryInputEl = document.getElementById('payment-expiry');
  const cvvInputEl = document.getElementById('payment-cvv');
  
  if (emailInput) emailInput.value = '';
  if (cardInputEl) cardInputEl.value = '';
  if (expiryInputEl) expiryInputEl.value = '';
  if (cvvInputEl) cvvInputEl.value = '';
}

// ── Notification ──
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => notification.classList.add('show'), 10);
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// ── FAQ Accordion ──
function initializeFAQ() {
  const faqHeaders = document.querySelectorAll('.faq-header');
  
  faqHeaders.forEach(header => {
    header.addEventListener('click', () => {
      const faqItem = header.closest('.faq-item');
      const isActive = faqItem.classList.contains('active');
      
      // Close all
      document.querySelectorAll('.faq-item').forEach(item => {
        item.classList.remove('active');
        const icon = item.querySelector('.faq-icon');
        if (icon) icon.textContent = '+';
      });
      
      // Open clicked if not already open
      if (!isActive) {
        faqItem.classList.add('active');
        const icon = header.querySelector('.faq-icon');
        if (icon) icon.textContent = '−';
      }
    });
  });
}

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeFAQ);
} else {
  // DOM is already ready
  initializeFAQ();
}

// ── Back Button ──
if (backBtn) {
  backBtn.addEventListener('click', () => {
    window.history.back();
  });
}

// ── Scroll Animations ──
const observerOptions = {
  threshold: 0.1,
  rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, observerOptions);

document.querySelectorAll('.fade-in').forEach(el => {
  observer.observe(el);
});

// ── Page Load Animation ──
window.addEventListener('load', () => {
  document.body.classList.add('loaded');
});

// Smooth scroll for any hash links
document.addEventListener('click', (e) => {
  if (e.target.tagName === 'A' && e.target.hash) {
    const target = document.querySelector(e.target.hash);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }
});