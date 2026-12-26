'use strict';
/* ---------------- Header & Bottom Navigation ---------------- */
    function renderHeaderAuth() {
      const navArea = document.getElementById('navAuthArea');
      if (state.currentUser) {
        const initials = state.currentUser.name.trim().slice(0, 2);
        const badge = state.currentUser.roleType === 'student' ? 'طالب' : state.currentUser.roleType === 'admin' ? 'أدمن' : 'عضو';
        navArea.innerHTML = `
          <button id="headerAccountBtn" type="button" class="flex items-center gap-2 bg-brand-50 hover:bg-brand-100 border border-slate-200 px-2.5 py-1.5 rounded-xl transition">
            ${
              state.currentUser.avatar
                ? `<img src="${safeImage(state.currentUser.avatar)}" alt="صورة" class="w-7 h-7 rounded-full object-cover" />`
                : `<span class="w-7 h-7 rounded-full bg-brand-900 text-white flex items-center justify-center text-xs font-extrabold">${escapeHtml(initials)}</span>`
            }
            <span class="text-xs font-extrabold text-brand-900 max-w-[95px] truncate">${escapeHtml(state.currentUser.name)}</span>
            <span class="text-[10px] font-extrabold bg-brand-900 text-white px-1.5 py-0.5 rounded-md">${badge}</span>
          </button>`;
        document.getElementById('headerAccountBtn').addEventListener('click', () => switchBottomTab('account'));
      } else {
        navArea.innerHTML = '';
      }
    }

    function getUnreadMailCount() {
      if (!state.currentUser) return 0;
      let count = 0;
      if (canReplyToTickets()) {
        count += state.tickets.filter((t) => t.status === 'مفتوحة').length;
      }
      if (isMemberOrAdmin()) {
        count += state.directMail.filter((d) => d.toMemberId === state.currentUser.id && d.unread).length;
      }
      return count;
    }

    function getUnreadChatCount() {
      if (!state.currentUser) return 0;
      return state.privateChats.filter(
        (c) => c.participants.some((p) => p.id === state.currentUser.id) && Array.isArray(c.unreadBy) && c.unreadBy.includes(state.currentUser.id)
      ).length;
    }

    function renderBottomNav() {
      const grid = document.getElementById('bottomNavGrid');
      const showChat = Boolean(state.currentUser);
      const unreadMail = getUnreadMailCount();
      const unreadChat = getUnreadChatCount();

      const tabs = showChat
        ? [
            { id: 'inbox', label: 'البريد', icon: 'mail', badge: unreadMail },
            { id: 'home', label: 'الرئيسية', icon: 'home', badge: 0 },
            { id: 'chat', label: 'الدردشة', icon: 'messages-square', badge: unreadChat },
            { id: 'account', label: 'حسابي', icon: 'user-circle', badge: 0 },
          ]
        : [
            { id: 'inbox', label: 'البريد', icon: 'mail', badge: unreadMail },
            { id: 'home', label: 'الرئيسية', icon: 'home', badge: 0 },
            { id: 'account', label: 'حسابي', icon: 'user-circle', badge: 0 },
          ];

      grid.className = `max-w-md sm:max-w-lg mx-auto px-4 pt-2 pb-1 grid ${showChat ? 'grid-cols-4' : 'grid-cols-3'} items-center`;
      grid.innerHTML = tabs
        .map((t) => {
          const active = state.activeBottomTab === t.id;
          return `
            <button type="button" data-bottom-tab="${escapeHtml(t.id)}" aria-current="${active ? 'page' : 'false'}" class="bottom-nav-btn ${active ? 'is-active text-brand-900 font-extrabold' : 'text-slate-400 font-semibold'} relative min-h-[48px] flex flex-col items-center justify-center gap-1 active:scale-95 transition">
              <div class="relative">
                <i data-lucide="${t.icon}" class="w-6 h-6"></i>
                ${
                  t.badge > 0
                    ? `<span class="absolute -top-1.5 -left-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-brand-900 text-white text-[10px] font-extrabold flex items-center justify-center">${t.badge}</span>`
                    : ''
                }
              </div>
              <span class="text-[11px] leading-none">${t.label}</span>
              ${active ? '<span class="nav-active-dot mt-0.5"></span>' : '<span class="h-[4px] mt-0.5"></span>'}
            </button>`;
        })
        .join('');

      grid.querySelectorAll('.bottom-nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => switchBottomTab(btn.dataset.bottomTab));
      });
      if (window.lucide) lucide.createIcons();
    }

    function switchBottomTab(tab) {
      if (tab === 'chat' && !state.currentUser) tab = 'home';
      const order = state.currentUser ? { inbox: 0, home: 1, chat: 2, account: 3 } : { inbox: 0, home: 1, account: 2 };
      const prevTab = state.activeBottomTab;
      state.activeBottomTab = tab;

      const views = {
        home: document.getElementById('homeView'),
        inbox: document.getElementById('inboxView'),
        chat: document.getElementById('chatView'),
        account: document.getElementById('accountView'),
      };

      Object.entries(views).forEach(([k, el]) => {
        el.classList.remove('page-enter-left', 'page-enter-right', 'page-enter-fade');
        el.classList.toggle('hidden', k !== tab);
      });

      const activeEl = views[tab];
      if (activeEl) {
        void activeEl.offsetWidth;
        if (prevTab === tab) activeEl.classList.add('page-enter-fade');
        else if ((order[tab] ?? 1) > (order[prevTab] ?? 1)) activeEl.classList.add('page-enter-left');
        else activeEl.classList.add('page-enter-right');
      }

      const searchWrap = document.getElementById('headerSearchWrap');
      if (searchWrap) searchWrap.classList.toggle('hidden', tab !== 'home');

      renderBottomNav();
      if (tab === 'inbox') renderInboxView();
      if (tab === 'chat') renderChatView();
      if (tab === 'account') renderAccountView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
