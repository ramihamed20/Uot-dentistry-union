'use strict';
/* ---------------- Chat View (Members-Only Group Chats + Direct Member Chats) ---------------- */
    function getAccessibleChatRooms() {
      if (!isMemberOrAdmin()) return [];
      if (canSeeAllChats()) {
        return ['شات الاتحاد', ...UNION_DEPARTMENTS];
      }
      const dept = state.currentUser.department;
      return dept && dept !== 'شات الاتحاد' ? ['شات الاتحاد', dept] : ['شات الاتحاد'];
    }

    function getMyPrivateChats() {
      if (!state.currentUser) return [];
      return state.privateChats.filter((c) => c.participants.some((p) => p.id === state.currentUser.id));
    }

    function renderChatView() {
      const container = document.getElementById('chatContentArea');
      if (!state.currentUser) {
        container.innerHTML = '';
        return;
      }

      const memberMode = isMemberOrAdmin();
      if (!memberMode) state.chatMode = 'direct';
      const myDirectChats = getMyPrivateChats();
      const unreadDirectCount = getUnreadChatCount();

      const modeSwitcherHtml = memberMode
        ? `<div class="bg-white rounded-2xl border border-slate-200/90 p-2.5 shadow-sm">
            <div class="grid grid-cols-2 gap-1.5 bg-brand-50 p-1 rounded-xl">
              <button type="button" data-chat-mode="groups" class="py-2 rounded-lg text-xs font-extrabold transition ${state.chatMode === 'groups' ? 'bg-brand-900 text-white' : 'text-brand-900'}">قروبات الاتحاد</button>
              <button type="button" data-chat-mode="direct" class="py-2 rounded-lg text-xs font-extrabold transition ${state.chatMode === 'direct' ? 'bg-brand-900 text-white' : 'text-brand-900'}">المحادثات الخاصة${unreadDirectCount ? ` (${unreadDirectCount})` : ''}</button>
            </div>
          </div>`
        : '';

      if (memberMode && state.chatMode === 'groups') {
        const rooms = getAccessibleChatRooms();
        if (!rooms.includes(state.activeChatRoom)) state.activeChatRoom = rooms[0];
        const msgs = state.chats[state.activeChatRoom] || [];

        container.innerHTML = `
          ${modeSwitcherHtml}
          <div class="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-sm space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 class="text-sm sm:text-base font-extrabold text-brand-900">شات الأعضاء</h2>
                <p class="text-[11px] text-slate-500 font-semibold">${canSeeAllChats() ? 'صلاحية عرض جميع القروبات مفعّلة' : `متاح لك: شات الاتحاد + ${escapeHtml(state.currentUser.department)}`}</p>
              </div>
              <span class="text-[11px] font-extrabold bg-brand-100 text-brand-900 px-2.5 py-1 rounded-xl">${rooms.length} قروب</span>
            </div>

            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" id="chatRoomTabs">
              ${rooms
                .map(
                  (r) => `
                  <button type="button" data-chat-room="${escapeHtml(r)}" class="shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                    state.activeChatRoom === r ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 hover:bg-brand-100'
                  }">${escapeHtml(r === 'شات الاتحاد' ? 'شات الاتحاد' : `شات ${r}`)}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
            <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-brand-50/70">
              <span class="text-xs font-extrabold text-brand-900">${escapeHtml(state.activeChatRoom === 'شات الاتحاد' ? 'شات الاتحاد العام' : `شات ${state.activeChatRoom}`)}</span>
              <span class="text-[11px] text-slate-500 font-semibold">${msgs.length} رسالة</span>
            </div>

            <div id="chatMessagesBox" class="p-4 space-y-3 min-h-[260px] max-h-[420px] overflow-y-auto bg-brand-50/40">
              ${
                msgs.length
                  ? msgs
                      .map((m) => {
                        const isMine = m.sender === state.currentUser.name;
                        return `
                          <div class="apple-msg-in flex flex-col ${isMine ? 'items-start' : 'items-end'}">
                            <div class="max-w-[85%] rounded-2xl px-3.5 py-2.5 ${isMine ? 'bg-brand-900 text-white' : 'bg-white border border-slate-200 text-brand-900'} space-y-1 shadow-sm">
                              <div class="flex items-center gap-1.5 text-[10px] font-bold ${isMine ? 'text-slate-300' : 'text-slate-500'}">
                                <span>${escapeHtml(m.sender)}</span>
                                <span>•</span>
                                <span>${escapeHtml(m.role)}</span>
                                <span>•</span>
                                <span>${escapeHtml(m.time)}</span>
                              </div>
                              <div class="text-xs sm:text-sm leading-relaxed">${escapeHtml(m.text)}</div>
                            </div>
                          </div>`;
                      })
                      .join('')
                  : `<div class="text-center py-12 text-xs font-semibold text-slate-400">لا توجد رسائل في هذا القروب بعد. ابدأ المحادثة!</div>`
              }
            </div>

            <form id="chatSendForm" class="p-3 border-t border-slate-100 bg-white flex items-center gap-2">
              <input id="chatMsgInput" type="text" required placeholder="اكتب رسالة في ${escapeHtml(state.activeChatRoom)}..." class="flex-1 px-3.5 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
              <button type="submit" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition active:scale-95">إرسال</button>
            </form>
          </div>`;

        container.querySelectorAll('[data-chat-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.chatMode = btn.dataset.chatMode;
            renderChatView();
          });
        });

        document.getElementById('chatRoomTabs').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-chat-room]');
          if (!btn) return;
          state.activeChatRoom = btn.dataset.chatRoom;
          renderChatView();
        });

        document.getElementById('chatSendForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const text = document.getElementById('chatMsgInput').value.trim();
          if (!text) return;
          if (!state.chats[state.activeChatRoom]) state.chats[state.activeChatRoom] = [];
          state.chats[state.activeChatRoom].push({
            id: 'cm-' + Date.now(),
            sender: state.currentUser.name,
            role: isAdmin() ? 'أدمن' : 'عضو',
            text,
            time: 'الآن',
          });
          saveState();
          renderChatView();
        });

        const box = document.getElementById('chatMessagesBox');
        if (box) box.scrollTop = box.scrollHeight;
        return;
      }

      // DIRECT PRIVATE CHATS MODE (Students <-> Members, Members <-> Members/Admins)
      if (!myDirectChats.some((c) => c.id === state.activeDirectChatId)) {
        state.activeDirectChatId = myDirectChats.length ? myDirectChats[0].id : '';
      }
      const activeThread = myDirectChats.find((c) => c.id === state.activeDirectChatId) || null;
      if (activeThread && Array.isArray(activeThread.unreadBy) && activeThread.unreadBy.includes(state.currentUser.id)) {
        activeThread.unreadBy = activeThread.unreadBy.filter((uid) => uid !== state.currentUser.id);
        saveState();
        renderBottomNav();
      }

      const otherPeer = activeThread ? activeThread.participants.find((p) => p.id !== state.currentUser.id) : null;

      container.innerHTML = `
        ${modeSwitcherHtml}
        <div class="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-sm space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm sm:text-base font-extrabold text-brand-900">المحادثات الخاصة</h2>
              <p class="text-[11px] text-slate-500 font-semibold">التواصل المباشر مع أعضاء ومشرفي اتحاد الطلبة</p>
            </div>
            <button id="startNewDirectChatBtn" type="button" class="shrink-0 bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition">مراسلة عضو</button>
          </div>

          ${
            myDirectChats.length
              ? `<div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" id="directChatTabs">
                  ${myDirectChats
                    .map((c) => {
                      const peer = c.participants.find((p) => p.id !== state.currentUser.id) || { name: 'محادثة', roleLabel: '' };
                      const isUnread = Array.isArray(c.unreadBy) && c.unreadBy.includes(state.currentUser.id);
                      return `
                        <button type="button" data-direct-thread="${escapeHtml(c.id)}" class="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          state.activeDirectChatId === c.id ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 hover:bg-brand-100'
                        }">
                          <span>${escapeHtml(peer.name)}</span>
                          ${isUnread ? `<span class="w-2 h-2 rounded-full bg-brand-700"></span>` : ''}
                        </button>`;
                    })
                    .join('')}
                </div>`
              : ''
          }
        </div>

        ${
          activeThread && otherPeer
            ? `<div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
                <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-brand-50/70">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-extrabold text-brand-900">${escapeHtml(otherPeer.name)}</span>
                    <span class="text-[10px] font-extrabold px-2 py-0.5 rounded bg-brand-100 text-brand-900">${escapeHtml(otherPeer.roleLabel || 'عضو')}</span>
                  </div>
                  <span class="text-[11px] text-slate-500 font-semibold">${activeThread.messages.length} رسالة</span>
                </div>

                <div id="directMessagesBox" class="p-4 space-y-3 min-h-[250px] max-h-[420px] overflow-y-auto bg-brand-50/40">
                  ${
                    activeThread.messages.length
                      ? activeThread.messages
                          .map((m) => {
                            const isMine = m.senderId === state.currentUser.id;
                            return `
                              <div class="apple-msg-in flex flex-col ${isMine ? 'items-start' : 'items-end'}">
                                <div class="max-w-[85%] rounded-2xl px-3.5 py-2.5 ${isMine ? 'bg-brand-900 text-white' : 'bg-white border border-slate-200 text-brand-900'} space-y-1 shadow-sm">
                                  <div class="flex items-center gap-1.5 text-[10px] font-bold ${isMine ? 'text-slate-300' : 'text-slate-500'}">
                                    <span>${escapeHtml(m.senderName)}</span>
                                    <span>•</span>
                                    <span>${escapeHtml(m.role)}</span>
                                    <span>•</span>
                                    <span>${escapeHtml(m.time)}</span>
                                  </div>
                                  <div class="text-xs sm:text-sm leading-relaxed">${escapeHtml(m.text)}</div>
                                </div>
                              </div>`;
                          })
                          .join('')
                      : `<div class="text-center py-12 text-xs font-semibold text-slate-400">ابدأ المحادثة مع ${escapeHtml(otherPeer.name)} الآن.</div>`
                  }
                </div>

                <form id="directChatSendForm" class="p-3 border-t border-slate-100 bg-white flex items-center gap-2">
                  <input maxlength="4000" id="directMsgInput" type="text" required placeholder="اكتب رسالة إلى ${escapeHtml(otherPeer.name)}..." class="flex-1 px-3.5 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                  <button type="submit" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition active:scale-95">إرسال</button>
                </form>
              </div>`
            : `<div class="bg-white rounded-2xl border border-slate-200/90 p-7 text-center space-y-3 shadow-sm">
                <p class="text-xs text-slate-500 font-semibold">لا توجد محادثات خاصة بعد. اختر أي عضو من دليل الأعضاء لبدء المراسلة مباشرة.</p>
                <button id="emptyDirectPickBtn" type="button" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition">تصفح أعضاء الاتحاد</button>
              </div>`
        }`;

      container.querySelectorAll('[data-chat-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.chatMode = btn.dataset.chatMode;
          renderChatView();
        });
      });

      const newBtn = document.getElementById('startNewDirectChatBtn');
      if (newBtn) newBtn.addEventListener('click', openMembersDirectoryModal);
      const emptyBtn = document.getElementById('emptyDirectPickBtn');
      if (emptyBtn) emptyBtn.addEventListener('click', openMembersDirectoryModal);

      const dTabs = document.getElementById('directChatTabs');
      if (dTabs) {
        dTabs.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-direct-thread]');
          if (!btn) return;
          state.activeDirectChatId = btn.dataset.directThread;
          renderChatView();
        });
      }

      const dForm = document.getElementById('directChatSendForm');
      if (dForm && activeThread && otherPeer) {
        dForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const text = document.getElementById('directMsgInput').value.trim();
          if (!text) return;
          const myRole = state.currentUser.roleType === 'student' ? 'طالب' : state.currentUser.roleType === 'admin' ? 'أدمن' : 'عضو';
          activeThread.messages.push({
            id: 'pm-' + Date.now(),
            senderId: state.currentUser.id,
            senderName: state.currentUser.name,
            role: myRole,
            text,
            time: 'الآن',
          });
          activeThread.unreadBy = [otherPeer.id];
          pushNotification(`رسالة جديدة من ${state.currentUser.name}`, 'لديك رسالة خاصة جديدة', otherPeer.id);
          saveState();
          renderBottomNav();
          renderChatView();
        });
      }

      const dBox = document.getElementById('directMessagesBox');
      if (dBox) dBox.scrollTop = dBox.scrollHeight;
      if (window.lucide) lucide.createIcons();
    }
