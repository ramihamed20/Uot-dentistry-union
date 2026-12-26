'use strict';
function applyTheme() {
      document.documentElement.classList.toggle('dark', Boolean(state.darkMode));
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.darkMode ? '#09172b' : '#0f2544');
      const metaTheme = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
      if (metaTheme) metaTheme.setAttribute('content', state.darkMode ? 'black-translucent' : 'default');
      const btn = document.getElementById('themeToggleBtn');
      if (btn) {
        btn.innerHTML = state.darkMode
          ? '<i data-lucide="sun" class="w-4 h-4"></i>'
          : '<i data-lucide="moon" class="w-4 h-4"></i>';
        btn.setAttribute('aria-label', state.darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي');
        btn.setAttribute('title', state.darkMode ? 'الوضع النهاري' : 'الوضع الليلي');
        if (window.lucide) lucide.createIcons();
      }
    }

    function toggleDarkMode() {
      state.darkMode = !state.darkMode;
      applyTheme();
      const btn = document.getElementById('themeToggleBtn');
      if (btn) {
        btn.classList.remove('apple-pop');
        void btn.offsetWidth;
        btn.classList.add('apple-pop');
      }
      saveState();
      showToast(state.darkMode ? 'تم تفعيل الوضع الليلي' : 'تم تفعيل الوضع النهاري');
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (typeof p.darkMode === 'boolean') state.darkMode = p.darkMode;
          if (p.currentUser && typeof p.currentUser.id === 'string') state.currentUser = { id: p.currentUser.id, roleType: p.currentUser.roleType };
          if (Array.isArray(p.codes)) state.codes = p.codes;
          if (Array.isArray(p.members)) state.members = p.members;
          if (Array.isArray(p.students)) state.students = p.students;
          if (Array.isArray(p.posts)) state.posts = p.posts;
          if (Array.isArray(p.tickets)) state.tickets = p.tickets;
          if (Array.isArray(p.directMail)) state.directMail = p.directMail;
          if (p.chats && typeof p.chats === 'object') state.chats = { ...INITIAL_CHATS, ...p.chats };
          if (Array.isArray(p.privateChats)) state.privateChats = p.privateChats;
          if (p.memberOfMonth && typeof p.memberOfMonth === 'object') state.memberOfMonth = p.memberOfMonth;
          if (Array.isArray(p.clinicalCases)) state.clinicalCases = p.clinicalCases;
          if (Array.isArray(p.events)) state.events = p.events;
          if (Array.isArray(p.notifications)) state.notifications = p.notifications.filter(n => n.recipientId || !/^(رسالة جديدة من|تم الرد على التذكرة|تم توثيق نشاط جديد في سجلك)/.test(n.title || ''));
          if (Array.isArray(p.proposals)) state.proposals = p.proposals;
          if (Array.isArray(p.activities)) state.activities = p.activities;
          if (Array.isArray(p.likedPosts)) state.likedPosts = p.likedPosts;
          if (p.likesByUser && typeof p.likesByUser === 'object') state.likesByUser = p.likesByUser;
          else if (state.currentUser && Array.isArray(p.likedPosts)) state.likesByUser[state.currentUser.id] = p.likedPosts;
          syncCurrentUser();
        }
      } catch (e) {
        console.warn('Could not load demo state', e);
        setStorageStatus(true);
      }
    }

    function saveState() {
      try {
        const json = JSON.stringify({
            darkMode: state.darkMode,
            currentUser: state.currentUser ? { id: state.currentUser.id, roleType: state.currentUser.roleType } : null,
            codes: state.codes,
            members: state.members,
            students: state.students,
            posts: state.posts,
            tickets: state.tickets,
            directMail: state.directMail,
            chats: state.chats,
            privateChats: state.privateChats,
            memberOfMonth: state.memberOfMonth,
            clinicalCases: state.clinicalCases,
            events: state.events,
            notifications: state.notifications,
            proposals: state.proposals,
            activities: state.activities,
            likedPosts: state.likedPosts,
            likesByUser: state.likesByUser,
          });
        if (new Blob([json]).size > STORAGE_LIMIT) throw new Error('Storage budget exceeded');
        localStorage.setItem(STORAGE_KEY, json);
        setStorageStatus(false);
        return true;
      } catch (e) {
        console.warn('Could not save demo state', e);
        setStorageStatus(true);
        return false;
      }
    }

    function setStorageStatus(failed) {
      storageFailed = failed;
      const warning = document.getElementById('storageWarning');
      if (warning) warning.hidden = !failed;
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function safeImage(value) {
      const url = String(value || '');
      return /^(?:assets\/[a-zA-Z0-9_.-]+|data:image\/(?:png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=]+)$/.test(url) ? escapeHtml(url) : '';
    }

    function acceptedImage(file) {
      return Boolean(file && /^(image\/(png|jpeg|webp|gif))$/.test(file.type) && file.size <= MAX_FILE_BYTES);
    }

    function readDataUrl(file, callback, onError = () => showToast('تعذر قراءة الملف')) {
      const reader = new FileReader();
      reader.onload = () => callback(String(reader.result));
      reader.onerror = onError;
      reader.readAsDataURL(file);
    }

    function isMemberOrAdmin() {
      return state.currentUser && (state.currentUser.roleType === 'member' || state.currentUser.roleType === 'admin');
    }

    function isAdmin() {
      return state.currentUser && state.currentUser.roleType === 'admin';
    }

    function canReplyToTickets() {
      return Boolean(state.currentUser && (state.currentUser.roleType === 'admin' || state.currentUser.canReplyTickets));
    }

    function canSeeAllChats() {
      return Boolean(state.currentUser && (state.currentUser.roleType === 'admin' || state.currentUser.canViewAllChats));
    }

    function syncCurrentUser() {
      if (!state.currentUser) return;
      const user = [...state.members, ...state.students].find(item => item.id === state.currentUser.id);
      state.currentUser = user ? { ...user } : null;
      if (state.currentUser) {
        const { password, ...profile } = state.currentUser;
        state.currentUser = profile;
      }
    }

    function currentLikes() {
      return Array.isArray(state.likesByUser[state.currentUser?.id || 'guest']) ? state.likesByUser[state.currentUser?.id || 'guest'] : [];
    }

    function ownsComment(comment) {
      return Boolean(state.currentUser && (isAdmin() || comment.authorId === state.currentUser.id));
    }

    function showToast(message) {
      if (storageFailed) message = 'لم تحفظ التغييرات على هذا الجهاز. راجع تنبيه التخزين.';
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      toast.className = 'toast-enter bg-brand-900 text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2.5 border border-white/10';
      toast.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
      container.appendChild(toast);
      if (window.lucide) lucide.createIcons();
      setTimeout(() => {
        toast.classList.remove('toast-enter');
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 280);
      }, 3100);
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
      } else {
        fallbackCopy(text);
      }
    }

    function fallbackCopy(text) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }

    let modalCloseTimer;
    let modalOpener;
    function openModal(title, htmlContent) {
      clearTimeout(modalCloseTimer);
      if (document.getElementById('modalBackdrop').classList.contains('hidden')) modalOpener = document.activeElement;
      document.getElementById('modalBackdrop').classList.remove('apple-backdrop-out');
      document.getElementById('modalSheet').classList.remove('apple-sheet-out');
      document.getElementById('modalTitle').textContent = title;
      document.getElementById('modalBody').innerHTML = htmlContent;
      const backdrop = document.getElementById('modalBackdrop');
      const sheet = document.getElementById('modalSheet');
      backdrop.classList.remove('hidden', 'apple-backdrop-in');
      sheet.classList.remove('apple-sheet-in');
      void backdrop.offsetWidth;
      backdrop.classList.add('apple-backdrop-in');
      sheet.classList.add('apple-sheet-in');
      document.body.classList.add('sheet-open');
      document.getElementById('closeModalBtn').focus();
      if (window.lucide) lucide.createIcons();
    }

    function closeModal() {
      const backdrop = document.getElementById('modalBackdrop');
      const sheet = document.getElementById('modalSheet');
      if (backdrop.classList.contains('hidden')) return;
      backdrop.classList.remove('apple-backdrop-in');
      sheet.classList.remove('apple-sheet-in');
      backdrop.classList.add('apple-backdrop-out');
      sheet.classList.add('apple-sheet-out');
      document.body.classList.remove('sheet-open');
      clearTimeout(modalCloseTimer);
      modalCloseTimer = setTimeout(() => {
        backdrop.classList.add('hidden');
        if (modalOpener?.isConnected) modalOpener.focus();
        backdrop.classList.remove('apple-backdrop-out');
        sheet.classList.remove('apple-sheet-out');
      }, 230);
    }

    function renderStarsHtml(count) {
      const n = Math.min(5, Math.max(1, Number(count) || 5));
      let out = '<div class="flex items-center gap-0.5" aria-label="التقييم">';
      for (let i = 1; i <= 5; i++) {
        out += `<svg class="w-4 h-4 ${i <= n ? 'star-filled text-brand-900 fill-brand-900' : 'star-empty text-slate-300'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
      }
      out += '</div>';
      return out;
    }

    function pushNotification(title, body, recipientId = null) {
      state.notifications.unshift({
        id: 'ntf-' + Date.now() + Math.floor(Math.random() * 99),
        title,
        body,
        recipientId,
        time: 'الآن',
        unread: true,
      });
      if (state.notifications.length > 25) state.notifications.length = 25;
      renderNotifBadge();
    }

    function visibleNotifications() {
      return state.notifications.filter(n => !n.recipientId || n.recipientId === state.currentUser?.id);
    }

    function isNotificationUnread(n) {
      return n.unread !== false && !(n.readBy || []).includes(state.currentUser?.id || 'guest');
    }

    function renderNotifBadge() {
      const badge = document.getElementById('notifDotBadge');
      if (!badge) return;
      const unread = visibleNotifications().filter(isNotificationUnread).length;
      if (unread > 0) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    function openNotificationsModal() {
      const unreadCount = visibleNotifications().filter(isNotificationUnread).length;
      const listHtml = visibleNotifications().length
        ? visibleNotifications()
            .map(
              (n) => `
              <div class="p-3 rounded-2xl border ${isNotificationUnread(n) ? 'bg-brand-50 border-brand-900/25' : 'bg-white border-slate-200/80'} space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-extrabold text-brand-900 flex items-center gap-1.5">
                    ${isNotificationUnread(n) ? '<span class="w-2 h-2 rounded-full bg-brand-900 shrink-0"></span>' : ''}
                    <span>${escapeHtml(n.title)}</span>
                  </span>
                  <span class="text-[10px] text-slate-400 font-semibold shrink-0">${escapeHtml(n.time)}</span>
                </div>
                <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(n.body)}</p>
              </div>`
            )
            .join('')
        : '<div class="text-center py-8 text-xs font-semibold text-slate-400">لا توجد إشعارات حالياً.</div>';

      openModal(
        'الإشعارات',
        `<div class="space-y-3">
          ${
            unreadCount > 0
              ? `<div class="flex justify-end">
                  <button id="markAllNotifsReadBtn" type="button" class="text-xs font-bold text-brand-900 bg-brand-50 hover:bg-brand-100 px-3 py-1.5 rounded-xl transition">تحديد الكل كمقروء (${unreadCount})</button>
                </div>`
              : ''
          }
          <div class="space-y-2">${listHtml}</div>
        </div>`
      );

      const markBtn = document.getElementById('markAllNotifsReadBtn');
      if (markBtn) {
        markBtn.addEventListener('click', () => {
          visibleNotifications().forEach(n => { n.readBy = [...new Set([...(n.readBy || []), state.currentUser?.id || 'guest'])]; });
          saveState();
          renderNotifBadge();
          openNotificationsModal();
          showToast('تم تحديد جميع الإشعارات كمقروءة');
        });
      }
    }

    function openDigitalCardModal(member) {
      if (!member) return;
      const initials = (member.name || 'عض').trim().slice(0, 2);
      const isMotm = state.memberOfMonth && state.memberOfMonth.memberId === member.id;
      const cardId = String(member.id).toUpperCase();

      openModal(
        'بطاقة العضوية الرقمية',
        `<div class="space-y-4">
          <div class="wallet-card rounded-[24px] p-5 text-white space-y-4">
            <div class="relative z-10 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                  <img src="assets/uot_logo.png" alt="شعار" class="w-full h-full object-contain" />
                </div>
                <div class="leading-tight">
                  <div class="text-xs font-extrabold">اتحاد طلبة طب الأسنان</div>
                  <div class="text-[10px] text-white/75 font-semibold">جامعة طرابلس — بطاقة تجريبية</div>
                </div>
              </div>
              <span class="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-white/15 border border-white/20">${member.roleType === 'admin' ? 'أدمن' : 'عضو'}</span>
            </div>

            <div class="relative z-10 flex items-center gap-3.5 pt-1">
              ${
                member.avatar
                  ? `<img src="${safeImage(member.avatar)}" alt="${escapeHtml(member.name)}" class="w-16 h-16 rounded-2xl object-cover border-2 border-white/25 shrink-0" />`
                  : `<div class="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center font-extrabold text-xl shrink-0">${escapeHtml(initials)}</div>`
              }
              <div class="min-w-0 space-y-1">
                <div class="text-base font-extrabold truncate">${escapeHtml(member.name)}</div>
                <div class="text-xs text-white/85 font-semibold truncate">${escapeHtml(member.roleTitle || 'عضو اتحاد')} — ${escapeHtml(member.department)}</div>
                <div class="flex items-center gap-2 text-[11px] text-white/80 font-semibold">
                  <span>${escapeHtml(member.year)}</span>
                  <span>•</span>
                  <span>${'★'.repeat(Number(member.stars) || 5)}</span>
                </div>
              </div>
            </div>

            ${
              isMotm
                ? `<div class="relative z-10 bg-white/15 border border-white/25 rounded-xl px-3 py-1.5 text-[11px] font-extrabold flex items-center gap-1.5">
                    <i data-lucide="award" class="w-4 h-4 shrink-0"></i>
                    <span>عضو الشهر — ${escapeHtml(state.memberOfMonth.monthLabel)}</span>
                  </div>`
                : ''
            }

            <div class="relative z-10 bg-white rounded-2xl p-3 flex items-center justify-between gap-3 text-brand-900">
              <div class="space-y-1 min-w-0">
                <div class="text-[10px] font-bold text-slate-500">معرّف العضوية المحلي</div>
                <div class="font-mono text-sm font-extrabold tracking-wider text-brand-900">${escapeHtml(cardId)}</div>
                <div class="text-[10px] text-slate-500 font-semibold">لا تُستخدم للتحقق الرسمي</div>
              </div>
              <div class="w-16 h-16 p-1 bg-white rounded-xl border border-slate-200 shrink-0">
                <i data-lucide="id-card" class="w-full h-full"></i>
              </div>
            </div>
          </div>

          <button id="copyWalletCodeBtn" type="button" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold py-3 rounded-xl transition active:scale-95">
            نسخ معرّف العضوية
          </button>
        </div>`
      );

      const cpBtn = document.getElementById('copyWalletCodeBtn');
      if (cpBtn) {
        cpBtn.addEventListener('click', () => {
          copyText(`${member.name} | ${member.department} | ${cardId}`);
          showToast('تم نسخ بيانات بطاقة العضوية');
        });
      }
    }

    function openActivityTranscriptModal(targetUser) {
      if (!targetUser) return;
      const items = state.activities.filter((a) => a.userId === targetUser.id);
      const totalHours = items.reduce((s, a) => s + (Number(a.hours) || 0), 0);
      const badges = [...new Set(items.map((a) => a.category).filter(Boolean))];
      const canAdd = isAdmin();

      openModal(
        'سجل الأنشطة وشهادات التطوع',
        `<div class="space-y-4">
          <div class="bg-brand-900 text-white rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-sm font-extrabold">${escapeHtml(targetUser.name)}</div>
                <div class="text-[11px] text-white/75 font-semibold">سجل الأنشطة اللاصفية والتطوع المعتمد</div>
              </div>
              <span class="text-xs font-extrabold bg-white/15 px-3 py-1 rounded-xl">${totalHours} ساعة</span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-center">
              <div class="bg-white/10 rounded-xl py-2 px-2">
                <div class="text-base font-extrabold">${items.length}</div>
                <div class="text-[10px] text-white/75 font-semibold">نشاط موثّق</div>
              </div>
              <div class="bg-white/10 rounded-xl py-2 px-2">
                <div class="text-base font-extrabold">${badges.length}</div>
                <div class="text-[10px] text-white/75 font-semibold">شارة تميّز</div>
              </div>
            </div>
            ${
              badges.length
                ? `<div class="flex flex-wrap gap-1.5 pt-1">
                    ${badges.map((b) => `<span class="text-[10px] font-bold bg-white/15 border border-white/20 px-2.5 py-0.5 rounded-full">${escapeHtml(b)}</span>`).join('')}
                  </div>`
                : ''
            }
          </div>

          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-brand-900">الأنشطة والفعاليات الموثّقة</span>
            <div class="flex items-center gap-1.5">
              ${
                canAdd
                  ? `<button id="openLogActivityBtn" type="button" class="text-[11px] font-bold bg-brand-900 hover:bg-brand-800 text-white px-2.5 py-1.5 rounded-lg transition">+ توثيق نشاط</button>`
                  : ''
              }
              <button id="openCertificateBtn" type="button" class="text-[11px] font-bold bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200 px-2.5 py-1.5 rounded-lg transition">شهادة معتمدة</button>
            </div>
          </div>

          <div class="space-y-2">
            ${
              items.length
                ? items
                    .map(
                      (a) => `
                      <div class="p-3 rounded-2xl bg-brand-50 border border-slate-200/80 space-y-1">
                        <div class="flex items-start justify-between gap-2">
                          <div class="text-xs font-extrabold text-brand-900">${escapeHtml(a.title)}</div>
                          <span class="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-brand-900 text-white">${a.hours} س</span>
                        </div>
                        <div class="flex items-center gap-2 text-[11px] text-slate-500 font-semibold flex-wrap">
                          <span>${escapeHtml(a.category)}</span>
                          <span>•</span>
                          <span>${escapeHtml(a.role)}</span>
                          <span>•</span>
                          <span>${escapeHtml(a.date)}</span>
                        </div>
                      </div>`
                    )
                    .join('')
                : `<div class="text-center py-6 text-xs font-semibold text-slate-400">لا توجد أنشطة موثّقة بعد. شارك في فعاليات الكلية لتوثيق ساعاتك!</div>`
            }
          </div>
        </div>`
      );

      const certBtn = document.getElementById('openCertificateBtn');
      if (certBtn) {
        certBtn.addEventListener('click', () => openPrintableCertificateModal(targetUser, items, totalHours));
      }
      const addActBtn = document.getElementById('openLogActivityBtn');
      if (addActBtn) {
        addActBtn.addEventListener('click', () => openLogActivityFormModal(targetUser));
      }
    }

    function openLogActivityFormModal(targetUser) {
      openModal(
        `توثيق نشاط — ${targetUser.name}`,
        `<form id="logActivityForm" class="space-y-3">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">اسم النشاط أو الفعالية *</label>
            <input id="actTitleIn" type="text" required placeholder="مثال: تنظيم يوم توعوي في العيادات" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">فئة الشارة</label>
              <select id="actCatIn" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                <option>تنظيم أيام علمية</option>
                <option>عمل تطوعي</option>
                <option>مشاركة علمية</option>
                <option>تغطية إعلامية</option>
                <option>خدمة العيادات</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">عدد الساعات *</label>
              <input id="actHoursIn" type="number" min="1" max="50" required value="4" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl text-center" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">الدور *</label>
            <input id="actRoleIn" type="text" required value="متطوع / مشارك" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
          </div>
          <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">اعتماد وإضافة للسجل</button>
        </form>`
      );
      document.getElementById('logActivityForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('actTitleIn').value.trim();
        const hours = Math.max(1, Number(document.getElementById('actHoursIn').value) || 2);
        if (!title) return;
        state.activities.unshift({
          id: 'act-' + Date.now(),
          userId: targetUser.id,
          title,
          category: document.getElementById('actCatIn').value,
          hours,
          date: '19 ديسمبر 2026',
          role: document.getElementById('actRoleIn').value.trim() || 'مشارك',
        });
        pushNotification('تم توثيق نشاط جديد في سجلك', `${title} (${hours} ساعات)`, targetUser.id);
        saveState();
        openActivityTranscriptModal(targetUser);
        showToast(`تم توثيق ${hours} ساعات في سجل ${targetUser.name}`);
      });
    }

    function openPrintableCertificateModal(targetUser, items, totalHours) {
      const certCode = `UOT-CERT-${String(targetUser.id || '001').slice(-4).toUpperCase()}`;
      openModal(
        'معاينة شهادة الأنشطة',
        `<div class="space-y-4">
          <div class="bg-white border-2 border-brand-900/20 rounded-2xl p-5 space-y-4 text-center">
            <div class="logo-surface w-12 h-12 mx-auto rounded-xl bg-white border border-slate-200 p-1">
              <img src="assets/uot_logo.png" alt="شعار جامعة طرابلس" class="w-full h-full object-contain" />
            </div>
            <div class="space-y-0.5">
              <div class="text-[11px] font-bold text-slate-500">جامعة طرابلس — كلية طب وجراحة الفم والأسنان</div>
              <h4 class="text-base font-extrabold text-brand-900">شهادة سجل الأنشطة والتطوع</h4>
            </div>
            <div class="bg-brand-50 rounded-xl p-3 space-y-1">
              <div class="text-xs text-slate-500 font-semibold">سجل تجريبي غير معتمد للطالب / العضو</div>
              <div class="text-base font-extrabold text-brand-900">${escapeHtml(targetUser.name)}</div>
              <div class="text-xs font-bold text-slate-600">أتمَّ بنجاح <strong>${totalHours} ساعة</strong> في <strong>${items.length}</strong> أنشطة طلابية وعلمية موثّقة</div>
            </div>
            ${
              items.length
                ? `<div class="text-right space-y-1 border-t border-slate-100 pt-3">
                    ${items.slice(0, 5).map((a) => `<div class="text-[11px] text-slate-700 font-semibold flex justify-between gap-2"><span>• ${escapeHtml(a.title)}</span><span class="shrink-0 text-brand-900 font-bold">${a.hours} س</span></div>`).join('')}
                  </div>`
                : ''
            }
            <div class="flex items-center justify-between pt-3 border-t border-slate-100 text-[10px] text-slate-500 font-mono">
              <span>${certCode}</span>
              <span>العام الجامعي 2026 / 2027</span>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button id="copyCertCodeBtn" type="button" class="py-2.5 rounded-xl text-xs font-bold bg-brand-50 text-brand-900 border border-slate-200">نسخ رقم المعاينة</button>
            <button id="printCertBtn" type="button" class="py-2.5 rounded-xl text-xs font-bold bg-brand-900 text-white">طباعة / حفظ PDF</button>
          </div>
        </div>`
      );
      document.getElementById('copyCertCodeBtn').addEventListener('click', () => {
        copyText(`${targetUser.name} | ${totalHours} ساعة تطوع | ${certCode}`);
        showToast('تم نسخ رقم المعاينة للشهادة');
      });
      document.getElementById('printCertBtn').addEventListener('click', () => {
        window.print();
      });
    }

    function generateUniqueCode(roleType) {
      const prefix = roleType === 'admin' ? 'UOT-ADM-' : 'UOT-MEM-';
      let code = '';
      do {
        code = prefix + String(Math.floor(1000 + Math.random() * 8999));
      } while (state.codes.some((c) => c.code === code));
      return code;
    }
